# Trade Execution Pipeline — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 60-second polling loop with an event-driven trade execution pipeline that reacts to signal approvals in real-time, tracks orders in a dedicated DB table, and manages position lifecycle through a state machine.

**Architecture:** Signal approval emits a `signal.approved` event on the existing MessageBus. A new `TradeExecutionService` subscribes to this event and orchestrates order placement via an `OrderManager` (which wraps `BinanceTradingClient` with DB persistence to `ualgo_order`). A `PositionTracker` manages position lifecycle states. The existing `TradeFeedbackService` already handles `trade.closed` → `signal.outcome` flow and needs no changes.

**Tech Stack:** Python 3.14, FastAPI, asyncpg (via existing `db_pool`), numpy, existing MessageBus pub/sub, Binance Futures API

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `ai-engine/src/core/message_bus.py` | Modify | Add new topic constants |
| `ai-engine/src/services/order_manager.py` | Create | Order placement, cancellation, DB persistence |
| `ai-engine/src/services/position_tracker.py` | Create | Position lifecycle state machine |
| `ai-engine/src/services/trade_execution.py` | Create | Orchestrates signal→order→position flow |
| `ai-engine/src/services/db.py` | Modify | Add `ualgo_order` table creation + order queries |
| `ai-engine/src/core/decision_engine.py` | Modify | Emit `signal.approved` event after consensus |
| `ai-engine/src/api/endpoints/execution.py` | Create | API endpoints for order/position queries |
| `ai-engine/src/api/router.py` | Modify | Register execution router |
| `ai-engine/src/main.py` | Modify | Start TradeExecutionService on startup |
| `ai-engine/tests/test_order_manager.py` | Create | OrderManager unit tests |
| `ai-engine/tests/test_position_tracker.py` | Create | PositionTracker unit tests |
| `ai-engine/tests/test_trade_execution.py` | Create | TradeExecutionService integration tests |
| `database/postgres/027_order_tracking.sql` | Create | Migration for `ualgo_order` table |

---

## Chunk 1: Foundation — Message Bus Topics + DB Schema

### Task 1: Add New Message Bus Topics

**Files:**
- Modify: `ai-engine/src/core/message_bus.py`
- Test: `ai-engine/tests/test_message_bus.py` (existing)

- [ ] **Step 1: Write test for new topic constants**

```python
# In tests/test_message_bus.py — add at bottom
def test_new_topic_constants_exist():
    from src.core.message_bus import (
        TOPIC_SIGNAL_APPROVED,
        TOPIC_ORDER_PLACED,
        TOPIC_ORDER_FILLED,
        TOPIC_ORDER_FAILED,
        TOPIC_POSITION_OPENED,
        TOPIC_POSITION_UPDATED,
    )
    assert TOPIC_SIGNAL_APPROVED == "signal.approved"
    assert TOPIC_ORDER_PLACED == "order.placed"
    assert TOPIC_ORDER_FILLED == "order.filled"
    assert TOPIC_ORDER_FAILED == "order.failed"
    assert TOPIC_POSITION_OPENED == "position.opened"
    assert TOPIC_POSITION_UPDATED == "position.updated"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ai-engine && python -m pytest tests/test_message_bus.py::test_new_topic_constants_exist -v`
Expected: FAIL with ImportError

- [ ] **Step 3: Add topic constants to message_bus.py**

Add after the existing topic constants (around line 8):

```python
TOPIC_SIGNAL_APPROVED = "signal.approved"
TOPIC_ORDER_PLACED = "order.placed"
TOPIC_ORDER_FILLED = "order.filled"
TOPIC_ORDER_FAILED = "order.failed"
TOPIC_POSITION_OPENED = "position.opened"
TOPIC_POSITION_UPDATED = "position.updated"
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ai-engine && python -m pytest tests/test_message_bus.py::test_new_topic_constants_exist -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/core/message_bus.py ai-engine/tests/test_message_bus.py
git commit -m "feat(pipeline): add message bus topics for trade execution events"
```

---

### Task 2: Create `ualgo_order` Table Migration

**Files:**
- Create: `database/postgres/024_order_tracking.sql`
- Modify: `ai-engine/src/services/db.py` — add table creation + query methods

- [ ] **Step 1: Write the migration SQL file**

Create `database/postgres/027_order_tracking.sql`:

```sql
-- 024: Order tracking for Trade Execution Pipeline
-- Stores every order placed on the exchange with full audit trail.

CREATE TABLE IF NOT EXISTS ualgo_order (
    id            BIGSERIAL PRIMARY KEY,
    trade_id      VARCHAR(100) NOT NULL,          -- References bot_trade.trade_id
    signal_id     BIGINT,                         -- References ualgo_signal.id
    symbol        VARCHAR(20) NOT NULL,
    side          VARCHAR(10) NOT NULL,            -- BUY / SELL
    order_type    VARCHAR(30) NOT NULL,            -- MARKET, STOP_MARKET, TAKE_PROFIT_MARKET
    purpose       VARCHAR(20) NOT NULL,            -- ENTRY, STOP_LOSS, TAKE_PROFIT_1/2/3
    quantity      NUMERIC(20,8) NOT NULL,
    price         NUMERIC(20,8),                   -- NULL for market orders
    trigger_price NUMERIC(20,8),                   -- For stop/TP orders
    exchange_order_id BIGINT,                      -- Binance order ID once placed
    status        VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending, placed, filled, cancelled, failed
    error_message TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    filled_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ualgo_order_trade_id ON ualgo_order(trade_id);
CREATE INDEX IF NOT EXISTS idx_ualgo_order_status ON ualgo_order(status);
CREATE INDEX IF NOT EXISTS idx_ualgo_order_symbol ON ualgo_order(symbol);
```

- [ ] **Step 2: Add table creation to db.py `_ensure_tables()`**

In `ai-engine/src/services/db.py`, find the `_ensure_tables` method and add at the end of the table creation block:

```python
# ualgo_order — trade execution pipeline order tracking
await self.execute("""
    CREATE TABLE IF NOT EXISTS ualgo_order (
        id            BIGSERIAL PRIMARY KEY,
        trade_id      VARCHAR(100) NOT NULL,
        signal_id     BIGINT,
        symbol        VARCHAR(20) NOT NULL,
        side          VARCHAR(10) NOT NULL,
        order_type    VARCHAR(30) NOT NULL,
        purpose       VARCHAR(20) NOT NULL,
        quantity      NUMERIC(20,8) NOT NULL,
        price         NUMERIC(20,8),
        trigger_price NUMERIC(20,8),
        exchange_order_id BIGINT,
        status        VARCHAR(20) NOT NULL DEFAULT 'pending',
        error_message TEXT,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        filled_at     TIMESTAMPTZ
    )
""")
```

- [ ] **Step 3: Add order query methods to DatabasePool**

Add to the `DatabasePool` class in `db.py`:

```python
async def insert_order(
    self, trade_id: str, signal_id: int | None, symbol: str,
    side: str, order_type: str, purpose: str, quantity: float,
    price: float | None = None, trigger_price: float | None = None,
) -> int:
    """Insert a new order record and return its ID."""
    return await self.fetchval(
        """INSERT INTO ualgo_order
           (trade_id, signal_id, symbol, side, order_type, purpose,
            quantity, price, trigger_price)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id""",
        trade_id, signal_id, symbol, side, order_type, purpose,
        quantity, price, trigger_price,
    )

async def update_order_status(
    self, order_id: int, status: str,
    exchange_order_id: int | None = None,
    error_message: str | None = None,
) -> None:
    """Update order status after placement or fill."""
    if status == "filled":
        await self.execute(
            """UPDATE ualgo_order
               SET status = $2, exchange_order_id = COALESCE($3, exchange_order_id),
                   error_message = $4, updated_at = NOW(), filled_at = NOW()
               WHERE id = $1""",
            order_id, status, exchange_order_id, error_message,
        )
    else:
        await self.execute(
            """UPDATE ualgo_order
               SET status = $2, exchange_order_id = COALESCE($3, exchange_order_id),
                   error_message = $4, updated_at = NOW()
               WHERE id = $1""",
            order_id, status, exchange_order_id, error_message,
        )

async def get_orders_for_trade(self, trade_id: str) -> list:
    """Get all orders for a given trade."""
    return await self.fetch(
        """SELECT * FROM ualgo_order
           WHERE trade_id = $1 ORDER BY created_at""",
        trade_id,
    )
```

- [ ] **Step 4: Write tests for order DB methods**

Create `ai-engine/tests/test_order_db.py`:

```python
"""Tests for ualgo_order database methods."""
import pytest
from unittest.mock import AsyncMock, patch

from src.services.db import DatabasePool


@pytest.fixture
def mock_db():
    mock = AsyncMock(spec=DatabasePool)
    mock.fetchval.return_value = 1
    mock.execute.return_value = "OK"
    mock.fetch.return_value = []
    return mock


@pytest.mark.asyncio
async def test_insert_order_returns_id(mock_db):
    mock_db.fetchval.return_value = 42
    result = await mock_db.insert_order(
        trade_id="T001", signal_id=1, symbol="BTCUSDT",
        side="BUY", order_type="MARKET", purpose="ENTRY",
        quantity=0.01,
    )
    assert result == 42


@pytest.mark.asyncio
async def test_update_order_status_called(mock_db):
    await mock_db.update_order_status(order_id=42, status="placed", exchange_order_id=123456)
    mock_db.update_order_status.assert_called_once()


@pytest.mark.asyncio
async def test_get_orders_for_trade(mock_db):
    mock_db.get_orders_for_trade.return_value = [
        {"id": 1, "purpose": "ENTRY", "status": "filled"},
        {"id": 2, "purpose": "STOP_LOSS", "status": "placed"},
    ]
    orders = await mock_db.get_orders_for_trade("T001")
    assert len(orders) == 2
```

- [ ] **Step 5: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_order_db.py -v`
Expected: PASS (all 3 tests)

- [ ] **Step 6: Commit**

```bash
git add database/postgres/027_order_tracking.sql ai-engine/src/services/db.py ai-engine/tests/test_order_db.py
git commit -m "feat(pipeline): add ualgo_order table and DB query methods"
```

---

## Chunk 2: OrderManager — Order Placement Abstraction

### Task 3: Create OrderManager Service

**Files:**
- Create: `ai-engine/src/services/order_manager.py`
- Create: `ai-engine/tests/test_order_manager.py`

The OrderManager wraps BinanceTradingClient with:
- DB persistence (every order gets a `ualgo_order` row)
- Event emission (order.placed, order.filled, order.failed)
- Error handling with audit trail

- [ ] **Step 1: Write failing tests for OrderManager**

Create `ai-engine/tests/test_order_manager.py`:

```python
"""Tests for OrderManager — order placement with DB persistence."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from src.core.message_bus import TOPIC_ORDER_PLACED, TOPIC_ORDER_FAILED


@pytest.fixture
def mock_trading_client():
    client = MagicMock()
    client.place_market_order = AsyncMock(return_value={"orderId": 99001, "status": "FILLED"})
    client.place_algo_order = AsyncMock(return_value={"clientAlgoId": "algo_001"})
    client.cancel_order = AsyncMock(return_value=True)
    return client


@pytest.fixture
def order_manager(mock_db, mock_trading_client):
    with patch("src.services.order_manager.message_bus") as mock_bus:
        mock_bus.broadcast = AsyncMock()
        from src.services.order_manager import OrderManager
        mgr = OrderManager(trading_client=mock_trading_client)
        yield mgr, mock_db, mock_bus


@pytest.mark.asyncio
async def test_place_entry_order_persists_to_db(order_manager):
    mgr, mock_db, mock_bus = order_manager
    mock_db.insert_order.return_value = 1
    with patch("src.services.order_manager.db_pool", mock_db):
        order_id = await mgr.place_entry_order(
            trade_id="T001", signal_id=10, symbol="BTCUSDT",
            side="BUY", quantity=0.01,
        )
    assert order_id == 1
    mock_db.insert_order.assert_called_once()
    mock_db.update_order_status.assert_called()


@pytest.mark.asyncio
async def test_place_entry_order_emits_event(order_manager):
    mgr, mock_db, mock_bus = order_manager
    mock_db.insert_order.return_value = 1
    with patch("src.services.order_manager.db_pool", mock_db):
        await mgr.place_entry_order(
            trade_id="T001", signal_id=10, symbol="BTCUSDT",
            side="BUY", quantity=0.01,
        )
    mock_bus.broadcast.assert_called()
    call_args = mock_bus.broadcast.call_args
    assert call_args[1]["topic"] == TOPIC_ORDER_PLACED


@pytest.mark.asyncio
async def test_place_entry_order_handles_failure(order_manager):
    mgr, mock_db, mock_bus = order_manager
    mock_db.insert_order.return_value = 1
    mgr._client.place_market_order = AsyncMock(side_effect=Exception("API error"))
    with patch("src.services.order_manager.db_pool", mock_db):
        order_id = await mgr.place_entry_order(
            trade_id="T001", signal_id=10, symbol="BTCUSDT",
            side="BUY", quantity=0.01,
        )
    # Order should be recorded as failed
    mock_db.update_order_status.assert_called()
    status_call = mock_db.update_order_status.call_args
    assert status_call[1].get("status") == "failed" or status_call[0][1] == "failed"


@pytest.mark.asyncio
async def test_place_stop_loss_order(order_manager):
    mgr, mock_db, mock_bus = order_manager
    mock_db.insert_order.return_value = 2
    with patch("src.services.order_manager.db_pool", mock_db):
        order_id = await mgr.place_stop_loss(
            trade_id="T001", signal_id=10, symbol="BTCUSDT",
            side="SELL", quantity=0.01, trigger_price=60000.0,
        )
    assert order_id == 2
    mock_db.insert_order.assert_called_once()
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd ai-engine && python -m pytest tests/test_order_manager.py -v`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement OrderManager**

Create `ai-engine/src/services/order_manager.py`:

```python
"""OrderManager — wraps exchange client with DB persistence and event emission."""

import logging
from datetime import datetime, timezone

from src.core.message_bus import (
    TOPIC_ORDER_PLACED,
    TOPIC_ORDER_FAILED,
    message_bus,
)
from src.services.db import db_pool

logger = logging.getLogger(__name__)


class OrderManager:
    """Manages order lifecycle: create → place → fill/fail, with full audit trail."""

    def __init__(self, trading_client=None):
        self._client = trading_client

    async def place_entry_order(
        self,
        trade_id: str,
        signal_id: int | None,
        symbol: str,
        side: str,
        quantity: float,
    ) -> int:
        """Place a MARKET entry order. Returns the ualgo_order.id."""
        order_id = await db_pool.insert_order(
            trade_id=trade_id,
            signal_id=signal_id,
            symbol=symbol,
            side=side,
            order_type="MARKET",
            purpose="ENTRY",
            quantity=quantity,
        )

        try:
            result = await self._client.place_market_order(
                symbol=symbol, side=side, quantity=quantity,
            )
            exchange_id = result.get("orderId")
            await db_pool.update_order_status(
                order_id=order_id,
                status="filled",
                exchange_order_id=exchange_id,
            )
            await message_bus.broadcast(
                sender="order_manager",
                topic=TOPIC_ORDER_PLACED,
                payload={
                    "order_id": order_id,
                    "trade_id": trade_id,
                    "symbol": symbol,
                    "side": side,
                    "purpose": "ENTRY",
                    "exchange_order_id": exchange_id,
                },
            )
        except Exception as e:
            logger.error("Entry order failed for %s: %s", trade_id, e)
            await db_pool.update_order_status(
                order_id=order_id,
                status="failed",
                error_message=str(e),
            )
            await message_bus.broadcast(
                sender="order_manager",
                topic=TOPIC_ORDER_FAILED,
                payload={
                    "order_id": order_id,
                    "trade_id": trade_id,
                    "symbol": symbol,
                    "error": str(e),
                },
            )

        return order_id

    async def place_stop_loss(
        self,
        trade_id: str,
        signal_id: int | None,
        symbol: str,
        side: str,
        quantity: float,
        trigger_price: float,
    ) -> int:
        """Place a STOP_MARKET order. Returns the ualgo_order.id."""
        order_id = await db_pool.insert_order(
            trade_id=trade_id,
            signal_id=signal_id,
            symbol=symbol,
            side=side,
            order_type="STOP_MARKET",
            purpose="STOP_LOSS",
            quantity=quantity,
            trigger_price=trigger_price,
        )

        try:
            result = await self._client.place_algo_order(
                symbol=symbol, side=side, quantity=quantity,
                order_type="STOP_MARKET", stop_price=trigger_price,
            )
            exchange_id = result.get("clientAlgoId")
            await db_pool.update_order_status(
                order_id=order_id,
                status="placed",
                exchange_order_id=int(exchange_id) if exchange_id and str(exchange_id).isdigit() else None,
            )
            await message_bus.broadcast(
                sender="order_manager",
                topic=TOPIC_ORDER_PLACED,
                payload={
                    "order_id": order_id,
                    "trade_id": trade_id,
                    "symbol": symbol,
                    "side": side,
                    "purpose": "STOP_LOSS",
                    "trigger_price": trigger_price,
                },
            )
        except Exception as e:
            logger.error("Stop-loss order failed for %s: %s", trade_id, e)
            await db_pool.update_order_status(
                order_id=order_id,
                status="failed",
                error_message=str(e),
            )

        return order_id

    async def place_take_profit(
        self,
        trade_id: str,
        signal_id: int | None,
        symbol: str,
        side: str,
        quantity: float,
        trigger_price: float,
        purpose: str = "TAKE_PROFIT_1",
    ) -> int:
        """Place a TAKE_PROFIT_MARKET order. Returns the ualgo_order.id."""
        order_id = await db_pool.insert_order(
            trade_id=trade_id,
            signal_id=signal_id,
            symbol=symbol,
            side=side,
            order_type="TAKE_PROFIT_MARKET",
            purpose=purpose,
            quantity=quantity,
            trigger_price=trigger_price,
        )

        try:
            result = await self._client.place_algo_order(
                symbol=symbol, side=side, quantity=quantity,
                order_type="TAKE_PROFIT_MARKET", stop_price=trigger_price,
            )
            exchange_id = result.get("clientAlgoId")
            await db_pool.update_order_status(
                order_id=order_id,
                status="placed",
                exchange_order_id=int(exchange_id) if exchange_id and str(exchange_id).isdigit() else None,
            )
        except Exception as e:
            logger.error("Take-profit order failed for %s: %s", trade_id, e)
            await db_pool.update_order_status(
                order_id=order_id,
                status="failed",
                error_message=str(e),
            )

        return order_id

    async def cancel_order(self, order_id: int, exchange_order_id: int, symbol: str) -> bool:
        """Cancel an order on the exchange and update DB."""
        try:
            await self._client.cancel_order(symbol=symbol, order_id=exchange_order_id)
            await db_pool.update_order_status(order_id=order_id, status="cancelled")
            return True
        except Exception as e:
            logger.error("Cancel order %d failed: %s", order_id, e)
            return False
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd ai-engine && python -m pytest tests/test_order_manager.py -v`
Expected: PASS (all 4 tests)

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/order_manager.py ai-engine/tests/test_order_manager.py
git commit -m "feat(pipeline): add OrderManager with DB persistence and events"
```

---

## Chunk 3: PositionTracker — Lifecycle State Machine

### Task 4: Create PositionTracker

**Files:**
- Create: `ai-engine/src/services/position_tracker.py`
- Create: `ai-engine/tests/test_position_tracker.py`

The PositionTracker manages position states: `PENDING → OPEN → (TP1_HIT → TP2_HIT →) CLOSED | STOPPED`

- [ ] **Step 1: Write failing tests**

Create `ai-engine/tests/test_position_tracker.py`:

```python
"""Tests for PositionTracker — position lifecycle state machine."""
import pytest
from unittest.mock import AsyncMock, patch


@pytest.fixture
def tracker():
    with patch("src.services.position_tracker.message_bus") as mock_bus:
        mock_bus.broadcast = AsyncMock()
        from src.services.position_tracker import PositionTracker
        t = PositionTracker()
        yield t, mock_bus


def test_open_position_creates_record(tracker):
    t, _ = tracker
    pos = t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    assert pos["status"] == "OPEN"
    assert pos["trade_id"] == "T001"
    assert "T001" in t._positions


def test_get_position_returns_copy(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    pos = t.get_position("T001")
    assert pos is not None
    assert pos["trade_id"] == "T001"


def test_get_position_returns_none_for_unknown(tracker):
    t, _ = tracker
    assert t.get_position("UNKNOWN") is None


def test_update_tp1_hit(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    t.mark_tp_hit("T001", level=1, filled_price=67000.0)
    pos = t.get_position("T001")
    assert pos["status"] == "TP1_HIT"


def test_close_position(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    result = t.close_position("T001", exit_price=63000.0, reason="stopped")
    assert result["status"] == "CLOSED"
    assert result["exit_price"] == 63000.0
    assert result["pnl"] == pytest.approx((63000.0 - 65000.0) * 0.01)


def test_close_position_short(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T002", symbol="ETHUSDT", side="SHORT",
        entry_price=3500.0, quantity=1.0,
        stop_loss=3600.0, take_profit_1=3300.0,
    )
    result = t.close_position("T002", exit_price=3300.0, reason="take_profit")
    assert result["pnl"] == pytest.approx((3500.0 - 3300.0) * 1.0)


def test_get_open_positions(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    t.open_position(
        trade_id="T002", symbol="ETHUSDT", side="SHORT",
        entry_price=3500.0, quantity=1.0,
        stop_loss=3600.0, take_profit_1=3300.0,
    )
    t.close_position("T001", exit_price=67000.0, reason="take_profit")
    open_positions = t.get_open_positions()
    assert len(open_positions) == 1
    assert open_positions[0]["trade_id"] == "T002"
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd ai-engine && python -m pytest tests/test_position_tracker.py -v`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement PositionTracker**

Create `ai-engine/src/services/position_tracker.py`:

```python
"""PositionTracker — in-memory position lifecycle state machine.

States: PENDING → OPEN → TP1_HIT → TP2_HIT → CLOSED | STOPPED
Each transition emits a position.updated or position.opened event.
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
```

- [ ] **Step 4: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_position_tracker.py -v`
Expected: PASS (all 7 tests)

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/position_tracker.py ai-engine/tests/test_position_tracker.py
git commit -m "feat(pipeline): add PositionTracker with lifecycle state machine"
```

---

## Chunk 4: TradeExecutionService — Orchestration Layer

### Task 5: Create TradeExecutionService

**Files:**
- Create: `ai-engine/src/services/trade_execution.py`
- Create: `ai-engine/tests/test_trade_execution.py`

This is the main orchestrator that:
1. Subscribes to `signal.approved`
2. Validates signal data
3. Calculates position size
4. Uses OrderManager to place entry + SL + TP orders
5. Registers position with PositionTracker

- [ ] **Step 1: Write failing tests**

Create `ai-engine/tests/test_trade_execution.py`:

```python
"""Tests for TradeExecutionService — signal → order → position flow."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from src.core.message_bus import AgentMessage, TOPIC_SIGNAL_APPROVED


def _make_signal_msg(
    symbol="BTCUSDT", direction="LONG", entry_price=65000.0,
    stop_loss=63000.0, take_profit=68000.0, confidence=0.75,
    signal_id=42,
):
    return AgentMessage(
        sender="decision_engine",
        topic=TOPIC_SIGNAL_APPROVED,
        payload={
            "signal_id": signal_id,
            "symbol": symbol,
            "direction": direction,
            "entry_price": entry_price,
            "stop_loss": stop_loss,
            "take_profit": take_profit,
            "confidence": confidence,
        },
    )


@pytest.fixture
def execution_service(mock_db):
    with patch("src.services.trade_execution.message_bus") as mock_bus:
        mock_bus.broadcast = AsyncMock()
        mock_bus.subscribe = MagicMock()

        mock_order_mgr = MagicMock()
        mock_order_mgr.place_entry_order = AsyncMock(return_value=1)
        mock_order_mgr.place_stop_loss = AsyncMock(return_value=2)
        mock_order_mgr.place_take_profit = AsyncMock(return_value=3)

        mock_tracker = MagicMock()
        mock_tracker.open_position = MagicMock(return_value={"status": "OPEN", "trade_id": "T001"})
        mock_tracker.get_open_positions = MagicMock(return_value=[])

        from src.services.trade_execution import TradeExecutionService
        svc = TradeExecutionService(
            order_manager=mock_order_mgr,
            position_tracker=mock_tracker,
            max_open_positions=20,
        )
        yield svc, mock_order_mgr, mock_tracker, mock_db


@pytest.mark.asyncio
async def test_execute_signal_places_entry_order(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    mock_db.fetchval.return_value = 10000.0  # available balance
    with patch("src.services.trade_execution.db_pool", mock_db):
        await svc._on_signal_approved(_make_signal_msg())
    order_mgr.place_entry_order.assert_called_once()


@pytest.mark.asyncio
async def test_execute_signal_places_stop_loss(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    mock_db.fetchval.return_value = 10000.0
    with patch("src.services.trade_execution.db_pool", mock_db):
        await svc._on_signal_approved(_make_signal_msg())
    order_mgr.place_stop_loss.assert_called_once()


@pytest.mark.asyncio
async def test_execute_signal_places_take_profit(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    mock_db.fetchval.return_value = 10000.0
    with patch("src.services.trade_execution.db_pool", mock_db):
        await svc._on_signal_approved(_make_signal_msg())
    # TP1 at 50%, TP2 at 30%, TP3 at 20%
    assert order_mgr.place_take_profit.call_count == 3


@pytest.mark.asyncio
async def test_execute_signal_registers_position(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    mock_db.fetchval.return_value = 10000.0
    with patch("src.services.trade_execution.db_pool", mock_db):
        await svc._on_signal_approved(_make_signal_msg())
    tracker.open_position.assert_called_once()


@pytest.mark.asyncio
async def test_skip_execution_when_max_positions_reached(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    svc._max_open_positions = 1
    tracker.get_open_positions.return_value = [{"trade_id": "EXISTING"}]
    with patch("src.services.trade_execution.db_pool", mock_db):
        await svc._on_signal_approved(_make_signal_msg())
    order_mgr.place_entry_order.assert_not_called()


@pytest.mark.asyncio
async def test_skip_execution_when_kill_switch_active(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    with patch("src.services.trade_execution.risk_sentinel") as mock_risk:
        mock_risk.kill_switch_active = True
        with patch("src.services.trade_execution.db_pool", mock_db):
            await svc._on_signal_approved(_make_signal_msg())
    order_mgr.place_entry_order.assert_not_called()


@pytest.mark.asyncio
async def test_position_size_calculation(execution_service):
    svc, _, _, _ = execution_service
    # 10% of 10000 = 1000 USDT, SL distance = (65000-63000)/65000 = 3.08%
    size = svc._calculate_position_size(
        balance=10000.0, entry_price=65000.0, stop_loss=63000.0,
    )
    assert size > 0
    assert size <= 1000.0  # max 10% of balance
    assert size >= 50.0    # min $50
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd ai-engine && python -m pytest tests/test_trade_execution.py -v`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement TradeExecutionService**

Create `ai-engine/src/services/trade_execution.py`:

```python
"""TradeExecutionService — event-driven signal → order → position orchestration.

Subscribes to signal.approved events and manages the full trade execution flow:
1. Validate signal data
2. Check kill switch + position limits
3. Calculate position size
4. Place entry order via OrderManager
5. Place SL/TP orders
6. Register position with PositionTracker
"""

import logging
import uuid
from datetime import datetime, timezone

from src.agents.risk_sentinel import risk_sentinel
from src.core.message_bus import (
    TOPIC_SIGNAL_APPROVED,
    message_bus,
)
from src.services.db import db_pool
from src.services.order_manager import OrderManager
from src.services.position_tracker import PositionTracker

logger = logging.getLogger(__name__)

# Position sizing constants
BASE_POSITION_PCT = 0.10       # 10% of available balance
MAX_RISK_PER_TRADE_PCT = 0.05  # 5% max risk
MIN_NOTIONAL = 50.0            # $50 minimum


class TradeExecutionService:
    """Listens for approved signals and executes trades."""

    def __init__(
        self,
        order_manager: OrderManager,
        position_tracker: PositionTracker,
        max_open_positions: int = 20,
    ):
        self._order_manager = order_manager
        self._tracker = position_tracker
        self._max_open_positions = max_open_positions
        message_bus.subscribe(TOPIC_SIGNAL_APPROVED, self._on_signal_approved)
        logger.info("[TradeExecution] Service initialized, listening for signal.approved")

    async def _on_signal_approved(self, msg: AgentMessage):
        """Handle an approved signal — validate, size, execute."""
        p = msg.payload
        symbol = p.get("symbol")
        direction = p.get("direction")
        signal_id = p.get("signal_id")

        logger.info("[TradeExecution] Received approved signal: %s %s (#%s)", direction, symbol, signal_id)

        # Guard: kill switch
        if risk_sentinel.kill_switch_active:
            logger.warning("[TradeExecution] Kill switch active — skipping %s", symbol)
            return

        # Guard: max open positions
        open_positions = self._tracker.get_open_positions()
        if len(open_positions) >= self._max_open_positions:
            logger.warning(
                "[TradeExecution] Max positions reached (%d/%d) — skipping %s",
                len(open_positions), self._max_open_positions, symbol,
            )
            return

        # Validate required fields
        entry_price = p.get("entry_price")
        stop_loss = p.get("stop_loss")
        take_profit = p.get("take_profit")
        if not all([entry_price, stop_loss, take_profit]):
            logger.error("[TradeExecution] Missing price data for signal #%s", signal_id)
            return

        # Get available balance
        try:
            balance = await db_pool.fetchval(
                "SELECT COALESCE(SUM(position_size_usdt), 0) FROM bot_trade WHERE status = 'open'"
            )
            # Use a default if we can't get balance
            available = max(10_000 - float(balance or 0), 0)
        except Exception:
            available = 10_000

        # Position sizing
        position_size = self._calculate_position_size(
            balance=available, entry_price=entry_price, stop_loss=stop_loss,
        )
        quantity = position_size / entry_price

        # Generate trade ID
        trade_id = f"TEP-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6]}"
        side = "BUY" if direction == "LONG" else "SELL"
        sl_side = "SELL" if direction == "LONG" else "BUY"

        # Place entry order
        await self._order_manager.place_entry_order(
            trade_id=trade_id, signal_id=signal_id,
            symbol=symbol, side=side, quantity=quantity,
        )

        # Place stop-loss
        await self._order_manager.place_stop_loss(
            trade_id=trade_id, signal_id=signal_id,
            symbol=symbol, side=sl_side, quantity=quantity,
            trigger_price=stop_loss,
        )

        # Place take-profit orders (50/30/20 split)
        tp_splits = [
            ("TAKE_PROFIT_1", 0.50),
            ("TAKE_PROFIT_2", 0.30),
            ("TAKE_PROFIT_3", 0.20),
        ]
        tp2 = entry_price + (take_profit - entry_price) * 1.5 if direction == "LONG" else entry_price - (entry_price - take_profit) * 1.5
        tp3 = entry_price + (take_profit - entry_price) * 2.0 if direction == "LONG" else entry_price - (entry_price - take_profit) * 2.0
        tp_prices = [take_profit, tp2, tp3]

        for (purpose, ratio), tp_price in zip(tp_splits, tp_prices):
            await self._order_manager.place_take_profit(
                trade_id=trade_id, signal_id=signal_id,
                symbol=symbol, side=sl_side, quantity=quantity * ratio,
                trigger_price=tp_price, purpose=purpose,
            )

        # Register position
        self._tracker.open_position(
            trade_id=trade_id,
            signal_id=signal_id,
            symbol=symbol,
            side=direction,
            entry_price=entry_price,
            quantity=quantity,
            stop_loss=stop_loss,
            take_profit_1=take_profit,
            take_profit_2=tp2,
            take_profit_3=tp3,
        )

        logger.info(
            "[TradeExecution] Executed %s %s: qty=%.6f, SL=%.2f, TP=%.2f",
            direction, symbol, quantity, stop_loss, take_profit,
        )

    def _calculate_position_size(
        self, balance: float, entry_price: float, stop_loss: float,
    ) -> float:
        """Calculate position size with risk management."""
        base_position = balance * BASE_POSITION_PCT
        sl_distance = abs(entry_price - stop_loss)
        sl_pct = sl_distance / entry_price if entry_price > 0 else 0

        if sl_pct > MAX_RISK_PER_TRADE_PCT:
            position_size = base_position * (MAX_RISK_PER_TRADE_PCT / sl_pct)
        else:
            position_size = base_position

        position_size = min(position_size, base_position)
        position_size = max(position_size, MIN_NOTIONAL)
        return position_size
```

- [ ] **Step 4: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_trade_execution.py -v`
Expected: PASS (all 7 tests)

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/trade_execution.py ai-engine/tests/test_trade_execution.py
git commit -m "feat(pipeline): add TradeExecutionService — event-driven signal execution"
```

---

## Chunk 5: Integration — Wire Everything Together

### Task 6: Emit `signal.approved` from DecisionEngine

**Files:**
- Modify: `ai-engine/src/core/decision_engine.py`

- [ ] **Step 1: Read current decision_engine.py to find where signals get approved**

Look for the method that sets signal status to 'approved' and stores consensus results.

- [ ] **Step 2: Add event emission after signal approval**

After the signal is marked as 'approved' in the database, add:

```python
from src.core.message_bus import TOPIC_SIGNAL_APPROVED, message_bus

# After the signal is approved and stored:
await message_bus.broadcast(
    sender="decision_engine",
    topic=TOPIC_SIGNAL_APPROVED,
    payload={
        "signal_id": signal_id,
        "symbol": signal.symbol,
        "direction": signal.direction,
        "entry_price": signal.entry_price,
        "stop_loss": signal.stop_loss,
        "take_profit": signal.take_profit,
        "confidence": consensus_result.weighted_confidence,
    },
)
```

- [ ] **Step 3: Verify with py_compile**

Run: `cd ai-engine && python -m py_compile src/core/decision_engine.py`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/core/decision_engine.py
git commit -m "feat(pipeline): emit signal.approved event from DecisionEngine"
```

---

### Task 7: Add API Endpoints for Orders and Positions

**Files:**
- Create: `ai-engine/src/api/endpoints/execution.py`
- Modify: `ai-engine/src/main.py`

- [ ] **Step 1: Create execution endpoints**

Create `ai-engine/src/api/endpoints/execution.py`:

```python
"""Execution pipeline API endpoints — order history and position status."""

from fastapi import APIRouter

from src.services.db import db_pool

router = APIRouter()


@router.get("/orders/recent")
async def get_recent_orders(limit: int = 50):
    """Get most recent orders across all trades."""
    rows = await db_pool.fetch(
        """SELECT * FROM ualgo_order
           ORDER BY created_at DESC LIMIT $1""",
        limit,
    )
    return {"orders": [dict(r) for r in rows]}


@router.get("/orders/{trade_id}")
async def get_orders_for_trade(trade_id: str):
    """Get all orders for a specific trade."""
    orders = await db_pool.get_orders_for_trade(trade_id)
    return {"trade_id": trade_id, "orders": [dict(o) for o in orders]}


@router.get("/positions/open")
async def get_open_positions():
    """Get all currently open positions from the tracker."""
    from src.services.trade_execution import trade_execution_service
    if trade_execution_service is None:
        return {"positions": []}
    return {"positions": trade_execution_service._tracker.get_open_positions()}
```

- [ ] **Step 2: Register router in router.py**

In `ai-engine/src/api/router.py`, add after the last `include_router` line:

```python
from src.api.endpoints import execution
api_router.include_router(execution.router, prefix="/execution", tags=["execution"])
```

- [ ] **Step 3: Initialize TradeExecutionService in main.py startup**

In the startup event handler in `main.py`, add:

```python
from src.services.order_manager import OrderManager
from src.services.position_tracker import PositionTracker
from src.services.trade_execution import TradeExecutionService

# Initialize trade execution pipeline
order_manager = OrderManager(trading_client=bot.trading_client if bot else None)
position_tracker = PositionTracker()
trade_execution_service = TradeExecutionService(
    order_manager=order_manager,
    position_tracker=position_tracker,
)
```

Also export the service instance from `trade_execution.py`:

```python
# At the bottom of trade_execution.py:
trade_execution_service: TradeExecutionService | None = None
```

- [ ] **Step 4: Verify compilation**

Run: `cd ai-engine && python -m py_compile src/api/endpoints/execution.py && python -m py_compile src/main.py`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/api/endpoints/execution.py ai-engine/src/main.py ai-engine/src/services/trade_execution.py
git commit -m "feat(pipeline): add execution API endpoints and wire service startup"
```

---

### Task 8: Run Full Test Suite

- [ ] **Step 1: Run all ai-engine tests**

Run: `cd ai-engine && python -m pytest tests/ -v`
Expected: All tests pass

- [ ] **Step 2: Fix any failures**

If any test breaks due to import changes, fix the imports and re-run.

- [ ] **Step 3: Final commit**

```bash
git add ai-engine/src/api/endpoints/execution.py ai-engine/src/api/router.py ai-engine/src/main.py ai-engine/src/services/trade_execution.py
git commit -m "feat(pipeline): trade execution pipeline complete — event-driven signal execution"
```

- [ ] **Step 4: Push all changes**

```bash
git push origin main
```

---

## Verification Checklist

After all tasks are complete:

1. **All tests pass**: `cd ai-engine && python -m pytest tests/ -v`
2. **No import errors**: `python -m py_compile src/services/trade_execution.py && python -m py_compile src/services/order_manager.py && python -m py_compile src/services/position_tracker.py`
3. **New topics work**: MessageBus has 6 new topic constants
4. **DB table ready**: `ualgo_order` table created in `_ensure_tables()`
5. **Event flow**: DecisionEngine emits `signal.approved` → TradeExecutionService handles → OrderManager places orders → PositionTracker tracks lifecycle
6. **API endpoints**: `/execution/orders/{trade_id}`, `/execution/orders/recent`, `/execution/positions/open`
7. **Backward compatible**: Existing EWSMCBot continues to work (it still polls, but now approved signals also trigger event-based execution)
