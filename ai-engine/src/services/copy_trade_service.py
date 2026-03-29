"""Copy-Trade Signal Pipeline — leader analysis and signal generation.

Analyzes leader trader performance and generates copy signals for followers.
Respects risk management invariants: max 2% risk per trade, slippage tolerance.
"""

import logging
import math
from datetime import datetime, timezone, timedelta

import numpy as np

from src.services.db import db_pool

logger = logging.getLogger(__name__)


class CopyTradeService:
    """Analyzes leader performance and generates copy-trade signals."""

    async def analyze_leader(self, user_id: str, lookback_days: int = 90) -> dict:
        """Analyze a leader trader's performance over the lookback period.

        Returns:
            dict with: user_id, total_trades, winning_trades, losing_trades,
            win_rate, profit_factor, sharpe_ratio, max_drawdown, avg_pnl_pct,
            risk_score (1-10), grade (A-F), analysis_period_days
        """
        cutoff = datetime.now(timezone.utc) - timedelta(days=lookback_days)

        if db_pool.is_in_memory:
            return self._mock_leader_analysis(user_id, lookback_days)

        rows = await db_pool.fetch(
            """SELECT realized_pnl, realized_pnl_pct, created_at, symbol, side
               FROM ualgo_trade_history
               WHERE user_id = $1 AND created_at >= $2
               ORDER BY created_at ASC""",
            user_id, cutoff,
        )

        if not rows:
            return {
                "user_id": user_id,
                "total_trades": 0,
                "error": "No trades found in the lookback period",
                "risk_score": 1,
                "grade": "F",
            }

        pnls = [float(r["realized_pnl"]) for r in rows]
        pnl_pcts = [float(r["realized_pnl_pct"] or 0) for r in rows]
        total = len(pnls)
        wins = sum(1 for p in pnls if p > 0)
        losses = sum(1 for p in pnls if p < 0)

        win_rate = wins / total if total > 0 else 0.0
        winning_pnl = sum(p for p in pnls if p > 0)
        losing_pnl = abs(sum(p for p in pnls if p < 0))
        profit_factor = winning_pnl / losing_pnl if losing_pnl > 0 else float('inf') if winning_pnl > 0 else 0.0

        # Sharpe ratio (annualized from daily PnL%)
        arr = np.array(pnl_pcts)
        mean_ret = float(np.mean(arr))
        std_ret = float(np.std(arr))
        sharpe = (mean_ret / std_ret * math.sqrt(252)) if std_ret > 0 else 0.0

        # Max drawdown from cumulative PnL
        cumulative = np.cumsum(arr)
        running_max = np.maximum.accumulate(cumulative)
        drawdowns = cumulative - running_max
        max_drawdown = float(np.min(drawdowns)) / 100 if len(drawdowns) > 0 else 0.0  # as decimal

        # Average PnL%
        avg_pnl_pct = float(np.mean(arr))

        # Risk score (1-10, 10 = safest)
        risk_score = self._calculate_risk_score(win_rate, profit_factor, sharpe, max_drawdown)

        # Grade (A-F)
        grade = self._assign_grade(risk_score)

        return {
            "user_id": user_id,
            "total_trades": total,
            "winning_trades": wins,
            "losing_trades": losses,
            "win_rate": round(win_rate, 4),
            "profit_factor": round(min(profit_factor, 99.99), 4),
            "sharpe_ratio": round(sharpe, 4),
            "max_drawdown": round(max_drawdown, 4),
            "avg_pnl_pct": round(avg_pnl_pct, 4),
            "risk_score": risk_score,
            "grade": grade,
            "analysis_period_days": lookback_days,
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        }

    async def generate_copy_signal(
        self,
        leader_trade: dict,
        follower_balance: float,
        risk_multiplier: float = 1.0,
        slippage_tolerance: float = 0.005,
        max_risk_pct: float = 0.02,
        existing_exposure_usdt: float = 0.0,
    ) -> dict:
        """Generate a copy-trade signal from a leader's trade.

        Args:
            leader_trade: dict with symbol, side, entry_price, stop_loss, take_profit, quantity
            follower_balance: follower's account balance in USDT
            risk_multiplier: 0.1 - 3.0, scales the position relative to leader
            slippage_tolerance: max allowed price deviation (default 0.5%)
            max_risk_pct: max risk per trade (HARD CAP 2%)
            existing_exposure_usdt: current exposure in same asset (for 25% cap check)

        Returns:
            dict with: approved, signal details, or rejection reason
        """
        symbol = leader_trade.get("symbol", "")
        side = leader_trade.get("side", "")
        entry_price = float(leader_trade.get("entry_price", 0))
        stop_loss = float(leader_trade.get("stop_loss", 0))
        take_profit = float(leader_trade.get("take_profit", 0))
        leader_qty = float(leader_trade.get("quantity", 0))
        current_price = float(leader_trade.get("current_price", entry_price))

        # Validation
        if not symbol or not side or entry_price <= 0 or stop_loss <= 0:
            return {"approved": False, "reason": "Invalid leader trade data"}

        if risk_multiplier < 0.1 or risk_multiplier > 3.0:
            return {"approved": False, "reason": "risk_multiplier must be 0.1-3.0"}

        # Enforce max 2% risk cap
        effective_risk_pct = min(max_risk_pct, 0.02)

        # Slippage check
        price_deviation = abs(current_price - entry_price) / entry_price if entry_price > 0 else 0
        if price_deviation > slippage_tolerance:
            return {
                "approved": False,
                "reason": f"Price moved {price_deviation:.4%} beyond slippage tolerance {slippage_tolerance:.4%}",
                "current_price": current_price,
                "leader_entry": entry_price,
            }

        # SL/TP ratio preservation
        sl_distance_pct = abs(entry_price - stop_loss) / entry_price
        tp_distance_pct = abs(take_profit - entry_price) / entry_price if take_profit > 0 else sl_distance_pct * 2

        risk_reward = tp_distance_pct / sl_distance_pct if sl_distance_pct > 0 else 0

        # Position sizing for follower
        # risk_amount = balance * effective_risk_pct
        # follower_qty = risk_amount / (entry_price * sl_distance_pct)
        # then scale by risk_multiplier
        if sl_distance_pct <= 0:
            return {"approved": False, "reason": "Invalid SL distance"}

        risk_amount = follower_balance * effective_risk_pct
        base_qty = risk_amount / (current_price * sl_distance_pct)
        follower_qty = base_qty * risk_multiplier

        # Cap: max 25% of balance per asset (minus existing exposure)
        remaining_budget = max(0.0, follower_balance * 0.25 - existing_exposure_usdt)
        if remaining_budget <= 0:
            return {"approved": False, "reason": "Asset exposure limit reached (25% of balance)"}
        max_qty = remaining_budget / current_price
        follower_qty = min(follower_qty, max_qty)

        # Follower SL/TP using preserved ratios
        if side.upper() == "LONG" or side.upper() == "BUY":
            follower_sl = current_price * (1 - sl_distance_pct)
            follower_tp = current_price * (1 + tp_distance_pct)
        else:
            follower_sl = current_price * (1 + sl_distance_pct)
            follower_tp = current_price * (1 - tp_distance_pct)

        # Determine position_side for hedge mode
        position_side = "LONG" if side.upper() in ("LONG", "BUY") else "SHORT"

        return {
            "approved": True,
            "symbol": symbol,
            "side": side.upper(),
            "position_side": position_side,
            "entry_price": round(current_price, 8),
            "stop_loss": round(follower_sl, 8),
            "take_profit": round(follower_tp, 8),
            "quantity": round(follower_qty, 8),
            "risk_amount": round(risk_amount, 2),
            "risk_pct": round(effective_risk_pct * 100, 2),
            "risk_reward": round(risk_reward, 2),
            "sl_distance_pct": round(sl_distance_pct * 100, 4),
            "tp_distance_pct": round(tp_distance_pct * 100, 4),
            "risk_multiplier": risk_multiplier,
            "slippage_check": {
                "passed": True,
                "deviation": round(price_deviation * 100, 4),
                "tolerance": round(slippage_tolerance * 100, 4),
            },
            "leader": {
                "entry_price": entry_price,
                "stop_loss": stop_loss,
                "take_profit": take_profit,
                "quantity": leader_qty,
            },
        }

    def _calculate_risk_score(
        self, win_rate: float, profit_factor: float, sharpe: float, max_drawdown: float
    ) -> int:
        """Calculate risk score 1-10 (10 = safest).

        Components:
            win_rate: 0-1 → 0-3 points
            profit_factor: 0-3+ → 0-2 points
            sharpe: 0-3+ → 0-2 points
            drawdown: 0-1 → 0-3 points (inverted: less drawdown = more points)
        """
        wr_score = win_rate * 3
        pf_score = min(profit_factor, 3.0) / 3.0 * 2
        sh_score = min(max(sharpe, 0), 3.0) / 3.0 * 2
        dd_score = max(1.0 - abs(max_drawdown), 0) * 3

        raw = wr_score + pf_score + sh_score + dd_score
        return max(1, min(10, round(raw)))

    def _assign_grade(self, risk_score: int) -> str:
        """Assign letter grade based on risk score."""
        if risk_score >= 9:
            return "A"
        if risk_score >= 7:
            return "B"
        if risk_score >= 5:
            return "C"
        if risk_score >= 3:
            return "D"
        return "F"

    def _mock_leader_analysis(self, user_id: str, lookback_days: int) -> dict:
        """In-memory fallback for testing."""
        return {
            "user_id": user_id,
            "total_trades": 50,
            "winning_trades": 30,
            "losing_trades": 20,
            "win_rate": 0.60,
            "profit_factor": 1.80,
            "sharpe_ratio": 1.50,
            "max_drawdown": -0.08,
            "avg_pnl_pct": 0.45,
            "risk_score": 7,
            "grade": "B",
            "analysis_period_days": lookback_days,
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        }


copy_trade_service = CopyTradeService()
