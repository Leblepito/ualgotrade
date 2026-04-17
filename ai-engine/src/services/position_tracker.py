"""PositionTracker — in-memory position lifecycle state machine.

States: PENDING → OPEN → TP1_HIT → TP2_HIT → CLOSED | STOPPED
Each transition can emit events via the message bus.
"""

import logging
from datetime import datetime, timezone

from src.core.message_bus import (
    TOPIC_POSITION_OPENED,
    TOPIC_POSITION_UPDATED,
    TOPIC_TRADE_CLOSED,
    message_bus,
)

logger = logging.getLogger(__name__)


class PositionTracker:
    """Tracks open positions and their lifecycle state."""

    def __init__(self):
        self._positions: dict[str, dict] = {}

    def open_position(
        self,
        trade_id: str,
        symbol: str,
        side: str,
        entry_price: float,
        quantity: float,
        stop_loss: float,
        take_profit_1: float,
        take_profit_2: float | None = None,
        take_profit_3: float | None = None,
        signal_id: int | None = None,
    ) -> dict:
        """Register a new open position."""
        pos = {
            "trade_id": trade_id,
            "signal_id": signal_id,
            "symbol": symbol,
            "side": side,
            "entry_price": entry_price,
            "quantity": quantity,
            "remaining_quantity": quantity,
            "stop_loss": stop_loss,
            "take_profit_1": take_profit_1,
            "take_profit_2": take_profit_2,
            "take_profit_3": take_profit_3,
            "status": "OPEN",
            "opened_at": datetime.now(timezone.utc).isoformat(),
            "closed_at": None,
            "exit_price": None,
            "pnl": None,
            "reason": None,
        }
        self._positions[trade_id] = pos
        logger.info("[PositionTracker] Opened %s %s %s @ %.2f", side, symbol, trade_id, entry_price)
        return dict(pos)

    async def emit_position_opened(self, trade_id: str):
        """Emit position.opened event (call after open_position)."""
        pos = self._positions.get(trade_id)
        if pos:
            await message_bus.broadcast(
                sender="position_tracker", topic=TOPIC_POSITION_OPENED,
                payload={"trade_id": trade_id, "symbol": pos["symbol"], "side": pos["side"]},
            )

    def get_position(self, trade_id: str) -> dict | None:
        """Get a position by trade_id. Returns a copy or None."""
        pos = self._positions.get(trade_id)
        return dict(pos) if pos else None

    def get_open_positions(self) -> list[dict]:
        """Return all positions that are not CLOSED."""
        return [
            dict(p) for p in self._positions.values()
            if p["status"] not in ("CLOSED",)
        ]

    def mark_tp_hit(self, trade_id: str, level: int, filled_price: float) -> dict | None:
        """Mark a take-profit level as hit. Reduces remaining quantity."""
        pos = self._positions.get(trade_id)
        if not pos:
            return None

        tp_ratios = {1: 0.50, 2: 0.30, 3: 0.20}
        filled_qty = pos["quantity"] * tp_ratios.get(level, 0)
        pos["remaining_quantity"] = max(0, pos["remaining_quantity"] - filled_qty)
        pos["status"] = f"TP{level}_HIT"

        logger.info(
            "[PositionTracker] TP%d hit for %s @ %.2f (remaining: %.4f)",
            level, trade_id, filled_price, pos["remaining_quantity"],
        )

        if pos["remaining_quantity"] <= 0:
            return self.close_position(trade_id, exit_price=filled_price, reason="take_profit")

        return dict(pos)

    def close_position(
        self, trade_id: str, exit_price: float, reason: str
    ) -> dict | None:
        """Close a position and compute PnL."""
        pos = self._positions.get(trade_id)
        if not pos:
            return None

        if pos["side"] == "LONG":
            pnl = (exit_price - pos["entry_price"]) * pos["quantity"]
        else:
            pnl = (pos["entry_price"] - exit_price) * pos["quantity"]

        pos["status"] = "CLOSED"
        pos["exit_price"] = exit_price
        pos["pnl"] = pnl
        pos["reason"] = reason
        pos["closed_at"] = datetime.now(timezone.utc).isoformat()

        logger.info(
            "[PositionTracker] Closed %s: PnL=%.4f (%s)",
            trade_id, pnl, reason,
        )
        return dict(pos)

    async def emit_trade_closed(self, trade_id: str):
        """Emit trade.closed event so TradeFeedbackService can persist it."""
        pos = self._positions.get(trade_id)
        if pos and pos["status"] == "CLOSED":
            await message_bus.broadcast(
                sender="position_tracker", topic=TOPIC_TRADE_CLOSED,
                payload={
                    "trade_id": trade_id,
                    "symbol": pos["symbol"],
                    "side": pos["side"],
                    "entry_price": pos["entry_price"],
                    "exit_price": pos["exit_price"],
                    "quantity": pos["quantity"],
                    "pnl": pos["pnl"],
                    "reason": pos["reason"],
                },
            )
