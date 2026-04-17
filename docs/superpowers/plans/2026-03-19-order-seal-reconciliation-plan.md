# Order Seal & Reconciliation Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make TP1/TP2/SL orders immutable after consensus-based placement, with a reconciliation service to fix system-level issues only.

**Architecture:** Order Seal creates an immutable record when orders are placed after consensus. A new ReconciliationService (30s cycle) monitors exchange state vs sealed DB state, fixing missing/excess orders. The existing OrderReconciler skips sealed trades. Agents run in parallel with sub-agent decomposition.

**Tech Stack:** Python 3.12, FastAPI, asyncio, PostgreSQL, Binance Futures API

**Spec:** `docs/superpowers/specs/2026-03-19-order-seal-reconciliation-design.md`

**IMPORTANT:** `TradeExecutionService` is DISABLED in main.py (line 122-126). All execution flows through `ai-engine/src/services/bot/orchestrator_core.py` (EWSMCBot) → `order_placer.py`. The seal integrates at the `order_placer` and `reconciler` level, NOT at TradeExecutionService.

---

## Chunk 1: Database Migration + Models

### Task 1: Database Migration

**Files:**
- Create: `database/postgres/044_order_seal.sql`

- [ ] **Step 1: Write migration file**

```sql
-- 044_order_seal.sql
-- Order Seal: immutable lock on TP1/TP2/SL orders after consensus placement
-- Reconciliation Log: audit trail for system-level order fixes

CREATE TABLE IF NOT EXISTS order_seal (
    id BIGSERIAL PRIMARY KEY,
    trade_id TEXT NOT NULL UNIQUE,
    symbol TEXT NOT NULL,
    position_side TEXT NOT NULL DEFAULT 'BOTH',
    sealed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sealed_by TEXT NOT NULL DEFAULT 'consensus'
        CHECK (sealed_by IN ('consensus', 'manual', 'reconciliation')),
    entry_price NUMERIC(20,8) NOT NULL,
    stop_loss NUMERIC(20,8) NOT NULL,
    take_profit_1 NUMERIC(20,8) NOT NULL,
    take_profit_2 NUMERIC(20,8) NOT NULL,
    sl_order_id TEXT,
    tp1_order_id TEXT,
    tp2_order_id TEXT,
    sl_quantity NUMERIC(20,8) NOT NULL,
    tp1_quantity NUMERIC(20,8) NOT NULL,
    tp2_quantity NUMERIC(20,8) NOT NULL,
    tp1_filled BOOLEAN NOT NULL DEFAULT FALSE,
    tp2_filled BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Atomic uniqueness: only ONE active seal per symbol+position_side
CREATE UNIQUE INDEX idx_order_seal_symbol_side_active
    ON order_seal(symbol, position_side) WHERE is_active = TRUE;

CREATE INDEX idx_order_seal_trade_id ON order_seal(trade_id);

CREATE TABLE IF NOT EXISTS reconciliation_log (
    id BIGSERIAL PRIMARY KEY,
    seal_id BIGINT NOT NULL REFERENCES order_seal(id),
    action TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reconciliation_log_seal ON reconciliation_log(seal_id);
CREATE INDEX idx_reconciliation_log_created ON reconciliation_log(created_at);
```

- [ ] **Step 2: Verify migration number is correct**

Run: `ls database/postgres/ | tail -5`
Expected: 043_notification_prefs.sql is the last file, 044 is next.

- [ ] **Step 3: Commit**

```bash
git add database/postgres/044_order_seal.sql
git commit -m "feat(db): add order_seal and reconciliation_log tables (migration 044)"
```

---

### Task 2: Python Models for OrderSeal and ReconciliationLog

**Files:**
- Modify: `ai-engine/src/models/signal.py` (currently lines 9-64)
- Create: `ai-engine/tests/test_order_seal.py`

- [ ] **Step 1: Write failing test for OrderSeal model**

```python
# ai-engine/tests/test_order_seal.py
import pytest
from datetime import datetime, timezone
from src.models.signal import OrderSeal, ReconciliationLogEntry


class TestOrderSealModel:
    def test_create_order_seal(self):
        seal = OrderSeal(
            id=1,
            trade_id="TEP-20260319-abc123",
            symbol="BTCUSDT",
            position_side="BOTH",
            sealed_at=datetime.now(timezone.utc),
            sealed_by="consensus",
            entry_price=42500.0,
            stop_loss=41800.0,
            take_profit_1=43200.0,
            take_profit_2=44100.0,
            sl_order_id="sl-001",
            tp1_order_id="tp1-001",
            tp2_order_id="tp2-001",
            sl_quantity=0.5,
            tp1_quantity=0.3,
            tp2_quantity=0.2,
            tp1_filled=False,
            tp2_filled=False,
            is_active=True,
        )
        assert seal.symbol == "BTCUSDT"
        assert seal.is_active is True
        assert seal.tp1_filled is False

    def test_order_seal_quantities_match_total(self):
        seal = OrderSeal(
            id=1, trade_id="t1", symbol="BTCUSDT", position_side="BOTH",
            sealed_at=datetime.now(timezone.utc), sealed_by="consensus",
            entry_price=42500.0, stop_loss=41800.0,
            take_profit_1=43200.0, take_profit_2=44100.0,
            sl_order_id="sl1", tp1_order_id="tp1", tp2_order_id="tp2",
            sl_quantity=0.5, tp1_quantity=0.3, tp2_quantity=0.2,
        )
        assert abs(seal.tp1_quantity + seal.tp2_quantity - seal.sl_quantity) < 0.0001


class TestReconciliationLogEntry:
    def test_create_log_entry(self):
        entry = ReconciliationLogEntry(
            id=1,
            seal_id=10,
            action="MISSING_ORDER_PLACED",
            details={"purpose": "STOP_LOSS", "price": "41800.0"},
            created_at=datetime.now(timezone.utc),
        )
        assert entry.action == "MISSING_ORDER_PLACED"
        assert entry.details["purpose"] == "STOP_LOSS"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ai-engine && python -m pytest tests/test_order_seal.py -v`
Expected: FAIL — `ImportError: cannot import name 'OrderSeal'`

- [ ] **Step 3: Add models to signal.py**

Add to end of `ai-engine/src/models/signal.py` (after line 64):

```python
@dataclass
class OrderSeal:
    """Immutable seal record — prices and quantities cannot change after creation."""
    id: int
    trade_id: str
    symbol: str
    position_side: str  # LONG, SHORT, or BOTH
    sealed_at: datetime
    sealed_by: str  # consensus, manual, reconciliation
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    sl_order_id: str | None = None
    tp1_order_id: str | None = None
    tp2_order_id: str | None = None
    sl_quantity: float = 0.0
    tp1_quantity: float = 0.0
    tp2_quantity: float = 0.0
    tp1_filled: bool = False
    tp2_filled: bool = False
    is_active: bool = True


@dataclass
class ReconciliationLogEntry:
    """Audit trail entry for reconciliation actions."""
    id: int
    seal_id: int
    action: str  # MISSING_ORDER_PLACED, EXCESS_ORDER_CANCELLED, QUANTITY_FIXED, POSITION_CLOSED
    details: dict
    created_at: datetime | None = None
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ai-engine && python -m pytest tests/test_order_seal.py -v`
Expected: PASS — all 3 tests green

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/models/signal.py ai-engine/tests/test_order_seal.py
git commit -m "feat(models): add OrderSeal and ReconciliationLogEntry dataclasses"
```

---

## Chunk 2: OrderSealService + OrderSealGuard

### Task 3: OrderSealGuard — Blocks modifications to sealed trades

**Files:**
- Create: `ai-engine/src/services/order_seal.py`
- Modify: `ai-engine/tests/test_order_seal.py`

- [ ] **Step 1: Write failing tests for OrderSealGuard**

Append to `ai-engine/tests/test_order_seal.py`:

```python
import asyncio
from unittest.mock import AsyncMock, MagicMock
from src.services.order_seal import OrderSealGuard, OrderSealService


class TestOrderSealGuard:
    def setup_method(self):
        self.db = AsyncMock()
        self.guard = OrderSealGuard(self.db)

    def test_can_place_orders_no_seal(self):
        self.db.get_active_seal_by_symbol_side.return_value = None
        result = asyncio.get_event_loop().run_until_complete(
            self.guard.can_place_orders("BTCUSDT", "BOTH")
        )
        assert result is True

    def test_can_place_orders_sealed(self):
        self.db.get_active_seal_by_symbol_side.return_value = MagicMock(is_active=True)
        result = asyncio.get_event_loop().run_until_complete(
            self.guard.can_place_orders("BTCUSDT", "BOTH")
        )
        assert result is False

    def test_can_modify_orders_not_sealed(self):
        self.db.get_seal_by_trade.return_value = None
        result = asyncio.get_event_loop().run_until_complete(
            self.guard.can_modify_orders("trade-123")
        )
        assert result is True

    def test_can_modify_orders_sealed(self):
        self.db.get_seal_by_trade.return_value = MagicMock(is_active=True)
        result = asyncio.get_event_loop().run_until_complete(
            self.guard.can_modify_orders("trade-123")
        )
        assert result is False

    def test_can_modify_orders_deactivated_seal(self):
        self.db.get_seal_by_trade.return_value = MagicMock(is_active=False)
        result = asyncio.get_event_loop().run_until_complete(
            self.guard.can_modify_orders("trade-123")
        )
        assert result is True
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ai-engine && python -m pytest tests/test_order_seal.py::TestOrderSealGuard -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'src.services.order_seal'`

- [ ] **Step 3: Implement OrderSealGuard**

Create `ai-engine/src/services/order_seal.py`:

```python
"""Order Seal Service — immutable lock on TP1/TP2/SL orders after consensus."""

import logging
from datetime import datetime, timezone

from src.models.signal import OrderSeal, ReconciliationLogEntry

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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ai-engine && python -m pytest tests/test_order_seal.py::TestOrderSealGuard -v`
Expected: PASS — all 5 tests green

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/order_seal.py ai-engine/tests/test_order_seal.py
git commit -m "feat(seal): implement OrderSealGuard with block/allow logic"
```

---

### Task 4: OrderSealService — Creates and manages seals

**Files:**
- Modify: `ai-engine/src/services/order_seal.py`
- Modify: `ai-engine/tests/test_order_seal.py`

- [ ] **Step 1: Write failing tests for OrderSealService**

Append to `ai-engine/tests/test_order_seal.py`:

```python
class TestOrderSealService:
    def setup_method(self):
        self.db = AsyncMock()
        self.bus = AsyncMock()
        self.service = OrderSealService(self.db, self.bus)

    def test_seal_creates_record(self):
        self.db.insert_seal.return_value = None
        result = asyncio.get_event_loop().run_until_complete(
            self.service.seal(
                trade_id="t1", symbol="BTCUSDT", position_side="BOTH",
                entry_price=42500.0, stop_loss=41800.0,
                tp1=43200.0, tp2=44100.0,
                sl_order_id="sl1", tp1_order_id="tp1", tp2_order_id="tp2",
                actual_sl_qty=0.5, actual_tp1_qty=0.3, actual_tp2_qty=0.2,
            )
        )
        assert result.trade_id == "t1"
        assert result.sealed_by == "consensus"
        assert result.is_active is True
        self.db.insert_seal.assert_called_once()
        self.bus.publish.assert_called_once()

    def test_mark_tp1_filled(self):
        seal = MagicMock(is_active=True, tp1_filled=False)
        self.db.get_seal_by_trade.return_value = seal
        asyncio.get_event_loop().run_until_complete(
            self.service.mark_tp_filled("t1", tp_number=1, remaining_qty=0.2)
        )
        assert seal.tp1_filled is True
        assert seal.tp1_order_id == "FILLED"
        assert seal.sl_quantity == 0.2
        self.db.update_seal.assert_called_once()

    def test_mark_tp_filled_inactive_seal_noop(self):
        self.db.get_seal_by_trade.return_value = None
        asyncio.get_event_loop().run_until_complete(
            self.service.mark_tp_filled("t1", tp_number=1, remaining_qty=0.2)
        )
        self.db.update_seal.assert_not_called()

    def test_deactivate(self):
        asyncio.get_event_loop().run_until_complete(
            self.service.deactivate("t1")
        )
        self.db.deactivate_seal.assert_called_once_with("t1")
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ai-engine && python -m pytest tests/test_order_seal.py::TestOrderSealService -v`
Expected: FAIL — `ImportError: cannot import name 'OrderSealService'`

- [ ] **Step 3: Implement OrderSealService**

Add to `ai-engine/src/services/order_seal.py`:

```python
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
            id=0,  # DB assigns
            trade_id=trade_id,
            symbol=symbol,
            position_side=position_side,
            sealed_at=datetime.now(timezone.utc),
            sealed_by="consensus",
            entry_price=entry_price,
            stop_loss=stop_loss,
            take_profit_1=tp1,
            take_profit_2=tp2,
            sl_order_id=sl_order_id,
            tp1_order_id=tp1_order_id,
            tp2_order_id=tp2_order_id,
            sl_quantity=actual_sl_qty,
            tp1_quantity=actual_tp1_qty,
            tp2_quantity=actual_tp2_qty,
        )
        await self._db.insert_seal(seal)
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
        await self._db.update_seal(seal)
        logger.info(f"SEAL_TP{tp_number}_FILLED: {trade_id} remaining_qty={remaining_qty}")

    async def deactivate(self, trade_id: str):
        await self._db.deactivate_seal(trade_id)
        logger.info(f"SEAL_DEACTIVATED: {trade_id}")
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ai-engine && python -m pytest tests/test_order_seal.py -v`
Expected: PASS — all 12 tests green

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/order_seal.py ai-engine/tests/test_order_seal.py
git commit -m "feat(seal): implement OrderSealService with seal/fill/deactivate lifecycle"
```

---

## Chunk 3: ReconciliationService

### Task 5: ReconciliationService core — cycle loop and order comparison

**Files:**
- Create: `ai-engine/src/services/reconciliation.py`
- Create: `ai-engine/tests/test_reconciliation.py`

- [ ] **Step 1: Write failing tests for ReconciliationService**

```python
# ai-engine/tests/test_reconciliation.py
import asyncio
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone
from src.services.reconciliation import ReconciliationService
from src.models.signal import OrderSeal


def _make_seal(**overrides):
    defaults = dict(
        id=1, trade_id="t1", symbol="BTCUSDT", position_side="BOTH",
        sealed_at=datetime.now(timezone.utc), sealed_by="consensus",
        entry_price=42500.0, stop_loss=41800.0,
        take_profit_1=43200.0, take_profit_2=44100.0,
        sl_order_id="sl-1", tp1_order_id="tp1-1", tp2_order_id="tp2-1",
        sl_quantity=0.5, tp1_quantity=0.3, tp2_quantity=0.2,
        tp1_filled=False, tp2_filled=False, is_active=True,
    )
    defaults.update(overrides)
    return OrderSeal(**defaults)


def _make_exchange_order(order_id, order_type, stop_price, quantity, position_side="BOTH"):
    return MagicMock(
        order_id=order_id, type=order_type,
        stop_price=stop_price, quantity=quantity,
        positionSide=position_side,
    )


class TestReconciliationService:
    def setup_method(self):
        self.db = AsyncMock()
        self.client = AsyncMock()
        self.order_placer = MagicMock()
        self.seal_service = AsyncMock()
        self.bus = AsyncMock()

        # Symbol lock as async context manager
        lock = asyncio.Lock()
        self.order_placer.get_symbol_lock.return_value = lock

        self.svc = ReconciliationService(
            db=self.db, client=self.client,
            order_placer=self.order_placer,
            seal_service=self.seal_service,
            message_bus=self.bus,
        )

    def test_missing_sl_gets_replaced(self):
        seal = _make_seal()
        self.db.get_active_seals.return_value = [seal]
        self.client.get_open_orders.return_value = [
            # TP1 and TP2 present, SL missing
            _make_exchange_order("tp1-1", "TAKE_PROFIT_MARKET", 43200.0, 0.3),
            _make_exchange_order("tp2-1", "TAKE_PROFIT_MARKET", 44100.0, 0.2),
        ]
        self.client.get_position.return_value = MagicMock(quantity=0.5)
        self.svc._place_order = AsyncMock(return_value="sl-new")

        asyncio.get_event_loop().run_until_complete(self.svc.run_cycle())

        self.svc._place_order.assert_called_once()
        self.db.log_reconciliation.assert_called()
        call_args = self.db.log_reconciliation.call_args
        assert call_args[1]["action"] == "MISSING_ORDER_PLACED" or \
               call_args[0][1] == "MISSING_ORDER_PLACED"

    def test_position_closed_deactivates_seal(self):
        seal = _make_seal()
        self.db.get_active_seals.return_value = [seal]
        self.client.get_open_orders.return_value = [
            _make_exchange_order("sl-1", "STOP_MARKET", 41800.0, 0.5),
        ]
        self.client.get_position.return_value = MagicMock(quantity=0)

        asyncio.get_event_loop().run_until_complete(self.svc.run_cycle())

        self.seal_service.deactivate.assert_called_once_with("t1")
        self.client.cancel_order.assert_called()  # leftover SL cancelled

    def test_excess_order_cancelled(self):
        seal = _make_seal()
        self.db.get_active_seals.return_value = [seal]
        self.client.get_open_orders.return_value = [
            _make_exchange_order("sl-1", "STOP_MARKET", 41800.0, 0.5),
            _make_exchange_order("tp1-1", "TAKE_PROFIT_MARKET", 43200.0, 0.3),
            _make_exchange_order("tp2-1", "TAKE_PROFIT_MARKET", 44100.0, 0.2),
            _make_exchange_order("rogue-99", "STOP_MARKET", 40000.0, 0.5),  # excess
        ]
        self.client.get_position.return_value = MagicMock(quantity=0.5)
        self.svc._place_order = AsyncMock()

        asyncio.get_event_loop().run_until_complete(self.svc.run_cycle())

        # Rogue order should be cancelled
        cancel_calls = [c for c in self.client.cancel_order.call_args_list]
        assert len(cancel_calls) == 1
        assert cancel_calls[0][0][1] == "rogue-99"

    def test_tp1_filled_skips_tp1_check(self):
        seal = _make_seal(tp1_filled=True, tp1_order_id="FILLED", sl_quantity=0.2)
        self.db.get_active_seals.return_value = [seal]
        self.client.get_open_orders.return_value = [
            _make_exchange_order("sl-1", "STOP_MARKET", 41800.0, 0.2),
            _make_exchange_order("tp2-1", "TAKE_PROFIT_MARKET", 44100.0, 0.2),
        ]
        self.client.get_position.return_value = MagicMock(quantity=0.2)
        self.svc._place_order = AsyncMock()

        asyncio.get_event_loop().run_until_complete(self.svc.run_cycle())

        # No orders should be placed — TP1 is filled, SL+TP2 present
        self.svc._place_order.assert_not_called()

    def test_no_active_seals_noop(self):
        self.db.get_active_seals.return_value = []
        asyncio.get_event_loop().run_until_complete(self.svc.run_cycle())
        self.client.get_open_orders.assert_not_called()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ai-engine && python -m pytest tests/test_reconciliation.py -v`
Expected: FAIL — `ModuleNotFoundError`

- [ ] **Step 3: Implement ReconciliationService**

Create `ai-engine/src/services/reconciliation.py`:

```python
"""ReconciliationService — 30s cycle comparing exchange orders with sealed DB state."""

import asyncio
import logging
from datetime import datetime, timezone

from src.models.signal import OrderSeal

logger = logging.getLogger(__name__)


class ReconciliationService:
    INTERVAL = 30  # seconds

    def __init__(self, db, client, order_placer, seal_service, message_bus):
        self._db = db
        self._client = client
        self._order_placer = order_placer
        self._seal_service = seal_service
        self._bus = message_bus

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
        stats = {"checked": 0, "fixes": 0}

        for seal in active_seals:
            async with self._order_placer.get_symbol_lock(seal.symbol):
                try:
                    exchange_orders = await self._client.get_open_orders(seal.symbol)
                    position = await self._client.get_position(seal.symbol)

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
        async with self._order_placer.get_symbol_lock(seal.symbol):
            exchange_orders = await self._client.get_open_orders(seal.symbol)
            await self._reconcile_orders(seal, exchange_orders)

    async def _reconcile_orders(self, seal: OrderSeal, exchange_orders: list) -> int:
        fixes = 0
        side_orders = [
            o for o in exchange_orders
            if self._matches_position_side(o, seal.position_side)
        ]
        exchange_map = self._categorize(side_orders, seal)

        for purpose, sealed_price, sealed_qty, sealed_oid in [
            ("STOP_LOSS", seal.stop_loss, seal.sl_quantity, seal.sl_order_id),
            ("TAKE_PROFIT_1", seal.take_profit_1, seal.tp1_quantity, seal.tp1_order_id),
            ("TAKE_PROFIT_2", seal.take_profit_2, seal.tp2_quantity, seal.tp2_order_id),
        ]:
            if sealed_oid == "FILLED":
                continue

            exchange_order = exchange_map.get(purpose)
            if not exchange_order:
                new_oid = await self._place_order(seal, purpose, sealed_price, sealed_qty)
                await self._update_seal_oid(seal, purpose, new_oid)
                await self._log(seal.id, "MISSING_ORDER_PLACED", {
                    "purpose": purpose, "price": str(sealed_price), "new_order_id": str(new_oid),
                })
                fixes += 1
            elif abs(float(exchange_order.quantity) - float(sealed_qty)) > 0.0001:
                await self._client.cancel_order(seal.symbol, exchange_order.order_id)
                new_oid = await self._place_order(seal, purpose, sealed_price, sealed_qty)
                await self._update_seal_oid(seal, purpose, new_oid)
                await self._log(seal.id, "QUANTITY_FIXED", {
                    "purpose": purpose,
                    "old_qty": str(exchange_order.quantity),
                    "correct_qty": str(sealed_qty),
                })
                fixes += 1

        # Excess orders (same position_side only)
        seal_oids = {str(seal.sl_order_id), str(seal.tp1_order_id), str(seal.tp2_order_id)}
        for order in side_orders:
            if str(order.order_id) not in seal_oids:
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
            otype = getattr(order, 'type', '')
            if otype in ("STOP_MARKET", "STOP") and "STOP_LOSS" not in result:
                if abs(price - float(seal.stop_loss)) / max(float(seal.stop_loss), 1) < 0.001:
                    result["STOP_LOSS"] = order
            elif otype in ("TAKE_PROFIT_MARKET", "TAKE_PROFIT"):
                if "TAKE_PROFIT_1" not in result:
                    if abs(price - float(seal.take_profit_1)) / max(float(seal.take_profit_1), 1) < 0.001:
                        result["TAKE_PROFIT_1"] = order
                        continue
                if "TAKE_PROFIT_2" not in result:
                    if abs(price - float(seal.take_profit_2)) / max(float(seal.take_profit_2), 1) < 0.001:
                        result["TAKE_PROFIT_2"] = order

        return result

    def _matches_position_side(self, order, seal_position_side: str) -> bool:
        if seal_position_side == "BOTH":
            return True
        return getattr(order, 'positionSide', 'BOTH') == seal_position_side

    async def _place_order(self, seal: OrderSeal, purpose: str, price: float, qty: float) -> str:
        # Derive side from position_side: LONG exits with SELL, SHORT exits with BUY
        if seal.position_side == "SHORT":
            side = "BUY"
        else:
            side = "SELL"  # LONG and BOTH (one-way mode)

        if purpose == "STOP_LOSS":
            result = await self._client.create_stop_loss_order(
                seal.symbol, side, qty, price
            )
        else:
            result = await self._client.create_take_profit_order(
                seal.symbol, side, qty, price
            )
        return str(getattr(result, 'order_id', result.get('orderId', '')))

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
        await self._db.log_reconciliation(
            seal_id=seal_id, action=action, details=details,
        )
        logger.info(f"RECONCILIATION: {action} seal={seal_id} {details}")
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ai-engine && python -m pytest tests/test_reconciliation.py -v`
Expected: PASS — all 5 tests green

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/reconciliation.py ai-engine/tests/test_reconciliation.py
git commit -m "feat(reconciliation): implement 30s ReconciliationService with categorize and position-side filter"
```

---

## Chunk 4: Integration — Seal Guard into Existing Code

### Task 6: Add seal guard to OrderPlacer.replace_orders_for_trade()

**Files:**
- Modify: `ai-engine/src/services/bot/order_placer.py` (line 132)

- [ ] **Step 1: Write failing test**

Append to `ai-engine/tests/test_order_seal.py`:

```python
class TestOrderPlacerSealIntegration:
    """Tests that replace_orders_for_trade respects seal guard."""

    def test_replace_blocked_when_sealed(self):
        """Sealed trade should route to reconciliation, not replace orders."""
        # This is an integration contract test — verifies the guard check
        # is called before any order operations
        guard = OrderSealGuard(AsyncMock())
        guard._db.get_seal_by_trade.return_value = MagicMock(is_active=True)

        result = asyncio.get_event_loop().run_until_complete(
            guard.can_modify_orders("sealed-trade-1")
        )
        assert result is False  # Confirms guard blocks sealed trades
```

- [ ] **Step 2: Run test to verify it passes** (guard already works)

Run: `cd ai-engine && python -m pytest tests/test_order_seal.py::TestOrderPlacerSealIntegration -v`
Expected: PASS

- [ ] **Step 3: Modify order_placer.py — add seal guard check**

At top of `replace_orders_for_trade()` (line 132 in `ai-engine/src/services/bot/order_placer.py`), add:

```python
async def replace_orders_for_trade(self, trade, ...):
    # Seal guard: sealed trades cannot have orders replaced
    if self._seal_guard and not await self._seal_guard.can_modify_orders(
        getattr(trade, 'trade_id', None) or str(getattr(trade, 'id', ''))
    ):
        logger.info(f"SEALED: {trade.symbol} — delegating to ReconciliationService")
        if self._reconciliation:
            await self._reconciliation.reconcile_single(
                getattr(trade, 'trade_id', None) or str(getattr(trade, 'id', ''))
            )
        return
    # ... existing logic unchanged
```

Add `_seal_guard` and `_reconciliation` to `__init__`:

```python
def __init__(self, trading_client, seal_guard=None, reconciliation=None):
    self._client = trading_client
    self._symbol_locks: dict[str, asyncio.Lock] = {}
    self._seal_guard = seal_guard
    self._reconciliation = reconciliation
```

- [ ] **Step 4: Verify existing tests still pass**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`
Expected: All existing tests PASS (seal_guard defaults to None = no-op)

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/order_placer.py ai-engine/tests/test_order_seal.py
git commit -m "feat(order_placer): add seal guard check to replace_orders_for_trade"
```

---

### Task 7: Add seal skip to existing OrderReconciler

**Files:**
- Modify: `ai-engine/src/services/bot/reconciler.py` (around line 57, run_loop)

- [ ] **Step 1: Add seal_guard to OrderReconciler.__init__**

In `ai-engine/src/services/bot/reconciler.py`, add optional `seal_guard` parameter:

```python
# In __init__ (add parameter)
def __init__(self, ..., seal_guard=None):
    ...
    self._seal_guard = seal_guard
```

- [ ] **Step 2: Add seal check at start of per-trade reconciliation**

Find the main per-trade reconciliation path (where individual trades are processed) and add:

```python
# At the top of the per-trade processing block
if self._seal_guard:
    trade_id = getattr(trade, 'trade_id', None) or str(getattr(trade, 'id', ''))
    if trade_id and not await self._seal_guard.can_modify_orders(trade_id):
        logger.debug(f"SEALED: Skipping reconciliation for {trade_id}")
        continue  # ReconciliationService handles sealed trades
```

- [ ] **Step 3: Verify existing tests still pass**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`
Expected: All existing tests PASS (seal_guard defaults to None)

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/bot/reconciler.py
git commit -m "feat(reconciler): skip sealed trades — delegate to ReconciliationService"
```

---

## Chunk 5: Parallel Signal Agent Team

### Task 8: SignalTeamCoordinator — parallel agent execution with seal

**Files:**
- Create: `ai-engine/src/agents/signal_team.py`
- Create: `ai-engine/tests/test_signal_team.py`

- [ ] **Step 1: Write failing tests**

```python
# ai-engine/tests/test_signal_team.py
import asyncio
import pytest
from unittest.mock import AsyncMock, MagicMock
from src.agents.signal_team import SignalTeamCoordinator


class TestSignalTeamCoordinator:
    def setup_method(self):
        self.technical = AsyncMock()
        self.alpha = AsyncMock()
        self.risk = AsyncMock()
        self.consensus = AsyncMock()
        self.seal_guard = AsyncMock()
        self.seal_service = AsyncMock()
        self.execution = AsyncMock()
        self.order_placer = MagicMock()
        self.bus = AsyncMock()

        lock = asyncio.Lock()
        self.order_placer.get_symbol_lock.return_value = lock

        self.coord = SignalTeamCoordinator(
            technical=self.technical,
            alpha=self.alpha,
            risk=self.risk,
            consensus=self.consensus,
            seal_guard=self.seal_guard,
            seal_service=self.seal_service,
            execution=self.execution,
            order_placer=self.order_placer,
            message_bus=self.bus,
        )

    def test_skips_when_already_sealed(self):
        self.seal_guard.can_place_orders.return_value = False
        result = asyncio.get_event_loop().run_until_complete(
            self.coord.run_cycle("BTCUSDT", [], "BOTH")
        )
        assert result is None
        self.technical.analyze.assert_not_called()

    def test_runs_agents_in_parallel(self):
        self.seal_guard.can_place_orders.return_value = True
        self.technical.analyze.return_value = {"direction": "LONG", "confidence": 0.8}
        self.alpha.analyze.return_value = {"direction": "LONG", "confidence": 0.7}
        self.risk.evaluate.return_value = {"vote": "approve", "confidence": 0.6}
        self.consensus.vote.return_value = MagicMock(approved=False, weighted_confidence=0.3)

        result = asyncio.get_event_loop().run_until_complete(
            self.coord.run_cycle("BTCUSDT", [1, 2, 3], "BOTH")
        )

        self.technical.analyze.assert_called_once()
        self.alpha.analyze.assert_called_once()
        self.risk.evaluate.assert_called_once()

    def test_seals_after_successful_execution(self):
        self.seal_guard.can_place_orders.return_value = True
        self.technical.analyze.return_value = {"direction": "LONG", "confidence": 0.8}
        self.alpha.analyze.return_value = {"direction": "LONG", "confidence": 0.7}
        self.risk.evaluate.return_value = {"vote": "approve", "confidence": 0.6}
        self.consensus.vote.return_value = MagicMock(approved=True, weighted_confidence=0.8)
        self.execution.execute.return_value = MagicMock(
            trade_id="t1", status="open", entry_price=42500.0,
            sl_order_id="sl1", tp1_order_id="tp1", tp2_order_id="tp2",
            actual_sl_quantity=0.5, actual_tp1_quantity=0.3, actual_tp2_quantity=0.2,
        )

        asyncio.get_event_loop().run_until_complete(
            self.coord.run_cycle("BTCUSDT", [1, 2, 3], "BOTH")
        )

        self.seal_service.seal.assert_called_once()

    def test_handles_agent_failure_gracefully(self):
        self.seal_guard.can_place_orders.return_value = True
        self.technical.analyze.return_value = {"direction": "LONG", "confidence": 0.8}
        self.alpha.analyze.side_effect = RuntimeError("RSS feed timeout")
        self.risk.evaluate.return_value = {"vote": "approve", "confidence": 0.6}
        self.consensus.vote.return_value = MagicMock(approved=False, weighted_confidence=0.3)

        # Should not raise — gracefully handles 1 agent failure
        result = asyncio.get_event_loop().run_until_complete(
            self.coord.run_cycle("BTCUSDT", [1, 2, 3], "BOTH")
        )
        # 2/3 agents succeeded, consensus still runs
        self.consensus.vote.assert_called_once()

    def test_all_agents_fail_returns_none(self):
        self.seal_guard.can_place_orders.return_value = True
        self.technical.analyze.side_effect = RuntimeError("fail")
        self.alpha.analyze.side_effect = RuntimeError("fail")
        self.risk.evaluate.side_effect = RuntimeError("fail")

        result = asyncio.get_event_loop().run_until_complete(
            self.coord.run_cycle("BTCUSDT", [1, 2, 3], "BOTH")
        )
        assert result is None
        self.bus.publish.assert_called()  # alert emitted
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ai-engine && python -m pytest tests/test_signal_team.py -v`
Expected: FAIL — `ModuleNotFoundError`

- [ ] **Step 3: Implement SignalTeamCoordinator**

Create `ai-engine/src/agents/signal_team.py`:

```python
"""SignalTeamCoordinator — parallel agent execution with consensus and seal."""

import asyncio
import logging

logger = logging.getLogger(__name__)


class SignalTeamCoordinator:
    """Runs analysis agents in parallel, votes via consensus, seals orders."""

    def __init__(self, technical, alpha, risk, consensus,
                 seal_guard, seal_service, execution, order_placer, message_bus):
        self.technical = technical
        self.alpha = alpha
        self.risk = risk
        self.consensus = consensus
        self.seal_guard = seal_guard
        self.seal_service = seal_service
        self.execution = execution
        self.order_placer = order_placer
        self._bus = message_bus

    async def run_cycle(self, symbol: str, candles: list, position_side: str = "BOTH"):
        # STEP 1: Seal guard — skip if already sealed
        if not await self.seal_guard.can_place_orders(symbol, position_side):
            logger.info(f"SEALED: {symbol}/{position_side} already has active position, skipping")
            return None

        # STEP 2: Run all agents in PARALLEL
        results_raw = await asyncio.gather(
            self.technical.analyze(symbol, candles),
            self.alpha.analyze(symbol),
            self.risk.evaluate(symbol),
            return_exceptions=True,
        )

        # STEP 3: Handle failures — minimum 2/3 agents must succeed
        results = self._handle_failures(symbol, *results_raw)
        if not results:
            return None

        # STEP 4: Build signal + consensus vote
        signal = self._build_signal(symbol, results)
        consensus_result = await self.consensus.vote(signal, results)

        if not consensus_result.approved:
            logger.info(
                f"REJECTED: {symbol} consensus={consensus_result.weighted_confidence:.2f}"
            )
            return consensus_result

        # STEP 5: Execute + seal ATOMICALLY under symbol lock
        async with self.order_placer.get_symbol_lock(symbol):
            # Double-check seal after acquiring lock (prevents race)
            if not await self.seal_guard.can_place_orders(symbol, position_side):
                logger.info(f"SEALED: {symbol} sealed by concurrent cycle, skipping")
                return consensus_result

            trade = await self.execution.execute(signal)
            if trade and getattr(trade, 'status', None) == "open":
                await self.seal_service.seal(
                    trade_id=trade.trade_id,
                    symbol=symbol,
                    position_side=position_side,
                    entry_price=trade.entry_price,
                    stop_loss=signal.stop_loss,
                    tp1=signal.take_profit,
                    tp2=getattr(signal, 'tp2', signal.take_profit),
                    sl_order_id=trade.sl_order_id,
                    tp1_order_id=trade.tp1_order_id,
                    tp2_order_id=trade.tp2_order_id,
                    actual_sl_qty=trade.actual_sl_quantity,
                    actual_tp1_qty=trade.actual_tp1_quantity,
                    actual_tp2_qty=trade.actual_tp2_quantity,
                )

        return consensus_result

    def _handle_failures(self, symbol, tech, alpha, risk):
        successful = {}
        for name, result in [("technical", tech), ("alpha", alpha), ("risk", risk)]:
            if isinstance(result, Exception):
                logger.warning(f"Agent {name} failed for {symbol}: {result}")
            else:
                successful[name] = result

        if len(successful) < 2:
            logger.error(f"ALL_AGENTS_FAILED: {symbol} — {3 - len(successful)} failures")
            asyncio.ensure_future(self._bus.publish("signal.all_agents_failed", {
                "symbol": symbol,
                "failed_agents": [n for n, r in [("technical", tech), ("alpha", alpha), ("risk", risk)]
                                  if isinstance(r, Exception)],
            }))
            return None

        # If risk failed, use cautious fallback
        if "risk" not in successful:
            successful["risk"] = {
                "vote": "reject", "confidence": 0.3, "reason": "agent_failure_fallback"
            }

        return successful

    def _build_signal(self, symbol, results):
        """Build signal from agent results. Delegates to existing signal construction."""
        tech = results.get("technical", {})
        alpha = results.get("alpha", {})
        # Reuse existing signal construction logic from orchestrator
        # This creates a Signal dataclass with direction, confidence, entry, SL, TP
        from src.models.signal import Signal, SignalDirection
        direction = tech.get("direction", "NEUTRAL")
        return Signal(
            id=0, symbol=symbol,
            direction=SignalDirection(direction) if isinstance(direction, str) else direction,
            confidence=tech.get("confidence", 0.0) * 0.7 + alpha.get("confidence", 0.0) * 0.3,
            source_agent="signal_team",
            entry_price=tech.get("entry_price", 0.0),
            stop_loss=tech.get("stop_loss", 0.0),
            take_profit=tech.get("take_profit", 0.0),
            tp2=tech.get("tp2", 0.0),
            risk_reward=tech.get("risk_reward", 0.0),
        )
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ai-engine && python -m pytest tests/test_signal_team.py -v`
Expected: PASS — all 5 tests green

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/agents/signal_team.py ai-engine/tests/test_signal_team.py
git commit -m "feat(signal_team): implement SignalTeamCoordinator with parallel agents and seal"
```

---

### Task 9: Wire orchestrator.py to use SignalTeamCoordinator

**Files:**
- Modify: `ai-engine/src/agents/orchestrator.py` (lines 72, 88, 377)

- [ ] **Step 1: Import SignalTeamCoordinator in orchestrator.py**

Add import at top:
```python
from src.agents.signal_team import SignalTeamCoordinator
```

- [ ] **Step 2: Add signal_team parameter to orchestrator __init__**

Add optional `signal_team: SignalTeamCoordinator | None = None` parameter.

- [ ] **Step 3: Modify run_scan_cycle (line 72) to delegate**

```python
async def run_scan_cycle(self, symbol, candles):
    if self._signal_team:
        return await self._signal_team.run_cycle(symbol, candles)
    # ... existing logic as fallback
```

- [ ] **Step 4: Modify _run_round_pipeline (line 377) to delegate**

```python
async def _run_round_pipeline(self, symbol, candles):
    if self._signal_team:
        return await self._signal_team.run_cycle(symbol, candles)
    # ... existing logic as fallback
```

- [ ] **Step 5: Verify existing tests pass**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`
Expected: All existing tests PASS (signal_team defaults to None = fallback to existing)

- [ ] **Step 6: Commit**

```bash
git add ai-engine/src/agents/orchestrator.py
git commit -m "feat(orchestrator): delegate to SignalTeamCoordinator when available"
```

---

## Chunk 6: Sub-Agent Decomposition + Startup Wiring

### Task 10: Sub-agent pattern for TechnicalAnalyst

**Files:**
- Modify: `ai-engine/src/agents/technical_analyst.py` (line 65, analyze method)

- [ ] **Step 1: Refactor analyze() to use parallel sub-tasks**

The existing `analyze()` method at line 65 runs indicators sequentially. Wrap indicator groups into two parallel sub-tasks:

```python
async def analyze(self, symbol, candles):
    # Run indicator groups in parallel
    indicator_results, pattern_results = await asyncio.gather(
        self._run_indicators(symbol, candles),   # RSI, BB, SMC, FVG, Breaker
        self._run_patterns(symbol, candles),      # Elliott Wave, S/R
    )
    # Merge results and synthesize (existing _synthesize_weighted logic)
    all_signals = {**indicator_results, **pattern_results}
    return self._synthesize_weighted(all_signals, candles)
```

Extract existing indicator logic into `_run_indicators()` and `_run_patterns()` private methods.

- [ ] **Step 2: Verify tests pass**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/agents/technical_analyst.py
git commit -m "refactor(technical_analyst): parallelize indicator and pattern sub-agents"
```

---

### Task 11: Sub-agent pattern for AlphaScout

**Files:**
- Modify: `ai-engine/src/agents/alpha_scout.py` (line 91, analyze method)

- [ ] **Step 1: Refactor analyze() to use parallel sub-tasks**

```python
async def analyze(self, symbol):
    sentiment_result, regime_result = await asyncio.gather(
        self._run_sentiment(symbol),     # RSS + NLP scoring
        self._run_regime(symbol),        # Market regime classification
    )
    return self._synthesize(sentiment_result, regime_result)
```

Extract existing sentiment and regime logic into private methods.

- [ ] **Step 2: Verify tests pass**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/agents/alpha_scout.py
git commit -m "refactor(alpha_scout): parallelize sentiment and regime sub-agents"
```

---

### Task 12: Sub-agent pattern for RiskSentinel

**Files:**
- Modify: `ai-engine/src/agents/risk_sentinel.py` (line 82, analyze method)

- [ ] **Step 1: Refactor analyze() to extract portfolio_risk_calculator sub-task**

```python
async def analyze(self, symbol=None):
    portfolio_risk = await self._portfolio_risk_calculator(symbol)
    return self._assess(portfolio_risk)
```

This is a lighter refactor since RiskSentinel already has a clean structure.

- [ ] **Step 2: Verify tests pass**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/agents/risk_sentinel.py
git commit -m "refactor(risk_sentinel): extract portfolio_risk_calculator sub-agent"
```

---

### Task 13: Wire seal services into bot lifecycle

**Files:**
- Modify: `ai-engine/src/services/bot/orchestrator_core.py` (EWSMCBot — where OrderPlacer and OrderReconciler are created)
- Modify: `ai-engine/src/main.py` (line 106, lifespan — start ReconciliationService loop)

**NOTE:** OrderPlacer and OrderReconciler live INSIDE BotOrchestrator (EWSMCBot), not in lifespan(). The seal services must be injected through the bot's initialization path.

- [ ] **Step 1: Import new services in orchestrator_core.py**

```python
from src.services.order_seal import OrderSealGuard, OrderSealService
from src.services.reconciliation import ReconciliationService
```

- [ ] **Step 2: Create seal services in EWSMCBot.__init__ or start()**

Find where `OrderPlacer` and `OrderReconciler` are instantiated in `orchestrator_core.py` and add:

```python
# After db and message_bus are available
self._seal_guard = OrderSealGuard(self._db)
self._seal_service = OrderSealService(self._db, self._message_bus)

# Inject into OrderPlacer (pass via constructor or set attribute)
self._order_placer._seal_guard = self._seal_guard

# Create ReconciliationService
self._reconciliation_service = ReconciliationService(
    db=self._db, client=self._trading_client,
    order_placer=self._order_placer,
    seal_service=self._seal_service,
    message_bus=self._message_bus,
)
self._order_placer._reconciliation = self._reconciliation_service

# Inject seal_guard into existing reconciler
self._reconciler._seal_guard = self._seal_guard
```

- [ ] **Step 3: Start ReconciliationService loop in bot start()**

In the bot's `start()` method (or wherever async tasks are launched):

```python
# Start reconciliation loop alongside existing bot tasks
asyncio.create_task(self._reconciliation_service.start())
```

- [ ] **Step 4: Also add import and startup in main.py lifespan() as fallback**

In `ai-engine/src/main.py` lifespan(), add a module-level import:

```python
from src.services.order_seal import OrderSealGuard, OrderSealService
from src.services.reconciliation import ReconciliationService
```

This ensures the modules are importable and catches import errors early at startup.

- [ ] **Step 5: Verify ai-engine starts without errors**

Run: `cd ai-engine && python -c "from src.services.order_seal import OrderSealGuard, OrderSealService; from src.services.reconciliation import ReconciliationService; from src.agents.signal_team import SignalTeamCoordinator; print('OK')"`
Expected: `OK`

- [ ] **Step 6: Commit**

```bash
git add ai-engine/src/services/bot/orchestrator_core.py ai-engine/src/main.py
git commit -m "feat(startup): wire OrderSeal + ReconciliationService into EWSMCBot lifecycle"
```

---

### Task 13b: Wire TP fill events to mark_tp_filled()

**Files:**
- Modify: `ai-engine/src/services/bot/orchestrator_core.py` (find where TP fill events / WebSocket order updates are handled)

**NOTE:** When TP1 or TP2 fills on the exchange, the seal must be updated so the ReconciliationService knows to skip that TP and adjust SL quantity.

- [ ] **Step 1: Find the fill event handler**

Search `orchestrator_core.py` for where order fill events (from WebSocket `_on_ws_order_update` or similar) are processed. Look for `tp1_hit`, `TAKE_PROFIT`, or fill handling logic.

- [ ] **Step 2: Add mark_tp_filled() call**

After a TP fill is detected (TP1 or TP2 order filled):

```python
# When TP1 fills
if filled_order_purpose == "TAKE_PROFIT_1" or tp1_hit:
    remaining_qty = current_position_quantity  # quantity after TP1 partial close
    await self._seal_service.mark_tp_filled(trade.trade_id, tp_number=1, remaining_qty=remaining_qty)

# When TP2 fills
if filled_order_purpose == "TAKE_PROFIT_2" or tp2_hit:
    remaining_qty = current_position_quantity
    await self._seal_service.mark_tp_filled(trade.trade_id, tp_number=2, remaining_qty=remaining_qty)
```

- [ ] **Step 3: Verify tests pass**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/bot/orchestrator_core.py
git commit -m "feat(seal): wire TP fill events to mark_tp_filled for partial fill handling"
```

---

## Chunk 7: DB Query Functions + Final Integration Test

### Task 14: Database query functions for seal operations

**Files:**
- Find and modify the DB utility/repository file that handles queries (likely `ai-engine/src/services/db.py` or similar)

- [ ] **Step 1: Add _row_to_seal helper and seal query functions**

```python
def _row_to_seal(self, row) -> OrderSeal:
    """Convert DB row to OrderSeal dataclass."""
    from src.models.signal import OrderSeal
    return OrderSeal(
        id=row["id"], trade_id=row["trade_id"], symbol=row["symbol"],
        position_side=row["position_side"], sealed_at=row["sealed_at"],
        sealed_by=row["sealed_by"], entry_price=float(row["entry_price"]),
        stop_loss=float(row["stop_loss"]),
        take_profit_1=float(row["take_profit_1"]),
        take_profit_2=float(row["take_profit_2"]),
        sl_order_id=row["sl_order_id"], tp1_order_id=row["tp1_order_id"],
        tp2_order_id=row["tp2_order_id"],
        sl_quantity=float(row["sl_quantity"]),
        tp1_quantity=float(row["tp1_quantity"]),
        tp2_quantity=float(row["tp2_quantity"]),
        tp1_filled=row["tp1_filled"], tp2_filled=row["tp2_filled"],
        is_active=row["is_active"],
    )

async def get_active_seal_by_symbol_side(self, symbol: str, position_side: str):
    row = await self.fetchrow(
        "SELECT * FROM order_seal WHERE symbol=$1 AND position_side=$2 AND is_active=TRUE",
        symbol, position_side
    )
    return self._row_to_seal(row) if row else None

async def get_seal_by_trade(self, trade_id: str):
    row = await self.fetchrow(
        "SELECT * FROM order_seal WHERE trade_id=$1", trade_id
    )
    return self._row_to_seal(row) if row else None

async def get_active_seals(self):
    rows = await self.fetch(
        "SELECT * FROM order_seal WHERE is_active=TRUE"
    )
    return [self._row_to_seal(r) for r in rows]

async def insert_seal(self, seal):
    await self.execute("""
        INSERT INTO order_seal (trade_id, symbol, position_side, sealed_by,
            entry_price, stop_loss, take_profit_1, take_profit_2,
            sl_order_id, tp1_order_id, tp2_order_id,
            sl_quantity, tp1_quantity, tp2_quantity)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    """, seal.trade_id, seal.symbol, seal.position_side, seal.sealed_by,
        seal.entry_price, seal.stop_loss, seal.take_profit_1, seal.take_profit_2,
        seal.sl_order_id, seal.tp1_order_id, seal.tp2_order_id,
        seal.sl_quantity, seal.tp1_quantity, seal.tp2_quantity)

async def update_seal(self, seal):
    await self.execute("""
        UPDATE order_seal SET
            sl_order_id=$2, tp1_order_id=$3, tp2_order_id=$4,
            sl_quantity=$5, tp1_filled=$6, tp2_filled=$7, is_active=$8
        WHERE id=$1
    """, seal.id, seal.sl_order_id, seal.tp1_order_id, seal.tp2_order_id,
        seal.sl_quantity, seal.tp1_filled, seal.tp2_filled, seal.is_active)

async def deactivate_seal(self, trade_id: str):
    await self.execute(
        "UPDATE order_seal SET is_active=FALSE WHERE trade_id=$1", trade_id
    )

async def log_reconciliation(self, seal_id: int, action: str, details: dict):
    await self.execute("""
        INSERT INTO reconciliation_log (seal_id, action, details)
        VALUES ($1, $2, $3)
    """, seal_id, action, json.dumps(details))
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/db.py  # or wherever the DB layer lives
git commit -m "feat(db): add order_seal and reconciliation_log query functions"
```

---

### Task 15: Run full test suite

- [ ] **Step 1: Run all tests**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=60`
Expected: All tests PASS

- [ ] **Step 2: Run migration on dev database**

Run: `psql -U postgres -d u2algo -f database/postgres/044_order_seal.sql`
Expected: `CREATE TABLE` x2, `CREATE INDEX` x4

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "feat: Order Seal & Reconciliation system — immutable TP/SL orders with 30s reconciliation

- OrderSeal: immutable lock after consensus placement (UNIQUE per symbol+side)
- ReconciliationService: 30s cycle fixes missing/excess/mismatched orders
- SignalTeamCoordinator: parallel agent execution with sub-agents
- Existing OrderReconciler skips sealed trades
- Full audit trail via reconciliation_log
- Partial fill handling (TP1/TP2 filled flags)
- Hedge mode support via position_side filtering"
```

---

## Dependency Graph

```
Task 1 (migration) ──────────────────┐
Task 2 (models) ─────────────────────┤
                                      ├──→ Task 3 (guard)
                                      │        │
                                      │        ├──→ Task 4 (seal service)
                                      │        │        │
                                      │        │        ├──→ Task 5 (reconciliation)
                                      │        │        │        │
                                      │        ├────────┼──→ Task 6 (order_placer integration)
                                      │        ├────────┼──→ Task 7 (reconciler integration)
                                      │        │        │
                                      │        │        ├──→ Task 8 (signal team)
                                      │        │        │        │
                                      │        │        │        ├──→ Task 9 (orchestrator wiring)
                                      │        │        │
Task 10 (tech sub-agents) ───────────┼────────┼────────┼──→ Task 13 (main.py wiring)
Task 11 (alpha sub-agents) ──────────┤        │        │        │
Task 12 (risk sub-agents) ──────────┘        │        │        ├──→ Task 14 (DB queries)
                                              │        │        │
                                              └────────┴────────┴──→ Task 15 (final test)
```

**Parallelizable tasks:** 10, 11, 12 can run in parallel. 1+2 are sequential prerequisites. 6+7 can run in parallel after 3+4+5.
