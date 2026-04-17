"""ReconciliationService — 30s cycle comparing exchange orders with sealed DB state."""

import asyncio
import logging
import time as _time
from datetime import datetime, timezone

from src.models.signal import OrderSeal

logger = logging.getLogger(__name__)


class ReconciliationService:
    INTERVAL = 30  # seconds
    _REPLACE_COOLDOWN = 120.0  # Don't re-place same order purpose within 120s

    def __init__(self, db, client, order_placer, seal_service, message_bus, gateway=None):
        self._db = db
        self._client = client
        self._order_placer = order_placer
        self._seal_service = seal_service
        self._bus = message_bus
        self._gateway = gateway  # OrderGateway — centralizes dedup + rate limit
        self._last_fix: dict[str, float] = {}  # "seal_id:purpose" → timestamp

    async def start(self):
        """Start reconciliation loop. Runs immediate recovery on startup."""
        logger.info("ReconciliationService starting — initial recovery cycle")
        await self.run_cycle()
        while True:
            await asyncio.sleep(self.INTERVAL)
            try:
                await self.run_cycle()
            except Exception as e:
                logger.error(f"Reconciliation cycle failed: {e}", exc_info=True)
                await self._bus.publish("reconciliation.error", {"error": str(e)})

    async def run_cycle(self):
        active_seals = await self._db.get_active_seals()
        stats = {"checked": 0, "fixes": 0, "skipped_grace": 0}

        for seal in active_seals:
            async with self._order_placer.get_symbol_lock(seal.symbol, seal.position_side):
                try:
                    # Grace period: skip seals with very recent placements
                    # (lifecycle may have just placed orders that haven't appeared on exchange yet)
                    if await self._seal_service.is_recently_placed(seal.trade_id):
                        stats["skipped_grace"] += 1
                        logger.debug(
                            "RECONCILE_GRACE: %s/%s — recently placed, skipping",
                            seal.symbol, seal.position_side,
                        )
                        continue

                    exchange_orders = await self._client.get_open_orders(seal.symbol)
                    position = await self._client.get_position(
                        seal.symbol, seal.position_side or ""
                    )

                    if not position or float(getattr(position, 'quantity', 0)) == 0:
                        await self._cleanup_closed(seal, exchange_orders)
                        stats["fixes"] += 1
                        continue

                    fixes = await self._reconcile_orders(seal, exchange_orders)
                    stats["fixes"] += fixes
                    stats["checked"] += 1
                except Exception as e:
                    logger.error(f"Reconcile failed for {seal.symbol}: {e}", exc_info=True)

        await self._bus.publish("reconciliation.cycle_complete", stats)

    async def reconcile_single(self, trade_id: str):
        """Called by OrderPlacer when sealed trade needs reconciliation."""
        seal = await self._db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return
        async with self._order_placer.get_symbol_lock(seal.symbol, seal.position_side):
            exchange_orders = await self._client.get_open_orders(seal.symbol)
            await self._reconcile_orders(seal, exchange_orders)

    async def _reconcile_orders(self, seal: OrderSeal, exchange_orders: list) -> int:
        fixes = 0
        side_orders = [
            o for o in exchange_orders
            if self._matches_position_side(o, seal.position_side)
        ]
        exchange_map = self._categorize(side_orders, seal)
        now = _time.time()

        for purpose, sealed_price, sealed_qty, sealed_oid in [
            ("STOP_LOSS", seal.stop_loss, seal.sl_quantity, seal.sl_order_id),
            ("TAKE_PROFIT_1", seal.take_profit_1, seal.tp1_quantity, seal.tp1_order_id),
            ("TAKE_PROFIT_2", seal.take_profit_2, seal.tp2_quantity, seal.tp2_order_id),
        ]:
            if sealed_oid == "FILLED":
                continue

            # Skip orders that were never placed (e.g. no TP2 in single-TP mode)
            if not sealed_price or float(sealed_price) <= 0 or not sealed_qty or float(sealed_qty) <= 0:
                continue

            # Per-purpose cooldown: don't replace the same order type within 120s
            cooldown_key = f"{seal.id}:{seal.position_side}:{purpose}"
            last_fix_time = self._last_fix.get(cooldown_key, 0.0)
            if now - last_fix_time < self._REPLACE_COOLDOWN:
                logger.debug("RECONCILE_COOLDOWN: %s %s — skipping (%.0fs ago)",
                             seal.symbol, purpose, now - last_fix_time)
                continue

            exchange_order = exchange_map.get(purpose)
            if not exchange_order:
                # Double-check: re-fetch orders to avoid race with lifecycle placing them
                try:
                    fresh_orders = await self._client.get_open_orders(seal.symbol)
                    fresh_side = [
                        o for o in fresh_orders
                        if self._matches_position_side(o, seal.position_side)
                    ]
                    fresh_map = self._categorize(fresh_side, seal)
                    if fresh_map.get(purpose):
                        logger.info(
                            "RECONCILE_RACE_AVOIDED: %s %s found on re-fetch — skipping placement",
                            seal.symbol, purpose,
                        )
                        continue
                except (ConnectionError, TimeoutError, OSError) as e:
                    # Network error on re-fetch: skip placement to be safe (avoid duplicate)
                    logger.warning(
                        "RECONCILE_REFETCH_FAILED: %s %s — skipping placement to avoid duplicate: %s",
                        seal.symbol, purpose, e,
                    )
                    continue

                # Acquire coordination lock to prevent race with lifecycle verify loop
                async with self._seal_service.coordination():
                    # Re-check grace period under lock (lifecycle may have just placed)
                    if await self._seal_service.is_recently_placed(seal.trade_id, grace_seconds=30.0):
                        logger.info(
                            "RECONCILE_COORD_SKIP: %s %s — placed under lock by lifecycle",
                            seal.symbol, purpose,
                        )
                        continue
                    new_oid = await self._place_order(seal, purpose, sealed_price, sealed_qty)
                    if not new_oid:
                        continue  # Gateway rejected
                    await self._update_seal_oid(seal, purpose, new_oid)
                    self._last_fix[cooldown_key] = now
                    await self._log(seal.id, "MISSING_ORDER_PLACED", {
                        "purpose": purpose, "price": str(sealed_price), "new_order_id": str(new_oid),
                    })
                    fixes += 1
            elif sealed_qty > 0 and abs(float(exchange_order.quantity) - float(sealed_qty)) / float(sealed_qty) > 0.02:
                logger.warning(
                    "RECONCILE_QTY_MISMATCH: %s %s exchange=%.6f sealed=%.6f diff=%.2f%%",
                    seal.symbol, purpose,
                    float(exchange_order.quantity), float(sealed_qty),
                    abs(float(exchange_order.quantity) - float(sealed_qty)) / float(sealed_qty) * 100,
                )
                async with self._seal_service.coordination():
                    await self._client.cancel_order(seal.symbol, exchange_order.order_id)
                    new_oid = await self._place_order(seal, purpose, sealed_price, sealed_qty)
                    if not new_oid:
                        continue  # Gateway rejected
                    await self._update_seal_oid(seal, purpose, new_oid)
                    self._last_fix[cooldown_key] = now
                    await self._log(seal.id, "QUANTITY_FIXED", {
                        "purpose": purpose,
                        "old_qty": str(exchange_order.quantity),
                        "correct_qty": str(sealed_qty),
                    })
                    fixes += 1

        # Excess orders (same position_side only)
        # Include both seal OIDs AND price-matched OIDs to avoid killing valid orders
        seal_oids = {str(seal.sl_order_id), str(seal.tp1_order_id), str(seal.tp2_order_id)}
        matched_oids = {str(o.order_id) for o in exchange_map.values()}
        known_oids = seal_oids | matched_oids
        for order in side_orders:
            if str(order.order_id) not in known_oids:
                logger.info(
                    "ORDER_AUDIT: CANCEL excess %s id=%s pos_side=%s seal=%s caller=reconciliation_excess",
                    seal.symbol, order.order_id, seal.position_side, seal.id,
                )
                await self._client.cancel_order(seal.symbol, order.order_id)
                await self._log(seal.id, "EXCESS_ORDER_CANCELLED", {
                    "order_id": str(order.order_id), "type": getattr(order, 'type', 'unknown'),
                })
                fixes += 1

        return fixes

    def _categorize(self, exchange_orders: list, seal: OrderSeal) -> dict:
        """Map exchange orders to purpose using seal order IDs + price fallback."""
        result = {}
        oid_map = {
            str(seal.sl_order_id): "STOP_LOSS",
            str(seal.tp1_order_id): "TAKE_PROFIT_1",
            str(seal.tp2_order_id): "TAKE_PROFIT_2",
        }

        unmatched = []
        for order in exchange_orders:
            purpose = oid_map.get(str(order.order_id))
            if purpose:
                result[purpose] = order
            else:
                unmatched.append(order)

        # Price proximity fallback
        for order in unmatched:
            price = float(getattr(order, 'stop_price', 0) or 0)
            otype = getattr(order, 'type', '') or getattr(order, 'orderType', '') or order.get('type', '') or order.get('orderType', '')
            if otype in ("STOP_MARKET", "STOP") and "STOP_LOSS" not in result:
                if float(seal.stop_loss) > 0 and abs(price - float(seal.stop_loss)) / float(seal.stop_loss) < 0.001:
                    result["STOP_LOSS"] = order
            elif otype in ("TAKE_PROFIT_MARKET", "TAKE_PROFIT"):
                if "TAKE_PROFIT_1" not in result:
                    if float(seal.take_profit_1) > 0 and abs(price - float(seal.take_profit_1)) / float(seal.take_profit_1) < 0.001:
                        result["TAKE_PROFIT_1"] = order
                        continue
                if "TAKE_PROFIT_2" not in result:
                    if float(seal.take_profit_2) > 0 and abs(price - float(seal.take_profit_2)) / float(seal.take_profit_2) < 0.001:
                        result["TAKE_PROFIT_2"] = order

        return result

    def _matches_position_side(self, order, seal_position_side: str) -> bool:
        if seal_position_side == "BOTH":
            return True
        return getattr(order, 'positionSide', '') == seal_position_side

    async def _place_order(self, seal: OrderSeal, purpose: str, price: float, qty: float) -> str:
        # Safety: if seal was already placed (last_placed_at > 0), orders existed at some point.
        # Don't auto-re-place — they may have been filled.
        # SL/TP are now placed as regular orders, visible in /fapi/v1/openOrders.
        if seal.last_placed_at > 0:
            logger.warning(
                "RECONCILE_SKIP_REPLATE: %s %s — seal was already placed (last_placed_at=%.0f), "
                "NOT auto-re-placing. Orders may have been filled or invisible to API.",
                seal.symbol, purpose, seal.last_placed_at,
            )
            try:
                from src.services.telegram_notifier import send_alert as _tg_alert
                await _tg_alert(
                    f"⚠️ <b>Reconciliation: {purpose} missing</b>\n"
                    f"{seal.symbol}/{seal.position_side}\n"
                    f"Seal exists but order not found on exchange.\n"
                    f"<i>NOT auto-replacing — check manually</i>"
                )
            except Exception:
                pass
            return ""

        # Derive side from position_side
        if seal.position_side == "LONG" or seal.position_side == "BOTH":
            side = "SELL"
        elif seal.position_side == "SHORT":
            side = "BUY"
        else:
            logger.error(f"Ambiguous position_side '{seal.position_side}' for {seal.symbol}")
            raise ValueError(f"Cannot determine order side for position_side={seal.position_side}")

        # Route through OrderGateway if available (centralized dedup + rate limit)
        if self._gateway:
            caller = f"reconciliation_{purpose.lower()}"
            if purpose == "STOP_LOSS":
                result = await self._gateway.place_sl_order(
                    symbol=seal.symbol, side=side, quantity=qty,
                    stop_price=price, position_side=seal.position_side,
                    caller=caller,
                )
            else:
                result = await self._gateway.place_tp_order(
                    symbol=seal.symbol, side=side, quantity=qty,
                    stop_price=price, position_side=seal.position_side,
                    caller=caller,
                )
            if result.get("rejected"):
                logger.warning(
                    "RECONCILE_GATEWAY_REJECTED: %s %s — %s",
                    seal.symbol, purpose, result.get("reason", "unknown"),
                )
                return ""
        else:
            # Fallback: direct client call
            if purpose == "STOP_LOSS":
                result = await self._client.create_stop_loss_order(
                    seal.symbol, side, qty, price
                )
            else:
                result = await self._client.create_take_profit_order(
                    seal.symbol, side, qty, price
                )

        oid = str(getattr(result, 'order_id', result.get('orderId', '') if isinstance(result, dict) else ''))
        logger.info(
            "ORDER_AUDIT: PLACED %s %s side=%s pos_side=%s qty=%.6f price=%.4f id=%s seal=%s caller=reconciliation",
            purpose, seal.symbol, side, seal.position_side, qty, price, oid, seal.id,
        )
        # Record placement timestamp so the other loop skips this seal during grace period
        await self._seal_service.record_placement(seal.trade_id)
        return oid

    async def _update_seal_oid(self, seal: OrderSeal, purpose: str, new_oid: str):
        if purpose == "STOP_LOSS":
            seal.sl_order_id = new_oid
        elif purpose == "TAKE_PROFIT_1":
            seal.tp1_order_id = new_oid
        elif purpose == "TAKE_PROFIT_2":
            seal.tp2_order_id = new_oid
        await self._db.update_seal(seal)

    async def _cleanup_closed(self, seal: OrderSeal, exchange_orders: list):
        side_orders = [
            o for o in exchange_orders
            if self._matches_position_side(o, seal.position_side)
        ]
        for order in side_orders:
            try:
                await self._client.cancel_order(seal.symbol, order.order_id)
            except Exception as e:
                logger.warning(f"Failed to cancel order {order.order_id}: {e}")
        await self._seal_service.deactivate(seal.trade_id)
        await self._log(seal.id, "POSITION_CLOSED", {
            "remaining_orders_cancelled": len(side_orders),
        })

    async def _log(self, seal_id: int, action: str, details: dict):
        await self._db.log_reconciliation(seal_id=seal_id, action=action, details=details)
        logger.info(f"RECONCILIATION: {action} seal={seal_id} {details}")
