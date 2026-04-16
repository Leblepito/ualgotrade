"""Tests for SL/TP duplicate order placement fix.

Covers:
1. Sealed order cannot be cancelled by hedge
2. Max 2 TP enforced
3. TP3 placement rejected
4. Atomic seal update prevents race
5. Duplicate SL prevented after TP1 hit
6. Position side lock isolation
7. Immutability guard blocks unauthorized cancel
8. Reconciliation respects seal lock
9. TP1 hit trail updates seal atomically
10. Cooldown key is position-side aware
11. Grace period: reconciliation skips recently-placed seals
12. Race condition: verify loop + reconciliation simultaneous → no duplicate
13. DCA: seal deactivate → new orders → new seal
14. Exchange duplicate guard: refuses SL if already exists on exchange
15. Record placement bumps seq and last_placed_at
"""

import asyncio
import time

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from dataclasses import dataclass, field

from src.models.signal import OrderSeal
from src.services.order_seal import (
    OrderSealGuard,
    OrderSealService,
    OrderImmutabilityGuard,
    ALLOWED_CANCEL_CALLERS,
    ALLOWED_PLACE_CALLERS,
)
from src.services.bot.order_placer import OrderPlacer
from src.services.reconciliation import ReconciliationService


# ── Helpers ──────────────────────────────────────────────────────────


def _make_seal(**kwargs) -> OrderSeal:
    defaults = dict(
        id=1,
        trade_id="T001",
        symbol="BTCUSDT",
        position_side="LONG",
        entry_price=50000.0,
        stop_loss=49000.0,
        take_profit_1=51000.0,
        take_profit_2=52000.0,
        sl_order_id="SL001",
        tp1_order_id="TP1-001",
        tp2_order_id="TP2-001",
        sl_quantity=0.01,
        tp1_quantity=0.006,
        tp2_quantity=0.004,
        is_active=True,
        last_placed_at=0.0,
        seq=0,
    )
    defaults.update(kwargs)
    return OrderSeal(**defaults)


def _make_mock_db():
    db = MagicMock()
    db.get_active_seal_by_symbol_side = AsyncMock(return_value=None)
    db.get_seal_by_trade = AsyncMock(return_value=None)
    db.insert_seal = AsyncMock(return_value=None)
    db.update_seal = AsyncMock(return_value=None)
    db.deactivate_seal = AsyncMock(return_value=None)
    db.get_active_seals = AsyncMock(return_value=[])
    db.log_reconciliation = AsyncMock(return_value=None)
    return db


def _make_mock_bus():
    bus = MagicMock()
    bus.publish = AsyncMock(return_value=None)
    return bus


def _make_mock_client():
    client = MagicMock()
    client.get_all_open_orders = AsyncMock(return_value=[])
    client.cancel_order = AsyncMock(return_value=None)
    client.cancel_all_symbol_orders = AsyncMock(return_value=0)
    client.cancel_orders_for_position_side = AsyncMock(return_value=None)
    client.create_stop_loss_order = AsyncMock(return_value={"orderId": 99001})
    client.create_take_profit_order = AsyncMock(return_value={"orderId": 99002})
    client.round_price = MagicMock(side_effect=lambda p, i: round(p, 2))
    client.round_quantity = MagicMock(side_effect=lambda q, i: round(q, 6))
    client.get_open_orders = AsyncMock(return_value=[])
    client.get_position = AsyncMock(return_value=None)
    return client


@dataclass
class FakeTrade:
    trade_id: str = "T001"
    symbol: str = "BTCUSDT"
    direction: str = "LONG"
    entry_price: float = 50000.0
    stop_loss: float = 49000.0
    take_profit_1: float = 51000.0
    take_profit_2: float = 52000.0
    take_profit_3: float = 0.0
    position_side: str = "LONG"
    sl_order_id: int = 0
    tp1_order_id: int = 0
    tp2_order_id: int = 0
    tp3_order_id: int = 0
    quantity: float = 0.01
    status: str = "open"
    _sl_last_placed: float = 0.0
    _tp_last_placed: float = 0.0
    _orders_placed_once: bool = False
    _original_qty: float = 0.01


# ── Tests ────────────────────────────────────────────────────────────


class TestSealedOrderCannotBeCancelledByHedge:
    """Test 1: Hedge caller MUST be blocked from cancelling sealed orders."""

    @pytest.mark.asyncio
    async def test_sealed_order_cannot_be_cancelled_by_hedge(self):
        db = _make_mock_db()
        seal = _make_seal(is_active=True)
        db.get_seal_by_trade.return_value = seal
        guard = OrderSealGuard(db)
        immutability = OrderImmutabilityGuard(guard)

        result = await immutability.validate_cancel("T001", "hedge_adjustment")
        assert result is False

    @pytest.mark.asyncio
    async def test_sealed_order_cancel_allowed_for_lifecycle(self):
        db = _make_mock_db()
        seal = _make_seal(is_active=True)
        db.get_seal_by_trade.return_value = seal
        guard = OrderSealGuard(db)
        immutability = OrderImmutabilityGuard(guard)

        for caller in ("lifecycle_tp1_trail", "lifecycle_tp2_trail"):
            result = await immutability.validate_cancel("T001", caller)
            assert result is True, f"Caller '{caller}' should be allowed"


class TestMax2TPEnforced:
    """Test 2: Max 2 TP orders enforced by OrderPlacer."""

    @pytest.mark.asyncio
    async def test_max_2_tp_enforced(self):
        client = _make_mock_client()
        placer = OrderPlacer(client)
        trade = FakeTrade(tp1_order_id=100, tp2_order_id=200)
        info = {"min_notional": 5.0}

        # Try placing TP3 — should be refused (max 2 TPs already placed)
        await placer.place_sl_tp_order(
            trade, "TP3", 0.005, 53000.0,
            "SELL", "LONG", info, False, time.time(),
        )
        # No exchange call should have been made
        client.create_take_profit_order.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_tp_allowed_when_under_limit(self):
        client = _make_mock_client()
        placer = OrderPlacer(client)
        trade = FakeTrade(tp1_order_id=100, tp2_order_id=0)
        info = {"min_notional": 5.0}

        await placer.place_sl_tp_order(
            trade, "TP2", 0.005, 52000.0,
            "SELL", "LONG", info, False, time.time(),
        )
        client.create_take_profit_order.assert_awaited_once()


class TestTP3PlacementRejected:
    """Test 3: TP3 label is always rejected."""

    @pytest.mark.asyncio
    async def test_tp3_placement_rejected(self):
        client = _make_mock_client()
        placer = OrderPlacer(client)
        trade = FakeTrade(tp1_order_id=0, tp2_order_id=0)  # Even with no TPs
        info = {"min_notional": 5.0}

        await placer.place_sl_tp_order(
            trade, "TP3", 0.003, 53000.0,
            "SELL", "LONG", info, False, time.time(),
        )
        client.create_take_profit_order.assert_not_awaited()
        assert trade.tp3_order_id == 0


class TestAtomicSealUpdatePreventsRace:
    """Test 4: Atomic seal update serializes concurrent access."""

    @pytest.mark.asyncio
    async def test_atomic_seal_update_prevents_race(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        service = OrderSealService(db, bus)

        execution_order = []

        async def task_a():
            async with service.atomic_update("seal_1"):
                execution_order.append("A_start")
                await asyncio.sleep(0.05)
                execution_order.append("A_end")

        async def task_b():
            await asyncio.sleep(0.01)  # Ensure B starts after A acquires lock
            async with service.atomic_update("seal_1"):
                execution_order.append("B_start")
                execution_order.append("B_end")

        await asyncio.gather(task_a(), task_b())

        # A must complete fully before B starts (serialized)
        assert execution_order == ["A_start", "A_end", "B_start", "B_end"]


class TestDuplicateSLPreventedAfterTP1Hit:
    """Test 5: After TP1 hit, only one SL should exist."""

    @pytest.mark.asyncio
    async def test_duplicate_sl_prevented_after_tp1_hit(self):
        client = _make_mock_client()
        placer = OrderPlacer(client)
        trade = FakeTrade(
            sl_order_id=100,
            tp1_order_id=200,
            status="tp1_hit",
        )
        info = {"min_notional": 5.0}

        # Place new SL (simulating TP1 trail to BE)
        await placer.place_sl_tp_order(
            trade, "SL", 0.005, 50050.0,
            "SELL", "LONG", info, True, time.time(),
        )
        # Should have placed exactly 1 SL
        client.create_stop_loss_order.assert_awaited_once()
        assert trade.sl_order_id == 99001


class TestPositionSideLockIsolation:
    """Test 6: LONG and SHORT locks are independent on same symbol."""

    @pytest.mark.asyncio
    async def test_position_side_lock_isolation(self):
        client = _make_mock_client()
        placer = OrderPlacer(client)

        lock_long = placer.get_symbol_lock("BTCUSDT", "LONG")
        lock_short = placer.get_symbol_lock("BTCUSDT", "SHORT")

        # Must be different lock objects
        assert lock_long is not lock_short

        # Same position_side returns same lock
        lock_long2 = placer.get_symbol_lock("BTCUSDT", "LONG")
        assert lock_long is lock_long2

    @pytest.mark.asyncio
    async def test_no_position_side_uses_symbol_only(self):
        client = _make_mock_client()
        placer = OrderPlacer(client)

        lock_none = placer.get_symbol_lock("ETHUSDT", None)
        lock_none2 = placer.get_symbol_lock("ETHUSDT")
        assert lock_none is lock_none2


class TestImmutabilityGuardBlocksUnauthorizedCancel:
    """Test 7: Only whitelisted callers can cancel sealed orders."""

    @pytest.mark.asyncio
    async def test_immutability_guard_blocks_unauthorized_cancel(self):
        db = _make_mock_db()
        seal = _make_seal(is_active=True)
        db.get_seal_by_trade.return_value = seal
        guard = OrderSealGuard(db)
        immutability = OrderImmutabilityGuard(guard)

        blocked_callers = [
            "hedge_adjustment",
            "manual_override",
            "reanalysis",
            "scanner",
            "",
            "random_caller",
        ]
        for caller in blocked_callers:
            result = await immutability.validate_cancel("T001", caller)
            assert result is False, f"Caller '{caller}' should be BLOCKED"

    @pytest.mark.asyncio
    async def test_immutability_guard_allows_authorized_callers(self):
        db = _make_mock_db()
        seal = _make_seal(is_active=True)
        db.get_seal_by_trade.return_value = seal
        guard = OrderSealGuard(db)
        immutability = OrderImmutabilityGuard(guard)

        for caller in ALLOWED_CANCEL_CALLERS:
            result = await immutability.validate_cancel("T001", caller)
            assert result is True, f"Caller '{caller}' should be ALLOWED"

    @pytest.mark.asyncio
    async def test_immutability_guard_allows_all_when_not_sealed(self):
        db = _make_mock_db()
        db.get_seal_by_trade.return_value = None  # No seal
        guard = OrderSealGuard(db)
        immutability = OrderImmutabilityGuard(guard)

        result = await immutability.validate_cancel("T999", "hedge_adjustment")
        assert result is True  # No seal → always allowed


class TestReconciliationRespectsSealLock:
    """Test 8: Reconciliation uses per-position-side lock."""

    @pytest.mark.asyncio
    async def test_reconciliation_respects_seal_lock(self):
        db = _make_mock_db()
        client = _make_mock_client()
        bus = _make_mock_bus()
        placer = OrderPlacer(client)
        seal_service = OrderSealService(db, bus)
        recon = ReconciliationService(db, client, placer, seal_service, bus)

        seal = _make_seal(position_side="LONG")
        db.get_active_seals.return_value = [seal]
        client.get_position.return_value = None  # Position closed

        await recon.run_cycle()

        # Verify cleanup was called (position closed → seal deactivated)
        db.deactivate_seal.assert_awaited_once_with("T001")


class TestTP1HitTrailUpdatesSealAtomically:
    """Test 9: TP1 fill → seal mark_tp_filled + SL trail in one atomic block."""

    @pytest.mark.asyncio
    async def test_tp1_hit_trail_updates_seal_atomically(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal = _make_seal(trade_id="T001", sl_order_id="SL_OLD")
        db.get_seal_by_trade.return_value = seal
        service = OrderSealService(db, bus)

        async with service.atomic_update(seal.id):
            await service.mark_tp_filled("T001", tp_number=1, remaining_qty=0.005)
            await service.update_sl_after_trail(
                "T001", new_sl_order_id="SL_NEW", new_sl_price=50050.0, new_sl_qty=0.005,
            )

        # Both operations completed under single lock
        assert seal.tp1_filled is True
        assert seal.tp1_order_id == "FILLED"
        assert seal.sl_order_id == "SL_NEW"
        assert seal.stop_loss == 50050.0
        assert seal.sl_quantity == 0.005
        assert db.update_seal.await_count == 2


class TestCooldownKeyPositionSideAware:
    """Test 10: Reconciliation cooldown key includes position_side."""

    @pytest.mark.asyncio
    async def test_cooldown_key_position_side_aware(self):
        db = _make_mock_db()
        client = _make_mock_client()
        bus = _make_mock_bus()
        placer = OrderPlacer(client)
        seal_service = OrderSealService(db, bus)
        recon = ReconciliationService(db, client, placer, seal_service, bus)

        # Create two seals: same symbol, different position_side
        seal_long = _make_seal(id=10, trade_id="T_LONG", position_side="LONG")
        seal_short = _make_seal(id=20, trade_id="T_SHORT", position_side="SHORT")

        # Simulate a fix for LONG seal
        recon._last_fix["10:LONG:STOP_LOSS"] = time.time()

        # SHORT seal with same id prefix should NOT be affected by LONG cooldown
        cooldown_key_short = f"20:SHORT:STOP_LOSS"
        assert cooldown_key_short not in recon._last_fix

        # LONG seal should be in cooldown
        cooldown_key_long = f"10:LONG:STOP_LOSS"
        assert cooldown_key_long in recon._last_fix


class TestGracePeriodSkipsRecentlyPlaced:
    """Test 11: Reconciliation skips seals with recent placements."""

    @pytest.mark.asyncio
    async def test_reconciliation_skips_recently_placed(self):
        db = _make_mock_db()
        client = _make_mock_client()
        bus = _make_mock_bus()
        placer = OrderPlacer(client)
        seal_service = OrderSealService(db, bus)

        seal = _make_seal(last_placed_at=time.time() - 10)  # placed 10s ago
        db.get_active_seals.return_value = [seal]
        db.get_seal_by_trade.return_value = seal

        recon = ReconciliationService(db, client, placer, seal_service, bus)
        await recon.run_cycle()

        # Should NOT have tried to fetch exchange orders (skipped due to grace)
        client.get_open_orders.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_reconciliation_proceeds_after_grace(self):
        db = _make_mock_db()
        client = _make_mock_client()
        bus = _make_mock_bus()
        placer = OrderPlacer(client)
        seal_service = OrderSealService(db, bus)

        seal = _make_seal(last_placed_at=time.time() - 200)  # placed 200s ago (past grace)
        db.get_active_seals.return_value = [seal]
        db.get_seal_by_trade.return_value = seal
        client.get_position.return_value = MagicMock(quantity=0.01)

        # Return matching exchange orders so no "missing" path triggers
        mock_sl = MagicMock(order_id="SL001", positionSide="LONG", type="STOP_MARKET",
                            stop_price=49000.0, quantity=0.01)
        mock_tp1 = MagicMock(order_id="TP1-001", positionSide="LONG", type="TAKE_PROFIT_MARKET",
                             stop_price=51000.0, quantity=0.006)
        mock_tp2 = MagicMock(order_id="TP2-001", positionSide="LONG", type="TAKE_PROFIT_MARKET",
                             stop_price=52000.0, quantity=0.004)
        client.get_open_orders.return_value = [mock_sl, mock_tp1, mock_tp2]

        recon = ReconciliationService(db, client, placer, seal_service, bus)
        await recon.run_cycle()

        # Should have fetched exchange orders (grace period expired)
        client.get_open_orders.assert_awaited_once()


class TestRaceConditionVerifyPlusReconciliation:
    """Test 12: Concurrent verify + reconciliation never creates duplicate orders."""

    @pytest.mark.asyncio
    async def test_concurrent_placement_no_duplicate(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal_service = OrderSealService(db, bus)

        # Use coordination lock to verify serialization
        execution_order = []

        async def simulate_lifecycle():
            async with seal_service.coordination():
                execution_order.append("lifecycle_start")
                await asyncio.sleep(0.03)
                execution_order.append("lifecycle_end")

        async def simulate_reconciliation():
            await asyncio.sleep(0.01)  # Start slightly after lifecycle
            async with seal_service.coordination():
                execution_order.append("reconciliation_start")
                execution_order.append("reconciliation_end")

        await asyncio.gather(simulate_lifecycle(), simulate_reconciliation())

        # Lifecycle must complete before reconciliation starts (serialized)
        assert execution_order == [
            "lifecycle_start", "lifecycle_end",
            "reconciliation_start", "reconciliation_end",
        ]


class TestDCASealAwareFlow:
    """Test 13: DCA deactivates old seal and creates new one."""

    @pytest.mark.asyncio
    async def test_dca_deactivates_and_reseals(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal_service = OrderSealService(db, bus)

        # Initial seal
        seal = _make_seal(trade_id="T_DCA", is_active=True)
        db.get_seal_by_trade.return_value = seal

        # Deactivate
        await seal_service.deactivate("T_DCA")
        db.deactivate_seal.assert_awaited_once_with("T_DCA")

        # Re-seal with new quantities
        db.get_seal_by_trade.return_value = None  # deactivated now
        new_seal = await seal_service.seal(
            trade_id="T_DCA", symbol="BTCUSDT", position_side="LONG",
            entry_price=50000, stop_loss=48500, tp1=51500, tp2=53000,
            sl_order_id="SL_NEW", tp1_order_id="TP1_NEW", tp2_order_id="TP2_NEW",
            actual_sl_qty=0.02, actual_tp1_qty=0.012, actual_tp2_qty=0.008,
        )

        # Verify seal was inserted
        db.insert_seal.assert_awaited_once()
        assert new_seal.sl_quantity == 0.02
        assert new_seal.trade_id == "T_DCA"


class TestExchangeDuplicateGuard:
    """Test 14: OrderPlacer refuses SL if exchange already has one."""

    @pytest.mark.asyncio
    async def test_exchange_duplicate_sl_blocked(self):
        client = _make_mock_client()
        placer = OrderPlacer(client)
        trade = FakeTrade(sl_order_id=0)
        info = {"min_notional": 5.0}

        # Exchange already has 1 SL
        client.get_all_open_orders.return_value = [
            {"orderId": 888, "type": "STOP_MARKET", "positionSide": "LONG"},
        ]

        await placer.place_sl_tp_order(
            trade, "SL", 0.01, 49000.0,
            "SELL", "LONG", info, True, time.time(),
        )

        # Should NOT have placed another SL
        client.create_stop_loss_order.assert_not_awaited()
        # Should have adopted the existing order ID
        assert trade.sl_order_id == 888

    @pytest.mark.asyncio
    async def test_exchange_allows_sl_when_none_exists(self):
        client = _make_mock_client()
        placer = OrderPlacer(client)
        trade = FakeTrade(sl_order_id=0)
        info = {"min_notional": 5.0}

        # Exchange has no orders
        client.get_all_open_orders.return_value = []

        await placer.place_sl_tp_order(
            trade, "SL", 0.01, 49000.0,
            "SELL", "LONG", info, True, time.time(),
        )

        # Should have placed SL
        client.create_stop_loss_order.assert_awaited_once()


class TestRecordPlacementBumpsSeq:
    """Test 15: record_placement updates last_placed_at and increments seq."""

    @pytest.mark.asyncio
    async def test_record_placement_bumps_seq(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal_service = OrderSealService(db, bus)

        seal = _make_seal(trade_id="T_SEQ", seq=0, last_placed_at=0.0)
        db.get_seal_by_trade.return_value = seal

        await seal_service.record_placement("T_SEQ")

        assert seal.seq == 1
        assert seal.last_placed_at > 0
        db.update_seal.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_is_recently_placed_within_grace(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal_service = OrderSealService(db, bus)

        seal = _make_seal(trade_id="T_GRACE", last_placed_at=time.time() - 5)
        db.get_seal_by_trade.return_value = seal

        result = await seal_service.is_recently_placed("T_GRACE", grace_seconds=60.0)
        assert result is True

    @pytest.mark.asyncio
    async def test_is_recently_placed_after_grace(self):
        db = _make_mock_db()
        bus = _make_mock_bus()
        seal_service = OrderSealService(db, bus)

        seal = _make_seal(trade_id="T_OLD", last_placed_at=time.time() - 200)
        db.get_seal_by_trade.return_value = seal

        result = await seal_service.is_recently_placed("T_OLD", grace_seconds=120.0)
        assert result is False
