"""Order Seal Service — immutable lock on TP1/TP2/SL orders after consensus."""

import asyncio
import logging
import time as _time
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from src.models.signal import OrderSeal

logger = logging.getLogger(__name__)

# Grace period: reconciliation skips "missing" orders placed within this window
PLACEMENT_GRACE_SECONDS = 120.0


# ── Allowed callers for OrderImmutabilityGuard ──
ALLOWED_CANCEL_CALLERS = frozenset({
    "lifecycle_tp1_trail",
    "lifecycle_tp2_trail",
    "reconciliation_excess",
    "reconciliation_missing",
    "reconciliation_qty_fix",
    "position_close",
})

ALLOWED_PLACE_CALLERS = frozenset({
    "lifecycle_tp1_trail",
    "lifecycle_tp2_trail",
    "reconciliation_missing",
    "reconciliation_qty_fix",
    "initial_placement",
})


class OrderImmutabilityGuard:
    """Validates that only authorized callers can cancel/place sealed orders.

    Once an order is sealed, only specific lifecycle and reconciliation
    paths may modify it. Hedge, manual, and arbitrary callers are BLOCKED.
    """

    def __init__(self, seal_guard):
        self._seal_guard = seal_guard

    async def validate_cancel(self, trade_id: str, caller: str) -> bool:
        """Check if caller is allowed to cancel orders for a sealed trade."""
        if not self._seal_guard:
            return True
        seal = await self._seal_guard._db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return True  # Not sealed, anyone can cancel
        if caller not in ALLOWED_CANCEL_CALLERS:
            logger.warning(
                "IMMUTABILITY_BLOCKED: cancel denied for trade=%s caller='%s' — not in allowed list",
                trade_id, caller,
            )
            return False
        return True

    async def validate_place(self, trade_id: str, caller: str) -> bool:
        """Check if caller is allowed to place orders for a sealed trade."""
        if not self._seal_guard:
            return True
        seal = await self._seal_guard._db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return True
        if caller not in ALLOWED_PLACE_CALLERS:
            logger.warning(
                "IMMUTABILITY_BLOCKED: place denied for trade=%s caller='%s' — not in allowed list",
                trade_id, caller,
            )
            return False
        return True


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
        self._seal_locks: dict[str, asyncio.Lock] = {}  # per-seal atomic locks
        # Shared coordination lock: lifecycle and reconciliation acquire this
        # before placing orders to prevent duplicate SL/TP placement.
        # Instance-level to avoid RuntimeError with multiple event loops in tests.
        self._coordination_lock = asyncio.Lock()

    def _get_seal_lock(self, seal_id: str) -> asyncio.Lock:
        """Get or create a per-seal asyncio.Lock for atomic updates."""
        key = str(seal_id)
        return self._seal_locks.setdefault(key, asyncio.Lock())

    @asynccontextmanager
    async def atomic_update(self, seal_id: str):
        """Context manager for atomic seal updates.

        Prevents race conditions where TP1 hit → SL cancel → seal update
        can be interleaved with reconciliation reading stale order IDs.

        Usage:
            async with seal_service.atomic_update(seal.id):
                cancel old SL → place new SL → update seal → mark TP filled
        """
        lock = self._get_seal_lock(seal_id)
        async with lock:
            yield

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
        self._seal_locks.pop(trade_id, None)
        logger.info(f"SEAL_DEACTIVATED: {trade_id}")

    async def record_placement(self, trade_id: str):
        """Stamp last_placed_at and bump seq on a seal after order placement.

        Called by lifecycle and reconciliation after successfully placing
        any SL/TP order so the other loop can detect the recent placement
        and skip duplicate placement.
        """
        seal = await self._db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return
        seal.last_placed_at = _time.time()
        seal.seq += 1
        await self._db.update_seal(seal)
        logger.debug(
            "SEAL_PLACEMENT_RECORDED: %s seq=%d last_placed_at=%.0f",
            trade_id, seal.seq, seal.last_placed_at,
        )

    async def is_recently_placed(self, trade_id: str, grace_seconds: float = PLACEMENT_GRACE_SECONDS) -> bool:
        """Return True if an order was placed on this seal within grace_seconds.

        Used by reconciliation to avoid treating recently-placed orders
        (that haven't appeared on exchange yet due to network lag) as "missing".
        """
        seal = await self._db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return False
        if seal.last_placed_at <= 0:
            return False
        elapsed = _time.time() - seal.last_placed_at
        if elapsed < grace_seconds:
            logger.debug(
                "SEAL_RECENTLY_PLACED: %s %.0fs ago (grace=%ds) — skip reconciliation fix",
                trade_id, elapsed, grace_seconds,
            )
            return True
        return False

    @asynccontextmanager
    async def coordination(self):
        """Acquire the shared coordination lock.

        Both lifecycle._verify_sl_tp_loop and reconciliation.run_cycle
        should acquire this lock before placing orders to prevent
        the race condition where both loops see "missing" orders
        and place duplicates.
        """
        async with self._coordination_lock:
            yield
