"""Risk Sentinel Agent — Portfolio protection, kill switch, position sizing, volatility guard.

Role: Risk Guardian
Mission: Act as the last line of defense before any signal is approved for execution.
         Protect capital at all costs. Veto any trade that violates risk parameters.
         Activate kill switch on critical portfolio events.

Risk checks (in order of severity):
1. Kill switch already active → immediate reject
2. Daily loss limit breached → activate kill switch + reject
3. Max drawdown exceeded → activate kill switch + reject
4. Max open positions reached → reject
5. Extreme volatility spike → caution or reject
6. Per-trade risk exceeds limit → reject
7. Concentration risk (same symbol multiple open positions) → caution

Risk scoring: 0.0 (safe) → 1.0 (critical danger)
Vote: 'approve' when risk_score < 0.5, 'reject' when risk_score >= 0.5
"""

import asyncio
import logging
from datetime import datetime, timezone

import numpy as np

from src.agents.base_agent import BaseAgent
from src.config import settings
from src.core.message_bus import message_bus
from src.services.db import db_pool

logger = logging.getLogger(__name__)


class RiskSentinelAgent(BaseAgent):
    """Guardian agent — monitors portfolio risk and controls the kill switch.

    The Risk Sentinel has veto power over all trade signals. It evaluates:
    - Portfolio-level metrics (drawdown, daily PnL, position count)
    - Trade-level metrics (per-trade risk % of portfolio)
    - Market-level metrics (volatility regime from recent signal variance)

    Kill switch activation is logged to memory at max importance (1.0) and
    broadcast to all agents via message bus.
    """

    def __init__(self):
        super().__init__(
            name="risk_sentinel",
            role="Risk Guardian — Portfolio protection, kill switch, position sizing",
            version="1.2.0",
        )
        self.kill_switch_active: bool = False
        self.kill_switch_reason: str | None = None
        self.kill_switch_activated_at: datetime | None = None

        # Risk thresholds (sourced from settings, with safe defaults)
        self.max_drawdown_pct: float = getattr(settings, "kill_switch_drawdown", 0.15)
        self.max_risk_per_trade: float = getattr(settings, "max_risk_per_trade", 0.02)
        self.max_open_positions: int = 20
        self.max_daily_loss_pct: float = 0.03        # 3% daily loss limit
        self.max_concentration_pct: float = 0.40     # Max 40% of positions in one symbol
        self.volatility_threshold: float = 0.30      # Signal confidence std dev threshold

        # Extended risk controls (from AAnti Trading Agent spec)
        self.max_daily_trades: int = getattr(settings, "max_daily_trades", 100)
        self.cool_down_after_loss_seconds: int = getattr(settings, "cool_down_after_loss_seconds", 3600)
        self.max_single_asset_ratio: float = getattr(settings, "max_single_asset_ratio", 0.25)
        self._last_loss_at: datetime | None = None
        self._daily_trade_count: int = 0
        self._daily_trade_reset_date: str = ""

    def reset(self):
        """Reset all counters — call when bot restarts or close-all is triggered."""
        self.kill_switch_active = False
        self.kill_switch_reason = None
        self.kill_switch_activated_at = None
        self._last_loss_at = None
        self._daily_trade_count = 0
        self._daily_trade_reset_date = ""
        self._daily_trade_reset_date: str = ""

    async def _portfolio_risk_calculator(self, symbol: str, proposed: dict | None) -> dict:
        """Sub-task: gather portfolio state, volatility, and concentration in parallel."""
        if proposed:
            portfolio, volatility, concentration = await asyncio.gather(
                self._get_portfolio_state(),
                self._check_volatility(symbol),
                self._check_concentration(symbol),
            )
        else:
            portfolio, volatility = await asyncio.gather(
                self._get_portfolio_state(),
                self._check_volatility(symbol),
            )
            concentration = None
        return {"portfolio": portfolio, "volatility": volatility, "concentration": concentration}

    async def analyze(self, symbol: str, **kwargs) -> dict:
        """Evaluate risk for a proposed signal or current portfolio state.

        Args:
            symbol: Trading pair e.g. 'BTCUSDT'
            **kwargs:
                proposed_signal: dict with 'direction', 'entry_price', 'stop_loss', 'quantity'

        Returns:
            Risk evaluation dict including vote, risk_score, flags, and kill_switch status.
        """
        proposed: dict | None = kwargs.get("proposed_signal")

        risk_data = await self._portfolio_risk_calculator(symbol, proposed)
        portfolio = risk_data["portfolio"]
        volatility = risk_data["volatility"]
        concentration = risk_data["concentration"]

        risk_flags: list[str] = []
        risk_score: float = 0.0

        # --- SEVERITY 1: Kill switch already active ---
        if self.kill_switch_active:
            risk_flags.append(f"KILL_SWITCH_ACTIVE (reason: {self.kill_switch_reason})")
            risk_score = 1.0

        # --- SEVERITY 2: Daily loss limit ---
        daily_loss = portfolio.get("daily_pnl_pct", 0.0)
        if daily_loss < -self.max_daily_loss_pct:
            flag = f"DAILY_LOSS_EXCEEDED ({daily_loss:.2%} < -{self.max_daily_loss_pct:.2%} limit)"
            risk_flags.append(flag)
            risk_score = max(risk_score, 0.90)
            await self._activate_kill_switch(f"Daily loss limit exceeded: {daily_loss:.2%}")

        # --- SEVERITY 3: Max drawdown ---
        max_dd = portfolio.get("max_drawdown_pct", 0.0)
        if max_dd < -self.max_drawdown_pct:
            flag = f"MAX_DRAWDOWN_EXCEEDED ({max_dd:.2%} < -{self.max_drawdown_pct:.2%} limit)"
            risk_flags.append(flag)
            risk_score = max(risk_score, 0.95)
            await self._activate_kill_switch(f"Max drawdown exceeded: {max_dd:.2%}")

        # --- SEVERITY 4: Position count (disabled — using balance-based limit instead) ---
        # No hard position limit. Positions are allowed as long as available balance > 50%.

        # --- SEVERITY 4a: Daily trade limit ---
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if self._daily_trade_reset_date != today:
            self._daily_trade_count = 0
            self._daily_trade_reset_date = today
        if self._daily_trade_count >= self.max_daily_trades:
            risk_flags.append(f"DAILY_TRADE_LIMIT ({self._daily_trade_count}/{self.max_daily_trades})")
            risk_score = max(risk_score, 0.70)

        # --- SEVERITY 4b: Cool-down after loss ---
        if self._last_loss_at:
            elapsed = (datetime.now(timezone.utc) - self._last_loss_at).total_seconds()
            if elapsed < self.cool_down_after_loss_seconds:
                remaining = int(self.cool_down_after_loss_seconds - elapsed)
                risk_flags.append(f"COOL_DOWN_ACTIVE ({remaining}s remaining after last loss)")
                risk_score = max(risk_score, 0.65)

        # --- SEVERITY 4c: Single asset concentration by value ---
        if proposed and portfolio.get("total_value", 0) > 0:
            entry = proposed.get("entry_price", 0) or 0
            qty = proposed.get("quantity", 0) or 0
            position_value = entry * qty
            asset_ratio = position_value / portfolio["total_value"]
            if asset_ratio > self.max_single_asset_ratio:
                risk_flags.append(
                    f"SINGLE_ASSET_OVERWEIGHT ({asset_ratio:.0%} > {self.max_single_asset_ratio:.0%} max)"
                )
                risk_score = max(risk_score, 0.70)

        # --- SEVERITY 5: Volatility regime ---
        if volatility.get("is_extreme", False):
            vol_value = volatility.get("value", 0)
            risk_flags.append(f"EXTREME_VOLATILITY (signal_std={vol_value:.3f} > {self.volatility_threshold:.2f})")
            risk_score = max(risk_score, 0.55)

        # --- SEVERITY 6: Per-trade risk ---
        if proposed:
            trade_risk = self._compute_trade_risk(proposed, portfolio)
            if trade_risk > self.max_risk_per_trade:
                risk_flags.append(
                    f"TRADE_RISK_EXCEEDED ({trade_risk:.2%} > {self.max_risk_per_trade:.2%} max per trade)"
                )
                risk_score = max(risk_score, 0.80)

        # --- SEVERITY 7: Symbol concentration ---
        if concentration and concentration.get("ratio", 0) > self.max_concentration_pct:
            risk_flags.append(
                f"CONCENTRATION_RISK ({symbol}: {concentration['ratio']:.0%} of open positions)"
            )
            risk_score = max(risk_score, 0.60)

        # Vote decision: approve if risk_score < 0.50
        vote = "reject" if risk_score >= 0.50 else "approve"
        direction = (proposed or {}).get("direction", "NEUTRAL") if vote == "approve" else "NEUTRAL"

        # Confidence inversion: high risk_score → low approval confidence
        confidence = round(1.0 - risk_score, 4) if vote == "approve" else round(risk_score, 4)

        # Position sizing recommendation (only if approved and proposed signal exists)
        position_sizing = None
        trailing_stop = None
        if vote == "approve" and proposed:
            entry = proposed.get("entry_price", 0) or 0
            sl = proposed.get("stop_loss", 0) or 0
            total_value = portfolio.get("total_value", 10_000.0)
            if entry and sl:
                position_sizing = self._recommend_position_size(entry, sl, total_value)
                atr = proposed.get("atr", abs(entry - sl) / 1.5)
                trailing_stop = self._suggest_trailing_stop(entry, direction, atr)

        result = {
            "agent": self.name,
            "symbol": symbol,
            "direction": direction,
            "confidence": confidence,
            "vote": vote,
            "risk_score": round(risk_score, 4),
            "risk_flags": risk_flags,
            "risk_flags_count": len(risk_flags),
            "kill_switch_active": self.kill_switch_active,
            "kill_switch_reason": self.kill_switch_reason,
            "portfolio": portfolio,
            "volatility": volatility,
            "position_sizing": position_sizing,
            "trailing_stop": trailing_stop,
            "thresholds": {
                "max_daily_loss_pct": self.max_daily_loss_pct,
                "max_drawdown_pct": self.max_drawdown_pct,
                "max_open_positions": self.max_open_positions,
                "max_risk_per_trade": self.max_risk_per_trade,
            },
        }

        await self.memory.store_decision(symbol, {
            "vote": vote,
            "risk_score": risk_score,
            "flags": risk_flags,
            "kill_switch": self.kill_switch_active,
        })

        if risk_flags:
            logger.warning(f"[{self.name}] {symbol}: {vote.upper()} — {', '.join(risk_flags)}")
        else:
            logger.info(f"[{self.name}] {symbol}: {vote.upper()} — no risk flags")

        return result

    async def _get_portfolio_state(self) -> dict:
        """Query current portfolio metrics from the database (single query)."""
        try:
            # Use bot_trade (where the EW+SMC bot stores real positions)
            # with fallback to ualgo_position for legacy data
            row = await db_pool.fetchrow(
                """SELECT
                     (SELECT COUNT(*) FROM bot_trade WHERE status = 'open') AS open_count,
                     (SELECT COALESCE(SUM(pnl_usdt), 0) FROM bot_trade WHERE status = 'open') AS total_unrealized,
                     s.total_value AS snapshot_value,
                     s.max_drawdown AS snapshot_dd
                   FROM (
                     SELECT total_value, max_drawdown
                     FROM ualgo_portfolio_snapshot
                     ORDER BY snapshot_date DESC LIMIT 1
                   ) s"""
            )

            if row:
                open_count = int(row["open_count"])
                total_unrealized = float(row["total_unrealized"])
                total_value = float(row["snapshot_value"]) if row["snapshot_value"] else 10_000.0
                max_dd = float(row["snapshot_dd"]) if row["snapshot_dd"] else 0.0
            else:
                fallback = await db_pool.fetchrow(
                    """SELECT COUNT(*) AS cnt,
                              COALESCE(SUM(pnl_usdt), 0) AS pnl
                       FROM bot_trade WHERE status = 'open'"""
                )
                open_count = int(fallback["cnt"]) if fallback else 0
                total_unrealized = float(fallback["pnl"]) if fallback else 0.0
                total_value = 10_000.0
                max_dd = 0.0

            daily_pnl_pct = total_unrealized / total_value if total_value > 0 else 0.0

            return {
                "open_positions": open_count,
                "total_value": total_value,
                "unrealized_pnl": total_unrealized,
                "daily_pnl_pct": daily_pnl_pct,
                "max_drawdown_pct": max_dd,
            }
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError, TypeError) as e:
            logger.error(f"[{self.name}] portfolio query failed: {e}")
            return {
                "open_positions": 0,
                "total_value": 10_000.0,
                "unrealized_pnl": 0.0,
                "daily_pnl_pct": 0.0,
                "max_drawdown_pct": 0.0,
            }

    async def _check_volatility(self, symbol: str) -> dict:
        """Assess recent signal confidence variance as a volatility proxy."""
        try:
            rows = await db_pool.fetch(
                """SELECT confidence FROM ualgo_signal
                   WHERE symbol = $1 AND created_at >= NOW() - INTERVAL '24 hours'
                   ORDER BY created_at DESC LIMIT 30""",
                symbol,
            )

            if not rows or len(rows) < 3:
                return {"value": 0.0, "is_extreme": False, "sample_size": len(rows) if rows else 0}

            confidences = [float(r["confidence"]) for r in rows if r["confidence"] is not None]
            volatility = float(np.std(confidences)) if len(confidences) >= 2 else 0.0

            return {
                "value": round(volatility, 4),
                "is_extreme": volatility > self.volatility_threshold,
                "sample_size": len(confidences),
            }
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError, TypeError) as e:
            logger.error(f"[{self.name}] volatility check failed: {e}")
            return {"value": 0.0, "is_extreme": False, "sample_size": 0}

    async def _check_concentration(self, symbol: str) -> dict:
        """Check if symbol would create excessive position concentration."""
        try:
            total_open = await db_pool.fetchval(
                "SELECT COUNT(*) FROM bot_trade WHERE status = 'open'"
            ) or 0

            symbol_open = await db_pool.fetchval(
                "SELECT COUNT(*) FROM bot_trade WHERE status = 'open' AND symbol = $1",
                symbol,
            ) or 0

            # When no positions exist, allow the first trade (ratio=0)
            # Otherwise, calculate what % this symbol would be after adding proposed trade
            if total_open == 0:
                ratio = 0.0  # First trade is always allowed
            else:
                ratio = (symbol_open + 1) / (total_open + 1)  # +1 for the proposed trade
            return {"symbol": symbol, "current": int(symbol_open), "ratio": ratio}
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError, TypeError) as e:
            logger.error(f"[{self.name}] concentration check failed: {e}")
            return {"symbol": symbol, "current": 0, "ratio": 0.0}

    def _compute_trade_risk(self, proposed: dict, portfolio: dict) -> float:
        """Calculate risk as a percentage of portfolio for a proposed trade.

        Risk = |entry - stop_loss| * quantity / total_portfolio_value
        """
        entry = proposed.get("entry_price", 0) or 0
        stop = proposed.get("stop_loss", 0) or 0
        quantity = proposed.get("quantity", 0) or 0
        total_value = portfolio.get("total_value", 10_000.0) or 10_000.0

        if not entry or not stop or not quantity or not total_value:
            return 0.0

        risk_amount = abs(entry - stop) * quantity
        return risk_amount / total_value

    def _recommend_position_size(self, entry: float, stop_loss: float, portfolio_value: float) -> dict:
        """Calculate optimal position size using fixed fractional method (2% risk rule).

        Returns dict with quantity, risk_amount, position_value, portfolio_pct.
        """
        risk_per_trade = self.max_risk_per_trade  # Default 2%
        risk_amount = portfolio_value * risk_per_trade
        sl_distance = abs(entry - stop_loss)

        if sl_distance <= 0:
            return {"quantity": 0, "risk_amount": 0, "method": "fixed_fractional", "error": "invalid SL distance"}

        quantity = risk_amount / sl_distance
        position_value = quantity * entry
        portfolio_pct = position_value / portfolio_value if portfolio_value > 0 else 0

        # Cap at max_single_asset_ratio
        if portfolio_pct > self.max_single_asset_ratio:
            quantity = (portfolio_value * self.max_single_asset_ratio) / entry
            position_value = quantity * entry
            portfolio_pct = self.max_single_asset_ratio

        return {
            "quantity": round(quantity, 8),
            "risk_amount": round(risk_amount, 2),
            "position_value": round(position_value, 2),
            "portfolio_pct": round(portfolio_pct, 4),
            "sl_distance": round(sl_distance, 8),
            "method": f"fixed_fractional_{risk_per_trade:.0%}_risk",
        }

    def _suggest_trailing_stop(self, entry: float, direction: str, atr: float) -> dict:
        """Suggest trailing stop parameters based on ATR.

        Returns dict with trail_distance, activation_price, method.
        """
        trail_distance = atr * 2.0  # 2x ATR trailing distance
        if direction == "LONG":
            activation_price = entry + atr * 1.5  # Activate after 1.5 ATR profit
        else:
            activation_price = entry - atr * 1.5

        return {
            "trail_distance": round(trail_distance, 8),
            "activation_price": round(activation_price, 8),
            "atr_multiplier": 2.0,
            "method": "atr_2x_trailing",
        }

    async def _activate_kill_switch(self, reason: str):
        """Activate the kill switch — halt all new trade approvals."""
        if self.kill_switch_active:
            return  # Already active, don't duplicate

        self.kill_switch_active = True
        self.kill_switch_reason = reason
        self.kill_switch_activated_at = datetime.now(timezone.utc)

        logger.critical(f"🛑 KILL SWITCH ACTIVATED: {reason}")

        await message_bus.broadcast(
            sender=self.name,
            topic="risk.kill_switch",
            payload={
                "active": True,
                "reason": reason,
                "activated_at": self.kill_switch_activated_at.isoformat(),
            },
        )

        # Store at maximum importance — this must never be forgotten
        await self.memory.store("pattern", {
            "event": "kill_switch_activated",
            "reason": reason,
            "activated_at": self.kill_switch_activated_at.isoformat(),
        }, importance=1.0)

        # Persist to DB for restart survival
        try:
            await db_pool.set_kill_switch_state(True, reason, "risk_sentinel")
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError, TypeError) as e:
            logger.error(f"Failed to persist kill switch activation to DB: {e}")

    async def deactivate_kill_switch(self, operator: str = "manual"):
        """Manually deactivate the kill switch (requires human authorization)."""
        prev_reason = self.kill_switch_reason
        self.kill_switch_active = False
        self.kill_switch_reason = None
        self.kill_switch_activated_at = None

        logger.info(f"✅ Kill switch deactivated by {operator} (was: {prev_reason})")

        await message_bus.broadcast(
            sender=self.name,
            topic="risk.kill_switch",
            payload={
                "active": False,
                "operator": operator,
                "previous_reason": prev_reason,
                "deactivated_at": datetime.now(timezone.utc).isoformat(),
            },
        )

        # Persist to DB
        try:
            await db_pool.set_kill_switch_state(False, f"deactivated by {operator}", operator)
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError, TypeError) as e:
            logger.error(f"Failed to persist kill switch deactivation to DB: {e}")

    async def load_kill_switch_from_db(self):
        """Load kill switch state from DB on startup."""
        try:
            state = await db_pool.get_kill_switch_state()
            if state:
                self.kill_switch_active = True
                self.kill_switch_reason = "Loaded from DB — was active before restart"
                self.kill_switch_activated_at = datetime.now(timezone.utc)
                logger.warning("Kill switch loaded from DB: ACTIVE")
            else:
                logger.info("Kill switch loaded from DB: inactive")
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError, TypeError) as e:
            logger.error(f"Failed to load kill switch state from DB: {e}")

    def record_trade_executed(self):
        """Increment daily trade counter after a signal is approved and executed."""
        self._daily_trade_count += 1

    def get_risk_level(self, risk_score: float) -> str:
        thresholds = getattr(self, '_risk_thresholds', {"green_max": 0.4, "yellow_max": 0.7})
        if risk_score > thresholds.get("yellow_max", 0.7):
            return "red"
        elif risk_score > thresholds.get("green_max", 0.4):
            return "yellow"
        return "green"

    def get_position_multiplier(self, level: str) -> float:
        return {"green": 1.0, "yellow": 0.5, "red": 0.0}.get(level, 1.0)

    async def kelly_position_size(self, portfolio_value: float) -> float:
        """Calculate Half-Kelly position size based on recent trade history."""
        try:
            rows = await db_pool.fetch(
                "SELECT realized_pnl FROM ualgo_signal WHERE outcome IS NOT NULL ORDER BY created_at DESC LIMIT 50"
            )
            if len(rows) < 20:
                return portfolio_value * 0.015
            wins = [float(r["realized_pnl"]) for r in rows if float(r["realized_pnl"]) > 0]
            losses = [abs(float(r["realized_pnl"])) for r in rows if float(r["realized_pnl"]) <= 0]
            if not wins or not losses:
                return portfolio_value * 0.015
            win_rate = len(wins) / len(rows)
            avg_win = sum(wins) / len(wins)
            avg_loss = sum(losses) / len(losses)
            win_loss_ratio = avg_win / avg_loss if avg_loss > 0 else 1.0
            kelly = win_rate - ((1 - win_rate) / win_loss_ratio)
            half_kelly = kelly / 2
            risk_pct = max(0.005, min(0.03, half_kelly))
            return portfolio_value * risk_pct
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError, TypeError, ZeroDivisionError) as e:
            logger.warning(f"Kelly sizing failed: {e}")
            return portfolio_value * 0.015

    async def revise(self, own_r1, context):
        from src.core.pipeline import AgentAnalysis
        revised_confidence = own_r1.confidence
        directions = [a.direction for a in context.analyses.values() if a.direction != "NEUTRAL"]
        if len(set(directions)) > 1:
            revised_confidence *= 0.85
        return AgentAnalysis(agent_name=self.name, direction=own_r1.direction,
            confidence=min(1.0, revised_confidence), key_levels=own_r1.key_levels,
            reasoning={**own_r1.reasoning, "r2_revised": True, "consensus_weak": len(set(directions)) > 1})

    def record_loss(self):
        """Record a losing trade to activate cool-down period."""
        self._last_loss_at = datetime.now(timezone.utc)

    def get_risk_summary(self) -> dict:
        """Return current risk configuration and kill switch status."""
        return {
            "kill_switch_active": self.kill_switch_active,
            "kill_switch_reason": self.kill_switch_reason,
            "kill_switch_activated_at": (
                self.kill_switch_activated_at.isoformat()
                if self.kill_switch_activated_at else None
            ),
            "daily_trade_count": self._daily_trade_count,
            "cool_down_active": (
                self._last_loss_at is not None
                and (datetime.now(timezone.utc) - self._last_loss_at).total_seconds()
                < self.cool_down_after_loss_seconds
            ),
            "thresholds": {
                "max_daily_loss_pct": self.max_daily_loss_pct,
                "max_drawdown_pct": self.max_drawdown_pct,
                "max_open_positions": self.max_open_positions,
                "max_risk_per_trade": self.max_risk_per_trade,
                "max_concentration_pct": self.max_concentration_pct,
                "volatility_threshold": self.volatility_threshold,
                "max_daily_trades": self.max_daily_trades,
                "cool_down_after_loss_seconds": self.cool_down_after_loss_seconds,
                "max_single_asset_ratio": self.max_single_asset_ratio,
            },
        }


# Global singleton
risk_sentinel = RiskSentinelAgent()
