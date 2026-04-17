"""Order placement — SL/TP management, TP plan, excess cleanup.

Single point for all exchange order operations.
Only depends on BinanceTradingClient — no other bot modules.
"""

import asyncio
import logging
import time

logger = logging.getLogger(__name__)

# ── Order Type Constants ──────────────────────────────────────────
SL_TYPES = {"STOP_MARKET", "STOP", "STOP_LOSS", "STOP_LOSS_LIMIT"}
TP_TYPES = {"TAKE_PROFIT_MARKET", "TAKE_PROFIT", "TAKE_PROFIT_LIMIT"}


def classify_orders(orders: list[dict]) -> tuple[list[dict], list[dict]]:
    """Split a list of orders into (sl_orders, tp_orders) by type.

    Uses exact type matching against known Binance order types.
    Single source of truth — call this instead of inline string matching.

    Handles both regular orders (field: "type") and algo/conditional orders
    (field: "orderType") from Binance Futures API.
    """
    sl_orders = []
    tp_orders = []
    for o in orders:
        # Regular orders use "type", algo orders use "orderType"
        otype = (o.get("type") or o.get("orderType") or "").upper()
        if otype in SL_TYPES:
            sl_orders.append(o)
        elif otype in TP_TYPES:
            tp_orders.append(o)
        elif "STOP" in otype and "PROFIT" not in otype:
            sl_orders.append(o)  # Fallback for unknown SL-like types
        elif "PROFIT" in otype:
            tp_orders.append(o)  # Fallback for unknown TP-like types
    return sl_orders, tp_orders


class OrderPlacer:
    """Manages SL/TP order placement on Binance.

    All order operations go through OrderGateway if available,
    ensuring centralized deduplication, rate limiting, and invariant enforcement.
    """

    def __init__(self, trading_client, seal_guard=None, reconciliation=None, gateway=None):
        self._client = trading_client
        self._gateway = gateway  # OrderGateway — single entry point
        self._symbol_locks: dict[str, asyncio.Lock] = {}
        self._seal_guard = seal_guard
        self._reconciliation = reconciliation
        self._last_order_replace: dict[str, float] = {}  # cooldown tracker per symbol

    def get_symbol_lock(self, symbol: str, position_side: str | None = None) -> asyncio.Lock:
        """Get or create a per-(symbol, positionSide) asyncio.Lock.

        In hedge mode, LONG and SHORT on the same symbol MUST have
        independent locks to prevent race conditions.
        """
        key = f"{symbol}_{position_side}" if position_side else symbol
        if key not in self._symbol_locks:
            self._symbol_locks[key] = asyncio.Lock()
        return self._symbol_locks[key]

    # ── Exchange Query ─────────────────────────────────────────────

    async def count_exchange_protection_orders(
        self, symbol: str, position_side: str | None = None,
        hedge_mode: bool = False,
    ) -> tuple[list[dict], list[dict]]:
        """Fetch open orders from Binance and split into SL vs TP lists.

        Returns (sl_orders, tp_orders) filtered by positionSide in hedge mode.
        """
        if not self._client:
            return [], []
        try:
            all_orders = await self._client.get_all_open_orders(symbol)
        except Exception as e:
            logger.warning("[orders] Failed to fetch open orders for %s: %s", symbol, e)
            return [], []

        if hedge_mode and position_side:
            all_orders = [
                o for o in all_orders
                if o.get("positionSide", "") == position_side
            ]

        return classify_orders(all_orders)

    async def cleanup_excess_orders(
        self, symbol: str, position_side: str | None,
        sl_orders: list[dict], tp_orders: list[dict],
        expected_tp_count: int = 2,
    ) -> tuple[list[dict], list[dict]]:
        """Cancel excess SL/TP orders. Keeps 1 SL + expected_tp_count TPs."""
        cancelled = 0

        if len(sl_orders) > 1:
            for extra_sl in sl_orders[1:]:
                oid = extra_sl.get("algoId") or extra_sl.get("orderId")
                if oid:
                    try:
                        await self._client.cancel_order(symbol, int(oid))
                        cancelled += 1
                    except Exception:
                        pass
            sl_orders = sl_orders[:1]

        if len(tp_orders) > expected_tp_count:
            for extra_tp in tp_orders[expected_tp_count:]:
                oid = extra_tp.get("algoId") or extra_tp.get("orderId")
                if oid:
                    try:
                        await self._client.cancel_order(symbol, int(oid))
                        cancelled += 1
                    except Exception:
                        pass
            tp_orders = tp_orders[:expected_tp_count]

        if cancelled:
            logger.info("[orders] Cleaned up %d excess orders for %s", cancelled, symbol)

        return sl_orders, tp_orders

    # ── TP Plan ────────────────────────────────────────────────────

    def build_tp_plan(self, trade, total_qty: float, info: dict) -> list[tuple[str, float, float]]:
        """Build TP order plan: TP1(60%) + TP2(40%) = 100%."""
        tp1 = trade.take_profit_1
        tp2 = trade.take_profit_2

        if tp1 > 0 and tp2 > 0:
            q1 = self._client.round_quantity(total_qty * 0.60, info)
            q2 = self._client.round_quantity(total_qty - q1, info)
            return [
                ("TP1", self._client.round_price(tp1, info), q1),
                ("TP2", self._client.round_price(tp2, info), q2),
            ]
        elif tp1 > 0:
            return [("TP1", self._client.round_price(tp1, info), total_qty)]
        return []

    # ── Order Placement ────────────────────────────────────────────

    _ORDER_REPLACE_COOLDOWN = 60.0

    async def replace_orders_for_trade(
        self, trade, position_qty: float,
        sl_side: str, pos_side: str | None, info: dict, now: float,
        save_state_fn=None, force: bool = False,
    ):
        """Cancel all orders for a symbol/positionSide, then place correct SL/TP.

        Atomic: cancel ALL first, verify clean slate, then place new orders.

        Args:
            force: Bypass cooldown for critical paths (partial close, no-orders recovery).
        """
        # Seal guard: sealed trades cannot have orders replaced
        if self._seal_guard:
            trade_id = getattr(trade, 'trade_id', None) or str(getattr(trade, 'id', ''))
            if trade_id and not await self._seal_guard.can_modify_orders(trade_id):
                logger.info(f"SEALED: {trade.symbol} — delegating to ReconciliationService")
                if self._reconciliation:
                    await self._reconciliation.reconcile_single(trade_id)
                return

        # Cooldown: prevent multiple replacements within 60 seconds
        _cooldown_key = (trade.symbol, getattr(trade, 'position_side', '') or 'ONE_WAY')
        _last = self._last_order_replace.get(_cooldown_key, 0.0)
        if not force and time.time() - _last < self._ORDER_REPLACE_COOLDOWN:
            logger.warning(
                "COOLDOWN: %s — skipping order replacement (last=%.0fs ago)",
                trade.symbol, time.time() - _last,
            )
            return
        self._last_order_replace[_cooldown_key] = time.time()

        async with self.get_symbol_lock(trade.symbol, pos_side):
            min_notional = info.get("min_notional", 5.0)

            # Step 1: Cancel ALL existing orders
            for oid in [trade.sl_order_id, trade.tp1_order_id, trade.tp2_order_id]:
                if oid and oid > 0:
                    try:
                        await self._client.cancel_order(trade.symbol, oid)
                    except Exception:
                        pass
            try:
                if pos_side and pos_side.strip():
                    await self._client.cancel_orders_for_position_side(trade.symbol, pos_side)
                else:
                    await self._client.cancel_all_symbol_orders(trade.symbol)
            except Exception:
                pass

            trade.sl_order_id = 0
            trade.tp1_order_id = 0
            trade.tp2_order_id = 0

            await asyncio.sleep(1)

            # Step 2: Verify clean slate
            try:
                remaining = await self._client.get_all_open_orders(trade.symbol)
                if remaining:
                    logger.warning("[orders] %s still has %d open orders after cancel — retrying",
                                   trade.symbol, len(remaining))
                    try:
                        await self._client.cancel_all_symbol_orders(trade.symbol)
                    except Exception:
                        pass
                    await asyncio.sleep(0.5)
            except Exception:
                pass

            # Step 3: Place SL
            if trade.stop_loss > 0 and position_qty > 0:
                sl_price = self._client.round_price(trade.stop_loss, info)
                await self.place_sl_tp_order(
                    trade, "SL", position_qty, sl_price,
                    sl_side, pos_side, info, True, now, save_state_fn,
                )

            # Step 4: Place TPs
            for tp_label, tp_price, tp_qty in self.build_tp_plan(trade, position_qty, info):
                if tp_qty > 0 and tp_qty * tp_price >= min_notional:
                    await self.place_sl_tp_order(
                        trade, tp_label, tp_qty, tp_price,
                        sl_side, pos_side, info, False, now, save_state_fn,
                    )

            trade._orders_placed_once = True
            logger.info("[orders] %s replacement complete: SL=%s TP1=%s TP2=%s",
                        trade.symbol, trade.sl_order_id, trade.tp1_order_id, trade.tp2_order_id)
            if save_state_fn:
                save_state_fn()

    async def place_sl_tp_order(
        self, trade, label: str, qty: float, price: float,
        side: str, pos_side: str | None, info: dict,
        is_sl: bool, now: float, save_state_fn=None,
    ):
        """Place a single SL or TP order and update trade state.

        Max 2 TP hard guard: refuses TP3+ placement.
        Exchange duplicate guard: refuses placement if same type already exists.
        """
        # ── Max 2 TP hard guard ──
        if not is_sl:
            active_tp_count = sum(1 for oid in [
                getattr(trade, 'tp1_order_id', 0),
                getattr(trade, 'tp2_order_id', 0),
            ] if oid and oid > 0)
            if active_tp_count >= 2:
                logger.warning(
                    "MAX_TP_GUARD: %s already has %d TPs — refusing %s placement",
                    trade.symbol, active_tp_count, label,
                )
                return
            if "3" in label:
                logger.warning("TP3_REJECTED: %s — max 2 TP per invariant", trade.symbol)
                return

        # ── Exchange duplicate guard: check if same order type already exists ──
        try:
            existing_sl, existing_tp = await self.count_exchange_protection_orders(
                trade.symbol, pos_side, hedge_mode=bool(pos_side),
            )
            if is_sl and len(existing_sl) >= 1:
                logger.warning(
                    "EXCHANGE_DUP_GUARD: %s already has %d SL on exchange — refusing %s",
                    trade.symbol, len(existing_sl), label,
                )
                # Update trade with existing order ID if missing
                if not getattr(trade, 'sl_order_id', 0) and existing_sl:
                    oid = existing_sl[0].get("algoId") or existing_sl[0].get("orderId", 0)
                    if oid:
                        trade.sl_order_id = oid
                return
            if not is_sl and len(existing_tp) >= 2:
                logger.warning(
                    "EXCHANGE_DUP_GUARD: %s already has %d TPs on exchange — refusing %s",
                    trade.symbol, len(existing_tp), label,
                )
                return
        except Exception as e:
            logger.debug("Exchange duplicate check failed for %s: %s — proceeding", trade.symbol, e)

        try:
            if is_sl:
                if self._gateway:
                    o = await self._gateway.place_sl_order(
                        symbol=trade.symbol, side=side, quantity=qty,
                        stop_price=price, position_side=pos_side,
                        caller=f"order_placer_{label}",
                    )
                    if o.get("rejected"):
                        logger.warning("ORDER_PLACER: SL rejected by gateway: %s", o["reason"])
                        return
                else:
                    o = await self._client.create_stop_loss_order(
                        symbol=trade.symbol, side=side, quantity=qty,
                        stop_price=price, position_side=pos_side,
                    )
                trade.sl_order_id = o.get("algoId", o.get("orderId", 0))
                trade._sl_last_placed = now
            else:
                if self._gateway:
                    o = await self._gateway.place_tp_order(
                        symbol=trade.symbol, side=side, quantity=qty,
                        stop_price=price, position_side=pos_side,
                        caller=f"order_placer_{label}",
                    )
                    if o.get("rejected"):
                        logger.warning("ORDER_PLACER: TP rejected by gateway: %s", o["reason"])
                        return
                else:
                    o = await self._client.create_take_profit_order(
                        symbol=trade.symbol, side=side, quantity=qty,
                        stop_price=price, position_side=pos_side,
                    )
                oid = o.get("algoId", o.get("orderId", 0))
                if label == "TP2":
                    trade.tp2_order_id = oid
                else:
                    trade.tp1_order_id = oid
                trade._tp_last_placed = now

            cooldown_key = f"_{label.lower().replace(' ', '_')}_last_placed"
            setattr(trade, cooldown_key, now)

            if save_state_fn:
                save_state_fn()
            oid_display = trade.sl_order_id if is_sl else (
                trade.tp2_order_id if label == "TP2" else
                trade.tp1_order_id
            )
            logger.info("ORDER_AUDIT: PLACED %s %s side=%s pos_side=%s qty=%.6f price=%.4f id=%s",
                        label, trade.symbol, side, pos_side, qty, price, oid_display)
        except Exception as e:
            logger.error("[orders] %s place failed %s: %s", label, trade.symbol, e)
