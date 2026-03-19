"""Order Seal Service — immutable lock on TP1/TP2/SL orders after consensus."""

import logging
from datetime import datetime, timezone

from src.models.signal import OrderSeal

logger = logging.getLogger(__name__)


class OrderSealGuard:
    """Blocks order modifications for sealed trades."""

    def __init__(self, db):
        self._db = db

    async def can_place_orders(self, symbol: str, position_side: str = "BOTH") -> bool:
        existing = await self._db.get_active_seal_by_symbol_side(symbol, position_side)
        if existing:
            logger.info(
                f"SEAL_GUARD: {symbol}/{position_side} already sealed "
                f"(trade={existing.trade_id})"
            )
            return False
        return True

    async def can_modify_orders(self, trade_id: str) -> bool:
        seal = await self._db.get_seal_by_trade(trade_id)
        if seal and seal.is_active:
            logger.info(f"SEAL_GUARD: Cannot modify sealed trade {trade_id}")
            return False
        return True

    async def allow_trailing_sl(self, trade_id: str, reason: str) -> bool:
        """Allow SL modification ONLY for trailing: tp1_hit→BE or tp2_hit→TP1.

        All other SL modifications on sealed trades are BLOCKED.
        """
        ALLOWED_REASONS = {"tp1_hit_trail_to_be", "tp2_hit_trail_to_tp1"}
        seal = await self._db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return True  # No active seal, allow

        if reason not in ALLOWED_REASONS:
            logger.warning(
                "SEAL_GUARD: Blocked SL trail for %s — reason '%s' not in %s",
                trade_id, reason, ALLOWED_REASONS,
            )
            return False

        if reason == "tp1_hit_trail_to_be":
            return True  # TP1 hit detected, allow SL→BE

        if reason == "tp2_hit_trail_to_tp1":
            return seal.tp1_filled  # TP1 must be filled before TP2 trail

        return False


class OrderSealService:
    """Creates and manages immutable order seals."""

    def __init__(self, db, message_bus):
        self._db = db
        self._bus = message_bus

    async def seal(
        self, trade_id: str, symbol: str, position_side: str,
        entry_price: float, stop_loss: float, tp1: float, tp2: float,
        sl_order_id: str, tp1_order_id: str, tp2_order_id: str,
        actual_sl_qty: float, actual_tp1_qty: float, actual_tp2_qty: float,
    ) -> OrderSeal:
        """Create immutable seal. Quantities MUST come from exchange responses."""
        seal = OrderSeal(
            trade_id=trade_id, symbol=symbol, position_side=position_side,
            sealed_at=datetime.now(timezone.utc), sealed_by="consensus",
            entry_price=entry_price, stop_loss=stop_loss,
            take_profit_1=tp1, take_profit_2=tp2,
            sl_order_id=sl_order_id, tp1_order_id=tp1_order_id,
            tp2_order_id=tp2_order_id,
            sl_quantity=actual_sl_qty, tp1_quantity=actual_tp1_qty,
            tp2_quantity=actual_tp2_qty,
        )
        seal = await self._db.insert_seal(seal) or seal
        await self._bus.publish("order.sealed", {
            "trade_id": trade_id, "symbol": symbol,
            "sl": stop_loss, "tp1": tp1, "tp2": tp2,
        })
        logger.info(
            f"SEALED: {symbol}/{position_side} trade={trade_id} "
            f"SL={stop_loss} TP1={tp1} TP2={tp2}"
        )
        return seal

    async def mark_tp_filled(self, trade_id: str, tp_number: int, remaining_qty: float):
        seal = await self._db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return
        if tp_number == 1:
            seal.tp1_filled = True
            seal.tp1_order_id = "FILLED"
            seal.sl_quantity = remaining_qty
        elif tp_number == 2:
            seal.tp2_filled = True
            seal.tp2_order_id = "FILLED"
            seal.sl_quantity = remaining_qty
        else:
            logger.warning("SEAL: invalid tp_number=%d for %s — ignoring", tp_number, trade_id)
            return
        await self._db.update_seal(seal)
        logger.info(f"SEAL_TP{tp_number}_FILLED: {trade_id} remaining_qty={remaining_qty}")

    async def update_sl_after_trail(
        self, trade_id: str, new_sl_order_id: str,
        new_sl_price: float, new_sl_qty: float,
    ):
        """Update seal's SL order ID and price after an allowed trailing SL move."""
        seal = await self._db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return
        old_sl = seal.sl_order_id
        seal.sl_order_id = new_sl_order_id
        seal.stop_loss = new_sl_price
        seal.sl_quantity = new_sl_qty
        await self._db.update_seal(seal)
        logger.info(
            "SEAL_SL_TRAILED: %s old_oid=%s → new_oid=%s price=%.4f qty=%.6f",
            trade_id, old_sl, new_sl_order_id, new_sl_price, new_sl_qty,
        )

    async def deactivate(self, trade_id: str):
        await self._db.deactivate_seal(trade_id)
        logger.info(f"SEAL_DEACTIVATED: {trade_id}")
