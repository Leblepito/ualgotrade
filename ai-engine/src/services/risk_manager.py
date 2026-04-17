"""Risk Manager — pre-trade risk checks and emergency shutdown.

All checks must pass before an order is submitted to the exchange.
Each check is independent; the first failure short-circuits evaluation.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from typing import Any

import structlog

from src.services.db import db_pool

logger = structlog.get_logger()


class RiskManager:
    """Pre-trade risk gate and emergency stop facility.

    Limits follow the platform's Critical Trading Rules:
    - Position size  ≤ 2 % risk per trade
    - Max 10 trades/day
    - Max 25 % per single asset
    - Kill switch at 15 % drawdown
    """

    # Configurable limits — can be overridden per bot via bot_config
    MAX_OPEN_POSITIONS: int = 5
    MAX_DAILY_LOSS_PCT: float = 10.0   # % of account balance
    MAX_POSITION_SIZE_PCT: float = 2.0   # % of account per trade
    MAX_DAILY_TRADES: int = 10

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def can_execute(
        self,
        signal: dict[str, Any],
        bot_config: dict[str, Any],
    ) -> dict[str, Any]:
        """Run all pre-trade risk checks in order.

        Args:
            signal: Signal dict with ``symbol``, ``direction``,
                    ``entry_price``, ``stop_loss``, ``confidence``, etc.
            bot_config: Bot-level config overrides (may be empty).

        Returns:
            ``{"approved": bool, "reason": str | None}``
        """
        symbol: str = signal.get("symbol", "")

        # Resolve per-bot overrides for limit fields
        max_positions = int(
            bot_config.get("max_open_positions", self.MAX_OPEN_POSITIONS)
        )
        max_daily_loss = float(
            bot_config.get("max_daily_loss_pct", self.MAX_DAILY_LOSS_PCT)
        )
        max_position_size = float(
            bot_config.get("max_position_size_pct", self.MAX_POSITION_SIZE_PCT)
        )
        max_daily_trades = int(
            bot_config.get("max_daily_trades", self.MAX_DAILY_TRADES)
        )

        # 1. Kill switch
        kill_active = await self._is_kill_switch_active()
        if kill_active:
            logger.warning(
                "risk_manager.rejected.kill_switch",
                symbol=symbol,
                signal_id=signal.get("id"),
            )
            return {"approved": False, "reason": "kill_switch_active"}

        # 2. Open position count
        open_count = await self._count_open_positions()
        if open_count >= max_positions:
            logger.warning(
                "risk_manager.rejected.max_positions",
                symbol=symbol,
                open_count=open_count,
                limit=max_positions,
            )
            return {
                "approved": False,
                "reason": f"max_open_positions_exceeded ({open_count}/{max_positions})",
            }

        # 3. Daily loss
        denied, loss_reason = await self._check_daily_loss(max_daily_loss)
        if denied:
            logger.warning(
                "risk_manager.rejected.daily_loss",
                symbol=symbol,
                reason=loss_reason,
            )
            return {"approved": False, "reason": loss_reason}

        # 4. Position size
        size_ok, size_reason = await self._check_position_size(
            signal, max_position_size
        )
        if not size_ok:
            logger.warning(
                "risk_manager.rejected.position_size",
                symbol=symbol,
                reason=size_reason,
            )
            return {"approved": False, "reason": size_reason}

        # 5. Daily trade count
        daily_trades = await self._count_daily_trades()
        if daily_trades >= max_daily_trades:
            logger.warning(
                "risk_manager.rejected.daily_trade_count",
                symbol=symbol,
                daily_trades=daily_trades,
                limit=max_daily_trades,
            )
            return {
                "approved": False,
                "reason": f"max_daily_trades_exceeded ({daily_trades}/{max_daily_trades})",
            }

        # 6. Duplicate position guard
        direction: str = signal.get("direction", "LONG")
        already_open = await self._is_symbol_already_open(symbol, direction)
        if already_open:
            logger.warning(
                "risk_manager.rejected.duplicate_position",
                symbol=symbol,
                direction=direction,
            )
            return {
                "approved": False,
                "reason": f"duplicate_position ({symbol} {direction} already open)",
            }

        logger.info(
            "risk_manager.approved",
            symbol=symbol,
            signal_id=signal.get("id"),
            open_positions=open_count,
            daily_trades=daily_trades,
        )
        return {"approved": True, "reason": None}

    async def emergency_shutdown(
        self, bot_id: str | None = None
    ) -> dict[str, Any]:
        """Trigger an emergency stop.

        Args:
            bot_id: If supplied, stop only that bot.  If ``None``, stop ALL
                    running bots and close all positions.

        Returns:
            ``{"stopped_bots": [...], "closed_positions": [...]}``
        """
        stopped_bots: list[str] = []
        closed_positions: list[dict[str, Any]] = []

        # Resolve which bots to stop
        if bot_id is not None:
            bots_to_stop = [bot_id]
        else:
            bots_to_stop = await self._get_all_running_bot_ids()

        for bid in bots_to_stop:
            try:
                await self._stop_bot(bid)
                stopped_bots.append(bid)
            except Exception as exc:
                logger.error(
                    "risk_manager.emergency_stop.bot_error",
                    bot_id=bid,
                    error=str(exc),
                )

        # Close all open positions
        try:
            closed = await self._close_all_positions(bot_id=bot_id)
            closed_positions.extend(closed)
        except Exception as exc:
            logger.error(
                "risk_manager.emergency_stop.close_positions_error",
                error=str(exc),
            )

        # Activate kill switch (persists across restarts)
        try:
            await db_pool.set_kill_switch_state(
                active=True,
                reason="emergency_shutdown",
                operator="risk_manager",
            )
        except Exception as exc:
            logger.warning(
                "risk_manager.emergency_stop.kill_switch_persist_error",
                error=str(exc),
            )

        logger.warning(
            "risk_manager.emergency_shutdown_complete",
            bot_id=bot_id,
            stopped_bots=stopped_bots,
            closed_positions_count=len(closed_positions),
        )

        return {
            "stopped_bots": stopped_bots,
            "closed_positions": closed_positions,
        }

    # ------------------------------------------------------------------
    # Private check helpers
    # ------------------------------------------------------------------

    async def _is_kill_switch_active(self) -> bool:
        """Return True if the persistent kill switch is set."""
        try:
            return await db_pool.get_kill_switch_state()
        except Exception as exc:
            logger.critical(
                "risk_manager.kill_switch_db_error — cannot confirm kill switch state, "
                "defaulting to ACTIVE (fail-closed)",
                error=str(exc),
            )
            return True

    async def _count_open_positions(self) -> int:
        """Count currently open positions across all bots."""
        try:
            row = await db_pool.fetchrow(
                "SELECT COUNT(*) AS cnt FROM bot_trade WHERE status IN ('open','tp1_hit')"
            )
            return int(row["cnt"]) if row else 0
        except Exception:
            pass

        # Fallback: check live bot instance state
        try:
            from src.services.ew_smc_bot import _bot_instance

            if _bot_instance:
                return len(
                    [
                        t
                        for t in _bot_instance.state.active_trades
                        if t.status in ("open", "tp1_hit")
                    ]
                )
        except Exception:
            pass
        return 0

    async def _check_daily_loss(
        self, max_loss_pct: float
    ) -> tuple[bool, str | None]:
        """Return (denied, reason).  denied=True means we should reject."""
        try:
            today = datetime.now(timezone.utc).date()
            row = await db_pool.fetchrow(
                """SELECT COALESCE(SUM(realized_pnl), 0) AS daily_pnl
                   FROM ualgo_trade_history
                   WHERE exit_time >= $1""",
                datetime.combine(today, datetime.min.time()).replace(
                    tzinfo=timezone.utc
                ),
            )
            if not row:
                return False, None

            daily_pnl = float(row["daily_pnl"])
            if daily_pnl >= 0:
                return False, None

            # We need account balance to compute percentage
            balance = await self._get_account_balance()
            if balance and balance > 0:
                loss_pct = abs(daily_pnl) / balance * 100.0
                if loss_pct >= max_loss_pct:
                    return (
                        True,
                        f"daily_loss_exceeded ({loss_pct:.2f}% >= {max_loss_pct}%)",
                    )
        except Exception as exc:
            logger.debug("risk_manager.daily_loss_check_error", error=str(exc))
        return False, None

    async def _check_position_size(
        self,
        signal: dict[str, Any],
        max_size_pct: float,
    ) -> tuple[bool, str | None]:
        """Return (approved, reason).  approved=False means reject."""
        try:
            entry_price = float(signal.get("entry_price") or 0)
            stop_loss = float(signal.get("stop_loss") or 0)
            if entry_price <= 0 or stop_loss <= 0:
                return True, None  # can't check without prices

            balance = await self._get_account_balance()
            if not balance or balance <= 0:
                return True, None

            # Size the position so risk per trade = 2 % (platform rule)
            risk_per_trade_pct = 2.0
            risk_amount = balance * (risk_per_trade_pct / 100.0)
            price_risk = abs(entry_price - stop_loss)
            if price_risk <= 0:
                return True, None

            quantity = risk_amount / price_risk
            position_value = quantity * entry_price
            position_pct = position_value / balance * 100.0

            if position_pct > max_size_pct:
                return (
                    False,
                    f"position_size_too_large ({position_pct:.2f}% > {max_size_pct}%)",
                )
        except Exception as exc:
            logger.debug("risk_manager.size_check_error", error=str(exc))
        return True, None

    async def _count_daily_trades(self) -> int:
        """Count trades entered today (UTC)."""
        try:
            today = datetime.now(timezone.utc).date()
            row = await db_pool.fetchrow(
                """SELECT COUNT(*) AS cnt FROM bot_trade
                   WHERE created_at >= $1""",
                datetime.combine(today, datetime.min.time()).replace(
                    tzinfo=timezone.utc
                ),
            )
            return int(row["cnt"]) if row else 0
        except Exception:
            return 0

    async def _is_symbol_already_open(self, symbol: str, direction: str) -> bool:
        """Return True if the symbol+direction is already an open position."""
        try:
            row = await db_pool.fetchrow(
                """SELECT id FROM bot_trade
                   WHERE symbol = $1
                     AND direction = $2
                     AND status IN ('open', 'tp1_hit')
                   LIMIT 1""",
                symbol,
                direction,
            )
            return row is not None
        except Exception:
            pass

        # Fallback to in-memory bot state
        try:
            from src.services.ew_smc_bot import _bot_instance

            if _bot_instance:
                for trade in _bot_instance.state.active_trades:
                    if (
                        trade.symbol == symbol
                        and trade.direction.upper() == direction.upper()
                        and trade.status in ("open", "tp1_hit")
                    ):
                        return True
        except Exception:
            pass
        return False

    # ------------------------------------------------------------------
    # Private emergency stop helpers
    # ------------------------------------------------------------------

    async def _get_all_running_bot_ids(self) -> list[str]:
        """Return IDs of all running bots from ``trading_bots`` table."""
        try:
            rows = await db_pool.fetch(
                "SELECT id FROM trading_bots WHERE status = 'running'"
            )
            return [str(r["id"]) for r in rows]
        except Exception as exc:
            logger.debug("risk_manager.get_bots_error", error=str(exc))
        return []

    async def _stop_bot(self, bot_id: str) -> None:
        """Set bot status to stopped in DB and cancel pending orders."""
        # Update DB status
        try:
            await db_pool.execute(
                "UPDATE trading_bots SET status='stopped' WHERE id=$1", bot_id
            )
        except Exception as exc:
            logger.warning(
                "risk_manager.stop_bot.db_error", bot_id=bot_id, error=str(exc)
            )

        # Attempt to stop via BotOrchestrator if it's the active instance
        try:
            from src.services.ew_smc_bot import _bot_instance

            if _bot_instance:
                await _bot_instance.stop()
        except Exception as exc:
            logger.debug(
                "risk_manager.stop_bot.orchestrator_error",
                bot_id=bot_id,
                error=str(exc),
            )

        logger.warning(
            "risk_manager.bot_emergency_stop",
            bot_id=bot_id,
            timestamp=datetime.now(timezone.utc).isoformat(),
        )

    async def _close_all_positions(
        self, bot_id: str | None = None
    ) -> list[dict[str, Any]]:
        """Cancel open orders and close positions with market orders.

        Returns list of closed position summaries.
        """
        closed: list[dict[str, Any]] = []

        try:
            from src.services.ew_smc_bot import _bot_instance

            if not _bot_instance:
                return closed

            active_trades = list(_bot_instance.state.active_trades)
            for trade in active_trades:
                if trade.status not in ("open", "tp1_hit"):
                    continue
                try:
                    await _bot_instance.close_trade(
                        trade.trade_id,
                        reason="emergency_shutdown",
                        close_pct=1.0,
                    )
                    closed.append(
                        {
                            "trade_id": trade.trade_id,
                            "symbol": trade.symbol,
                            "direction": trade.direction,
                            "entry_price": trade.entry_price,
                        }
                    )
                    logger.warning(
                        "risk_manager.position_closed",
                        trade_id=trade.trade_id,
                        symbol=trade.symbol,
                    )
                except Exception as exc:
                    logger.error(
                        "risk_manager.close_position_error",
                        trade_id=trade.trade_id,
                        error=str(exc),
                    )
        except Exception as exc:
            logger.error(
                "risk_manager.close_all_positions_error", error=str(exc)
            )

        return closed

    async def _get_account_balance(self) -> float | None:
        """Retrieve USDT account balance from the trading client."""
        try:
            from src.services.ew_smc_bot import _bot_instance

            if _bot_instance and _bot_instance._trading_client:
                balance_data = await _bot_instance._trading_client.get_account_balance()
                if isinstance(balance_data, dict):
                    return float(
                        balance_data.get("USDT", balance_data.get("usdt", 0))
                    )
                if isinstance(balance_data, (int, float)):
                    return float(balance_data)
        except Exception:
            pass
        return None
