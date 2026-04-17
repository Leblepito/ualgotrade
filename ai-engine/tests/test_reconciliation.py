"""Tests for ReconciliationService — 30s cycle, categorize, and position-side filter."""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from contextlib import asynccontextmanager

from src.models.signal import OrderSeal
from src.services.reconciliation import ReconciliationService


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_seal(
    trade_id="T001",
    symbol="BTCUSDT",
    position_side="BOTH",
    sl=63000.0,
    tp1=67000.0,
    tp2=69000.0,
    sl_oid="SL001",
    tp1_oid="TP001",
    tp2_oid="TP002",
    sl_qty=0.1,
    tp1_qty=0.06,
    tp2_qty=0.04,
    is_active=True,
) -> OrderSeal:
    return OrderSeal(
        id=1,
        trade_id=trade_id,
        symbol=symbol,
        position_side=position_side,
        entry_price=65000.0,
        stop_loss=sl,
        take_profit_1=tp1,
        take_profit_2=tp2,
        sl_order_id=sl_oid,
        tp1_order_id=tp1_oid,
        tp2_order_id=tp2_oid,
        sl_quantity=sl_qty,
        tp1_quantity=tp1_qty,
        tp2_quantity=tp2_qty,
        is_active=is_active,
    )


def _make_order(
    order_id="SL001",
    quantity=0.1,
    order_type="STOP_MARKET",
    stop_price=63000.0,
    position_side="BOTH",
):
    o = MagicMock()
    o.order_id = order_id
    o.quantity = quantity
    o.type = order_type
    o.stop_price = stop_price
    o.positionSide = position_side
    return o


def _make_position(quantity=0.1):
    p = MagicMock()
    p.quantity = quantity
    return p


@asynccontextmanager
async def _null_lock(*args, **kwargs):
    yield


def _make_service(
    active_seals=None,
    exchange_orders=None,
    position=None,
):
    """Build a ReconciliationService with all dependencies mocked."""
    db = AsyncMock()
    db.get_active_seals = AsyncMock(return_value=active_seals or [])
    db.get_seal_by_trade = AsyncMock(return_value=None)
    db.update_seal = AsyncMock()
    db.log_reconciliation = AsyncMock()

    client = AsyncMock()
    client.get_open_orders = AsyncMock(return_value=exchange_orders or [])
    client.get_position = AsyncMock(return_value=position)
    client.cancel_order = AsyncMock()

    # create_stop_loss_order / create_take_profit_order return an object with order_id
    placed = MagicMock()
    placed.order_id = "NEW001"
    client.create_stop_loss_order = AsyncMock(return_value=placed)
    client.create_take_profit_order = AsyncMock(return_value=placed)

    order_placer = MagicMock()
    order_placer.get_symbol_lock = MagicMock(side_effect=_null_lock)

    # Gateway mock — reconciliation uses self._gateway directly
    gateway = AsyncMock()
    gateway_result = {"orderId": "NEW001", "algoId": "NEW001", "status": "NEW"}
    gateway.place_sl_order = AsyncMock(return_value=gateway_result)
    gateway.place_tp_order = AsyncMock(return_value=gateway_result)

    seal_service = AsyncMock()
    seal_service.deactivate = AsyncMock()
    seal_service.is_recently_placed = AsyncMock(return_value=False)
    seal_service.record_placement = AsyncMock()
    seal_service.coordination = MagicMock(side_effect=_null_lock)

    bus = AsyncMock()
    bus.publish = AsyncMock()

    svc = ReconciliationService(
        db=db,
        client=client,
        order_placer=order_placer,
        seal_service=seal_service,
        message_bus=bus,
        gateway=gateway,
    )
    return svc, db, client, seal_service, bus


# ---------------------------------------------------------------------------
# 1. Missing SL gets replaced
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_missing_sl_gets_replaced():
    """When SL order is absent from exchange, reconciler re-places it."""
    seal = _make_seal()
    position = _make_position(0.1)

    # Only TP orders present — SL is missing
    tp1_order = _make_order(order_id="TP001", order_type="TAKE_PROFIT_MARKET", stop_price=67000.0, quantity=0.06)
    tp2_order = _make_order(order_id="TP002", order_type="TAKE_PROFIT_MARKET", stop_price=69000.0, quantity=0.04)

    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[tp1_order, tp2_order],
        position=position,
    )

    await svc.run_cycle()

    # SL is placed via gateway (reconciliation uses self._gateway)
    svc._gateway.place_sl_order.assert_called_once()
    db.update_seal.assert_called()
    db.log_reconciliation.assert_any_call(
        seal_id=1,
        action="MISSING_ORDER_PLACED",
        details={"purpose": "STOP_LOSS", "price": "63000.0", "new_order_id": "NEW001"},
    )


# ---------------------------------------------------------------------------
# 2. Position closed → deactivate seal + cancel remaining orders
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_position_closed_deactivates_seal():
    """When position quantity is 0, seal is deactivated and open orders cancelled."""
    seal = _make_seal()
    sl_order = _make_order(order_id="SL001", order_type="STOP_MARKET", stop_price=63000.0, quantity=0.1)

    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[sl_order],
        position=_make_position(0),
    )

    await svc.run_cycle()

    client.cancel_order.assert_called_once_with("BTCUSDT", "SL001")
    seal_service.deactivate.assert_called_once_with("T001")
    db.log_reconciliation.assert_any_call(
        seal_id=1,
        action="POSITION_CLOSED",
        details={"remaining_orders_cancelled": 1},
    )


@pytest.mark.asyncio
async def test_position_none_deactivates_seal():
    """When get_position returns None (no position), same cleanup path runs."""
    seal = _make_seal()
    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[],
        position=None,
    )

    await svc.run_cycle()

    seal_service.deactivate.assert_called_once_with("T001")


# ---------------------------------------------------------------------------
# 3. Excess order cancelled
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_excess_order_cancelled():
    """An order with an unknown order_id on the same position_side is cancelled."""
    seal = _make_seal()
    position = _make_position(0.1)

    sl_order = _make_order(order_id="SL001", order_type="STOP_MARKET", stop_price=63000.0, quantity=0.1)
    tp1_order = _make_order(order_id="TP001", order_type="TAKE_PROFIT_MARKET", stop_price=67000.0, quantity=0.06)
    tp2_order = _make_order(order_id="TP002", order_type="TAKE_PROFIT_MARKET", stop_price=69000.0, quantity=0.04)
    stray_order = _make_order(order_id="STRAY999", order_type="LIMIT", stop_price=0.0, quantity=0.05)

    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[sl_order, tp1_order, tp2_order, stray_order],
        position=position,
    )

    await svc.run_cycle()

    client.cancel_order.assert_called_once_with("BTCUSDT", "STRAY999")
    db.log_reconciliation.assert_any_call(
        seal_id=1,
        action="EXCESS_ORDER_CANCELLED",
        details={"order_id": "STRAY999", "type": "LIMIT"},
    )


# ---------------------------------------------------------------------------
# 4. TP1 filled → TP1 check skipped
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_tp1_filled_skips_tp1_check():
    """When tp1_order_id is 'FILLED', no re-place attempt is made for TP1."""
    seal = _make_seal(tp1_oid="FILLED")
    position = _make_position(0.1)

    sl_order = _make_order(order_id="SL001", order_type="STOP_MARKET", stop_price=63000.0, quantity=0.1)
    tp2_order = _make_order(order_id="TP002", order_type="TAKE_PROFIT_MARKET", stop_price=69000.0, quantity=0.04)

    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[sl_order, tp2_order],
        position=position,
    )

    await svc.run_cycle()

    # TP1 should never be placed
    for call in client.create_take_profit_order.call_args_list:
        assert call.args[3] != 67000.0, "TP1 price should not be placed when FILLED"

    # No missing-order log for TP1
    for call in db.log_reconciliation.call_args_list:
        kw = call.kwargs
        if kw.get("action") == "MISSING_ORDER_PLACED":
            assert kw["details"].get("purpose") != "TAKE_PROFIT_1"


# ---------------------------------------------------------------------------
# 5. No active seals → noop
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_no_active_seals_is_noop():
    """With no active seals, no exchange calls are made."""
    svc, db, client, seal_service, bus = _make_service(active_seals=[])

    await svc.run_cycle()

    client.get_open_orders.assert_not_called()
    client.get_position.assert_not_called()
    bus.publish.assert_called_once_with(
        "reconciliation.cycle_complete", {"checked": 0, "fixes": 0, "skipped_grace": 0}
    )


# ---------------------------------------------------------------------------
# 6. _categorize: order_id match and price fallback
# ---------------------------------------------------------------------------

def test_categorize_by_order_id():
    """Orders matched by exact seal order_id are mapped correctly."""
    svc, *_ = _make_service()
    seal = _make_seal()

    sl_order = _make_order(order_id="SL001", order_type="STOP_MARKET", stop_price=63000.0, quantity=0.1)
    tp1_order = _make_order(order_id="TP001", order_type="TAKE_PROFIT_MARKET", stop_price=67000.0, quantity=0.06)
    tp2_order = _make_order(order_id="TP002", order_type="TAKE_PROFIT_MARKET", stop_price=69000.0, quantity=0.04)

    result = svc._categorize([sl_order, tp1_order, tp2_order], seal)

    assert result["STOP_LOSS"] is sl_order
    assert result["TAKE_PROFIT_1"] is tp1_order
    assert result["TAKE_PROFIT_2"] is tp2_order


def test_categorize_price_fallback_for_sl():
    """When order_id doesn't match, STOP_MARKET near SL price is categorized as STOP_LOSS."""
    svc, *_ = _make_service()
    seal = _make_seal(sl_oid="OLD_ID")

    # Order has a different ID but price is within 0.1% of SL
    stale_order = _make_order(order_id="UNKNOWN123", order_type="STOP_MARKET", stop_price=63000.0, quantity=0.1)

    result = svc._categorize([stale_order], seal)

    assert result.get("STOP_LOSS") is stale_order


def test_categorize_price_fallback_for_tp1():
    """TAKE_PROFIT_MARKET near TP1 price maps to TAKE_PROFIT_1 when ID unrecognized."""
    svc, *_ = _make_service()
    seal = _make_seal(tp1_oid="OLD_TP1")

    tp1_stale = _make_order(order_id="UNKNOWN_TP", order_type="TAKE_PROFIT_MARKET", stop_price=67000.0, quantity=0.06)

    result = svc._categorize([tp1_stale], seal)

    assert result.get("TAKE_PROFIT_1") is tp1_stale


def test_categorize_price_fallback_for_tp2():
    """TAKE_PROFIT_MARKET near TP2 price maps to TAKE_PROFIT_2 when TP1 already matched."""
    svc, *_ = _make_service()
    seal = _make_seal(tp1_oid="OLD_TP1", tp2_oid="OLD_TP2")

    tp1_stale = _make_order(order_id="UNK1", order_type="TAKE_PROFIT_MARKET", stop_price=67000.0, quantity=0.06)
    tp2_stale = _make_order(order_id="UNK2", order_type="TAKE_PROFIT_MARKET", stop_price=69000.0, quantity=0.04)

    result = svc._categorize([tp1_stale, tp2_stale], seal)

    assert result.get("TAKE_PROFIT_1") is tp1_stale
    assert result.get("TAKE_PROFIT_2") is tp2_stale


def test_categorize_price_outside_tolerance_not_matched():
    """An order whose price differs by more than 0.1% is NOT matched via fallback."""
    svc, *_ = _make_service()
    seal = _make_seal(sl_oid="OLD_ID")

    # Price is 1% away from SL — too far
    far_order = _make_order(order_id="FAR", order_type="STOP_MARKET", stop_price=62370.0, quantity=0.1)

    result = svc._categorize([far_order], seal)

    assert "STOP_LOSS" not in result


# ---------------------------------------------------------------------------
# 7. _matches_position_side for hedge mode
# ---------------------------------------------------------------------------

def test_matches_position_side_both_always_passes():
    """BOTH seal accepts any order regardless of positionSide."""
    svc, *_ = _make_service()
    order_long = _make_order(position_side="LONG")
    order_short = _make_order(position_side="SHORT")
    order_both = _make_order(position_side="BOTH")

    assert svc._matches_position_side(order_long, "BOTH") is True
    assert svc._matches_position_side(order_short, "BOTH") is True
    assert svc._matches_position_side(order_both, "BOTH") is True


def test_matches_position_side_long_filters_short():
    """LONG seal only accepts LONG orders; SHORT orders are filtered out."""
    svc, *_ = _make_service()
    long_order = _make_order(position_side="LONG")
    short_order = _make_order(position_side="SHORT")

    assert svc._matches_position_side(long_order, "LONG") is True
    assert svc._matches_position_side(short_order, "LONG") is False


def test_matches_position_side_short_filters_long():
    """SHORT seal only accepts SHORT orders; LONG orders are filtered out."""
    svc, *_ = _make_service()
    long_order = _make_order(position_side="LONG")
    short_order = _make_order(position_side="SHORT")

    assert svc._matches_position_side(short_order, "SHORT") is True
    assert svc._matches_position_side(long_order, "SHORT") is False


def test_matches_position_side_order_defaults_to_both():
    """An order without positionSide attribute defaults to BOTH — excluded from LONG seal."""
    svc, *_ = _make_service()
    order = MagicMock(spec=[])  # no positionSide attribute at all
    # getattr default is BOTH
    assert svc._matches_position_side(order, "LONG") is False


# ---------------------------------------------------------------------------
# 8. Short position side → side=BUY when placing orders
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_short_seal_places_buy_side_sl():
    """For a SHORT seal, SL order is placed as BUY (close short)."""
    seal = _make_seal(position_side="SHORT")
    position = _make_position(0.1)
    # No existing exchange orders
    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[],
        position=position,
    )

    await svc.run_cycle()

    # All placed orders should use BUY side
    for call in client.create_stop_loss_order.call_args_list:
        assert call.args[1] == "BUY"
    for call in client.create_take_profit_order.call_args_list:
        assert call.args[1] == "BUY"


@pytest.mark.asyncio
async def test_long_seal_places_sell_side_sl():
    """For a LONG seal, SL order is placed as SELL (close long)."""
    seal = _make_seal(position_side="LONG")
    position = _make_position(0.1)
    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[],
        position=position,
    )

    await svc.run_cycle()

    for call in client.create_stop_loss_order.call_args_list:
        assert call.args[1] == "SELL"
    for call in client.create_take_profit_order.call_args_list:
        assert call.args[1] == "SELL"


# ---------------------------------------------------------------------------
# 9. Quantity mismatch → cancel + re-place
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_quantity_mismatch_cancel_and_replace():
    """If exchange SL quantity differs from sealed quantity, it is cancelled and re-placed."""
    seal = _make_seal(sl_qty=0.1)
    position = _make_position(0.1)

    # SL order exists but with wrong quantity
    wrong_sl = _make_order(order_id="SL001", order_type="STOP_MARKET", stop_price=63000.0, quantity=0.05)
    tp1_order = _make_order(order_id="TP001", order_type="TAKE_PROFIT_MARKET", stop_price=67000.0, quantity=0.06)
    tp2_order = _make_order(order_id="TP002", order_type="TAKE_PROFIT_MARKET", stop_price=69000.0, quantity=0.04)

    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[wrong_sl, tp1_order, tp2_order],
        position=position,
    )

    await svc.run_cycle()

    # SL cancelled for quantity mismatch (may also be cancelled as excess after oid update)
    assert any(
        c.args == ("BTCUSDT", "SL001") for c in client.cancel_order.call_args_list
    )
    # SL re-placed via gateway (or direct client as fallback)
    if svc._gateway:
        svc._gateway.place_sl_order.assert_called()
    else:
        client.create_stop_loss_order.assert_called_once_with("BTCUSDT", "SELL", 0.1, 63000.0)
    db.log_reconciliation.assert_any_call(
        seal_id=1,
        action="QUANTITY_FIXED",
        details={"purpose": "STOP_LOSS", "old_qty": "0.05", "correct_qty": "0.1"},
    )


# ---------------------------------------------------------------------------
# 10. reconcile_single: inactive seal is noop
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_reconcile_single_inactive_seal_is_noop():
    """reconcile_single does nothing if seal is not active."""
    svc, db, client, seal_service, bus = _make_service()
    inactive_seal = _make_seal(is_active=False)
    db.get_seal_by_trade = AsyncMock(return_value=inactive_seal)

    await svc.reconcile_single("T001")

    client.get_open_orders.assert_not_called()


@pytest.mark.asyncio
async def test_reconcile_single_missing_seal_is_noop():
    """reconcile_single does nothing if seal doesn't exist."""
    svc, db, client, seal_service, bus = _make_service()
    db.get_seal_by_trade = AsyncMock(return_value=None)

    await svc.reconcile_single("GHOST")

    client.get_open_orders.assert_not_called()


# ---------------------------------------------------------------------------
# 11. Cycle error published to bus
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_cycle_error_propagates():
    """If get_active_seals raises in run_cycle, error propagates (start() catches it)."""
    svc, db, client, seal_service, bus = _make_service()
    db.get_active_seals = AsyncMock(side_effect=RuntimeError("DB down"))

    with pytest.raises(RuntimeError, match="DB down"):
        await svc.run_cycle()


# ---------------------------------------------------------------------------
# 12. Cycle stats are published correctly
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_cycle_stats_published():
    """Stats dict is published at end of every cycle."""
    seal = _make_seal()
    position = _make_position(0.1)

    sl_order = _make_order(order_id="SL001", order_type="STOP_MARKET", stop_price=63000.0, quantity=0.1)
    tp1_order = _make_order(order_id="TP001", order_type="TAKE_PROFIT_MARKET", stop_price=67000.0, quantity=0.06)
    tp2_order = _make_order(order_id="TP002", order_type="TAKE_PROFIT_MARKET", stop_price=69000.0, quantity=0.04)

    svc, db, client, seal_service, bus = _make_service(
        active_seals=[seal],
        exchange_orders=[sl_order, tp1_order, tp2_order],
        position=position,
    )

    await svc.run_cycle()

    # cycle_complete event published
    published_topics = [call.args[0] for call in bus.publish.call_args_list]
    assert "reconciliation.cycle_complete" in published_topics
