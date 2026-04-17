"""Tests for OrderSeal model, OrderSealGuard, and OrderSealService."""

import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock

from src.models.signal import OrderSeal, ReconciliationLogEntry
from src.services.order_seal import OrderSealGuard, OrderSealService


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_seal(**kwargs) -> OrderSeal:
    defaults = dict(
        trade_id="T001",
        symbol="BTCUSDT",
        position_side="BOTH",
        entry_price=50000.0,
        stop_loss=49000.0,
        take_profit_1=51000.0,
        take_profit_2=52000.0,
        sl_order_id="SL001",
        tp1_order_id="TP1-001",
        tp2_order_id="TP2-001",
        sl_quantity=0.01,
        tp1_quantity=0.005,
        tp2_quantity=0.005,
        is_active=True,
    )
    defaults.update(kwargs)
    return OrderSeal(**defaults)


def _make_mock_db() -> MagicMock:
    db = MagicMock()
    db.get_active_seal_by_symbol_side = AsyncMock(return_value=None)
    db.get_seal_by_trade = AsyncMock(return_value=None)
    db.insert_seal = AsyncMock(return_value=None)
    db.update_seal = AsyncMock(return_value=None)
    db.deactivate_seal = AsyncMock(return_value=None)
    return db


def _make_mock_bus() -> MagicMock:
    bus = MagicMock()
    bus.publish = AsyncMock(return_value=None)
    return bus


# ---------------------------------------------------------------------------
# OrderSeal model tests
# ---------------------------------------------------------------------------

class TestOrderSealModel:
    def test_defaults(self):
        seal = OrderSeal(
            trade_id="T001",
            symbol="BTCUSDT",
            entry_price=50000.0,
            stop_loss=49000.0,
            take_profit_1=51000.0,
            take_profit_2=52000.0,
        )
        assert seal.position_side == "BOTH"
        assert seal.sealed_by == "consensus"
        assert seal.sl_quantity == 0.0
        assert seal.tp1_quantity == 0.0
        assert seal.tp2_quantity == 0.0
        assert seal.tp1_filled is False
        assert seal.tp2_filled is False
        assert seal.is_active is True
        assert seal.id is None
        assert seal.sealed_at is None

    def test_full_construction(self):
        now = datetime.now(timezone.utc)
        seal = _make_seal(id=42, sealed_at=now)
        assert seal.id == 42
        assert seal.trade_id == "T001"
        assert seal.symbol == "BTCUSDT"
        assert seal.entry_price == 50000.0
        assert seal.stop_loss == 49000.0
        assert seal.take_profit_1 == 51000.0
        assert seal.take_profit_2 == 52000.0
        assert seal.sl_order_id == "SL001"
        assert seal.tp1_order_id == "TP1-001"
        assert seal.tp2_order_id == "TP2-001"
        assert seal.sl_quantity == 0.01
        assert seal.tp1_quantity == 0.005
        assert seal.tp2_quantity == 0.005
        assert seal.sealed_at == now

    def test_mutable_fields_can_be_updated(self):
        seal = _make_seal()
        seal.tp1_filled = True
        seal.tp1_order_id = "FILLED"
        seal.sl_quantity = 0.005
        assert seal.tp1_filled is True
        assert seal.tp1_order_id == "FILLED"
        assert seal.sl_quantity == 0.005

    def test_deactivation_flag(self):
        seal = _make_seal()
        assert seal.is_active is True
        seal.is_active = False
        assert seal.is_active is False

    def test_position_side_variants(self):
        for side in ("LONG", "SHORT", "BOTH"):
            seal = _make_seal(position_side=side)
            assert seal.position_side == side


class TestReconciliationLogEntryModel:
    def test_defaults(self):
        entry = ReconciliationLogEntry(seal_id=1, action="checked")
        assert entry.id is None
        assert entry.details == {}
        assert entry.created_at is None

    def test_full_construction(self):
        now = datetime.now(timezone.utc)
        entry = ReconciliationLogEntry(
            id=5,
            seal_id=10,
            action="order_replaced",
            details={"old_id": "X", "new_id": "Y"},
            created_at=now,
        )
        assert entry.id == 5
        assert entry.seal_id == 10
        assert entry.action == "order_replaced"
        assert entry.details["old_id"] == "X"
        assert entry.created_at == now


# ---------------------------------------------------------------------------
# OrderSealGuard tests
# ---------------------------------------------------------------------------

class TestOrderSealGuard:
    @pytest.mark.asyncio
    async def test_can_place_orders_no_existing_seal(self):
        db = _make_mock_db()
        db.get_active_seal_by_symbol_side.return_value = None
        guard = OrderSealGuard(db)
        result = await guard.can_place_orders("BTCUSDT", "BOTH")
        assert result is True
        db.get_active_seal_by_symbol_side.assert_awaited_once_with("BTCUSDT", "BOTH")

    @pytest.mark.asyncio
    async def test_can_place_orders_blocked_by_existing_seal(self):
        db = _make_mock_db()
        db.get_active_seal_by_symbol_side.return_value = _make_seal()
        guard = OrderSealGuard(db)
        result = await guard.can_place_orders("BTCUSDT", "BOTH")
        assert result is False

    @pytest.mark.asyncio
    async def test_can_place_orders_default_position_side(self):
        db = _make_mock_db()
        guard = OrderSealGuard(db)
        await guard.can_place_orders("ETHUSDT")
        db.get_active_seal_by_symbol_side.assert_awaited_once_with("ETHUSDT", "BOTH")

    @pytest.mark.asyncio
    async def test_can_modify_orders_no_seal(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = None
        guard = OrderSealGuard(db)
        result = await guard.can_modify_orders("T001")
        assert result is True

    @pytest.mark.asyncio
    async def test_can_modify_orders_active_seal_blocks(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True)
        guard = OrderSealGuard(db)
        result = await guard.can_modify_orders("T001")
        assert result is False

    @pytest.mark.asyncio
    async def test_can_modify_orders_inactive_seal_allows(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=False)
        guard = OrderSealGuard(db)
        result = await guard.can_modify_orders("T001")
        assert result is True

    @pytest.mark.asyncio
    async def test_can_place_orders_long_short_independently(self):
        db = _make_mock_db()
        # LONG is sealed, SHORT is free
        db.get_active_seal_by_symbol_side.side_effect = (
            lambda sym, side: _make_seal(position_side="LONG") if side == "LONG" else None
        )
        guard = OrderSealGuard(db)
        assert await guard.can_place_orders("BTCUSDT", "LONG") is False
        assert await guard.can_place_orders("BTCUSDT", "SHORT") is True


# ---------------------------------------------------------------------------
# OrderSealService tests
# ---------------------------------------------------------------------------

class TestOrderSealService:
    @pytest.mark.asyncio
    async def test_seal_creates_and_persists(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        service = OrderSealService(db, bus)

        result = await service.seal(
            trade_id="T001", symbol="BTCUSDT", position_side="BOTH",
            entry_price=50000.0, stop_loss=49000.0, tp1=51000.0, tp2=52000.0,
            sl_order_id="SL001", tp1_order_id="TP1-001", tp2_order_id="TP2-001",
            actual_sl_qty=0.01, actual_tp1_qty=0.005, actual_tp2_qty=0.005,
        )

        assert isinstance(result, OrderSeal)
        assert result.trade_id == "T001"
        assert result.symbol == "BTCUSDT"
        assert result.entry_price == 50000.0
        assert result.stop_loss == 49000.0
        assert result.take_profit_1 == 51000.0
        assert result.take_profit_2 == 52000.0
        assert result.sl_quantity == 0.01
        assert result.tp1_quantity == 0.005
        assert result.tp2_quantity == 0.005
        assert result.sealed_by == "consensus"
        assert result.sealed_at is not None
        db.insert_seal.assert_awaited_once_with(result)

    @pytest.mark.asyncio
    async def test_seal_publishes_event(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        service = OrderSealService(db, bus)

        await service.seal(
            trade_id="T002", symbol="ETHUSDT", position_side="LONG",
            entry_price=3000.0, stop_loss=2900.0, tp1=3100.0, tp2=3200.0,
            sl_order_id="SL002", tp1_order_id="TP1-002", tp2_order_id="TP2-002",
            actual_sl_qty=0.1, actual_tp1_qty=0.05, actual_tp2_qty=0.05,
        )

        bus.publish.assert_awaited_once()
        call_args = bus.publish.call_args
        assert call_args[0][0] == "order.sealed"
        payload = call_args[0][1]
        assert payload["trade_id"] == "T002"
        assert payload["symbol"] == "ETHUSDT"
        assert payload["sl"] == 2900.0
        assert payload["tp1"] == 3100.0
        assert payload["tp2"] == 3200.0

    @pytest.mark.asyncio
    async def test_seal_sets_utc_timestamp(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        service = OrderSealService(db, bus)
        before = datetime.now(timezone.utc)

        result = await service.seal(
            trade_id="T003", symbol="BTCUSDT", position_side="BOTH",
            entry_price=50000.0, stop_loss=49000.0, tp1=51000.0, tp2=52000.0,
            sl_order_id="SL003", tp1_order_id="TP1-003", tp2_order_id="TP2-003",
            actual_sl_qty=0.01, actual_tp1_qty=0.005, actual_tp2_qty=0.005,
        )

        after = datetime.now(timezone.utc)
        assert before <= result.sealed_at <= after

    @pytest.mark.asyncio
    async def test_mark_tp1_filled(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal = _make_seal(trade_id="T001")
        db.get_seal_by_trade.return_value = seal
        service = OrderSealService(db, bus)

        await service.mark_tp_filled("T001", tp_number=1, remaining_qty=0.005)

        assert seal.tp1_filled is True
        assert seal.tp1_order_id == "FILLED"
        assert seal.sl_quantity == 0.005
        db.update_seal.assert_awaited_once_with(seal)

    @pytest.mark.asyncio
    async def test_mark_tp2_filled(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal = _make_seal(trade_id="T001", tp1_filled=True)
        db.get_seal_by_trade.return_value = seal
        service = OrderSealService(db, bus)

        await service.mark_tp_filled("T001", tp_number=2, remaining_qty=0.0)

        assert seal.tp2_filled is True
        assert seal.tp2_order_id == "FILLED"
        assert seal.sl_quantity == 0.0
        db.update_seal.assert_awaited_once_with(seal)

    @pytest.mark.asyncio
    async def test_mark_tp_filled_no_seal_is_noop(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        db.get_seal_by_trade.return_value = None
        service = OrderSealService(db, bus)

        # Should not raise and should not call update
        await service.mark_tp_filled("T999", tp_number=1, remaining_qty=0.005)
        db.update_seal.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_mark_tp_filled_inactive_seal_is_noop(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        db.get_seal_by_trade.return_value = _make_seal(is_active=False)
        service = OrderSealService(db, bus)

        await service.mark_tp_filled("T001", tp_number=1, remaining_qty=0.005)
        db.update_seal.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_mark_tp_invalid_number_is_noop(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal = _make_seal(trade_id="T001")
        db.get_seal_by_trade.return_value = seal
        service = OrderSealService(db, bus)

        # tp_number=3 is not handled — returns early, no DB write
        await service.mark_tp_filled("T001", tp_number=3, remaining_qty=0.005)
        assert seal.tp1_filled is False
        assert seal.tp2_filled is False
        db.update_seal.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_deactivate_calls_db(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        service = OrderSealService(db, bus)

        await service.deactivate("T001")

        db.deactivate_seal.assert_awaited_once_with("T001")

    @pytest.mark.asyncio
    async def test_deactivate_multiple_trades(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        service = OrderSealService(db, bus)

        await service.deactivate("T001")
        await service.deactivate("T002")
        await service.deactivate("T003")

        assert db.deactivate_seal.await_count == 3

    @pytest.mark.asyncio
    async def test_update_sl_after_trail(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal = _make_seal(trade_id="T001", stop_loss=49000.0, sl_order_id="OLD_SL")
        db.get_seal_by_trade.return_value = seal
        service = OrderSealService(db, bus)

        await service.update_sl_after_trail(
            "T001", new_sl_order_id="NEW_SL", new_sl_price=50000.0, new_sl_qty=0.008,
        )

        assert seal.sl_order_id == "NEW_SL"
        assert seal.stop_loss == 50000.0
        assert seal.sl_quantity == 0.008
        db.update_seal.assert_awaited_once_with(seal)

    @pytest.mark.asyncio
    async def test_update_sl_after_trail_no_seal_is_noop(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        db.get_seal_by_trade.return_value = None
        service = OrderSealService(db, bus)

        await service.update_sl_after_trail("T999", "NEW", 50000.0, 0.01)
        db.update_seal.assert_not_awaited()


# ---------------------------------------------------------------------------
# OrderSealGuard — allow_trailing_sl tests
# ---------------------------------------------------------------------------

class TestOrderSealGuardTrailingSL:
    @pytest.mark.asyncio
    async def test_trailing_sl_no_seal_allows(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = None
        guard = OrderSealGuard(db)
        result = await guard.allow_trailing_sl("T001", "tp1_hit_trail_to_be")
        assert result is True

    @pytest.mark.asyncio
    async def test_trailing_sl_inactive_seal_allows(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=False)
        guard = OrderSealGuard(db)
        result = await guard.allow_trailing_sl("T001", "tp1_hit_trail_to_be")
        assert result is True

    @pytest.mark.asyncio
    async def test_tp1_hit_trail_to_be_allowed_on_sealed(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True)
        guard = OrderSealGuard(db)
        result = await guard.allow_trailing_sl("T001", "tp1_hit_trail_to_be")
        assert result is True

    @pytest.mark.asyncio
    async def test_tp2_hit_trail_to_tp1_allowed_when_tp1_filled(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True, tp1_filled=True)
        guard = OrderSealGuard(db)
        result = await guard.allow_trailing_sl("T001", "tp2_hit_trail_to_tp1")
        assert result is True

    @pytest.mark.asyncio
    async def test_tp2_hit_trail_to_tp1_blocked_when_tp1_not_filled(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True, tp1_filled=False)
        guard = OrderSealGuard(db)
        result = await guard.allow_trailing_sl("T001", "tp2_hit_trail_to_tp1")
        assert result is False

    @pytest.mark.asyncio
    async def test_arbitrary_reason_blocked_on_sealed(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True)
        guard = OrderSealGuard(db)
        result = await guard.allow_trailing_sl("T001", "hedge_adjustment")
        assert result is False

    @pytest.mark.asyncio
    async def test_empty_reason_blocked_on_sealed(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True)
        guard = OrderSealGuard(db)
        result = await guard.allow_trailing_sl("T001", "")
        assert result is False

    @pytest.mark.asyncio
    async def test_reconciler_reason_blocked_on_sealed(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True)
        guard = OrderSealGuard(db)
        result = await guard.allow_trailing_sl("T001", "reconciler_reanalysis")
        assert result is False


# ---------------------------------------------------------------------------
# Integration: Sealed order cancel blocked
# ---------------------------------------------------------------------------

class TestSealedOrderProtection:
    @pytest.mark.asyncio
    async def test_sealed_trade_cannot_be_modified(self):
        """A sealed trade MUST block can_modify_orders."""
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True)
        guard = OrderSealGuard(db)
        assert await guard.can_modify_orders("T001") is False

    @pytest.mark.asyncio
    async def test_sealed_trade_blocks_new_placement(self):
        """A sealed symbol/side MUST block can_place_orders."""
        db = _make_mock_db()
        db.get_active_seal_by_symbol_side.return_value = _make_seal()
        guard = OrderSealGuard(db)
        assert await guard.can_place_orders("BTCUSDT", "BOTH") is False

    @pytest.mark.asyncio
    async def test_only_tp_trailing_modifies_sealed_sl(self):
        """ONLY tp1_hit_trail_to_be and tp2_hit_trail_to_tp1 are allowed reasons."""
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = _make_seal(is_active=True, tp1_filled=True)
        guard = OrderSealGuard(db)

        # Allowed reasons
        assert await guard.allow_trailing_sl("T001", "tp1_hit_trail_to_be") is True
        assert await guard.allow_trailing_sl("T001", "tp2_hit_trail_to_tp1") is True

        # Blocked reasons
        for bad_reason in ["manual", "reanalysis", "hedge", "trailing_profit", ""]:
            assert await guard.allow_trailing_sl("T001", bad_reason) is False, (
                f"Reason '{bad_reason}' should be blocked but was allowed"
            )

    @pytest.mark.asyncio
    async def test_seal_service_trail_updates_all_fields(self):
        """After trailing SL, seal must have updated sl_order_id, stop_loss, sl_quantity."""
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal = _make_seal(
            trade_id="T001",
            sl_order_id="ORIGINAL_SL_123",
            stop_loss=49000.0,
            sl_quantity=0.01,
        )
        db.get_seal_by_trade.return_value = seal
        service = OrderSealService(db, bus)

        await service.update_sl_after_trail(
            "T001",
            new_sl_order_id="TRAILED_SL_456",
            new_sl_price=50000.0,
            new_sl_qty=0.006,
        )

        assert seal.sl_order_id == "TRAILED_SL_456"
        assert seal.stop_loss == 50000.0
        assert seal.sl_quantity == 0.006
        db.update_seal.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_tp1_fill_then_tp2_fill_full_lifecycle(self):
        """Full lifecycle: seal → TP1 fill → SL trail to BE → TP2 fill → SL trail to TP1."""
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal = _make_seal(
            trade_id="T001",
            entry_price=50000.0,
            stop_loss=49000.0,
            take_profit_1=51000.0,
            take_profit_2=52000.0,
        )

        # Step 1: TP1 fills
        db.get_seal_by_trade.return_value = seal
        guard = OrderSealGuard(db)
        service = OrderSealService(db, bus)

        assert await guard.allow_trailing_sl("T001", "tp1_hit_trail_to_be") is True
        await service.mark_tp_filled("T001", 1, remaining_qty=0.005)
        assert seal.tp1_filled is True
        await service.update_sl_after_trail("T001", "NEW_SL_1", 50050.0, 0.005)
        assert seal.stop_loss == 50050.0

        # Step 2: TP2 fills — tp1_filled must be True for tp2 trail
        assert await guard.allow_trailing_sl("T001", "tp2_hit_trail_to_tp1") is True
        await service.mark_tp_filled("T001", 2, remaining_qty=0.0)
        assert seal.tp2_filled is True
        await service.update_sl_after_trail("T001", "NEW_SL_2", 51000.0, 0.0)
        assert seal.stop_loss == 51000.0
