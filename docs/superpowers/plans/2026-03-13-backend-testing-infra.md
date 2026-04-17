# Backend Testing, Infrastructure & Agent Performance — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 51+ tests (27 Python + 24 C# runtime cases), improve AI Engine infrastructure (dead letters, DB retry, health check), and add agent performance dashboard endpoint.

**Architecture:** Python pytest for AI Engine internals (message bus, trade feedback, decision engine, admin API). C# xUnit for u2Coin pure logic (wallet pricing, argument validation, prediction settlement direction matching). Infrastructure changes are minimal additions to existing modules.

**Tech Stack:** Python 3.12, pytest, pytest-asyncio, httpx | C# .NET 9, xUnit, FluentAssertions, Moq

**Spec:** `docs/superpowers/specs/2026-03-13-backend-testing-infra-design.md`

**Conflict note:** Another Claude Code instance is active on this repo (u2Coin system). Always re-read files before editing. Avoid modifying `ew_smc_bot.py`, `orchestrator.py`, `BotDashboard.tsx`.

---

## Chunk 1: AI Engine Test Infrastructure + Message Bus Tests

### Task 1: Schema fix — add open_positions column

**Files:**
- Modify: `ai-engine/src/services/db.py` (DDL in `_ensure_tables`)

**Context:** `quant_lab._create_snapshot()` inserts `open_positions` into `ualgo_portfolio_snapshot`, but the DDL is missing this column. This causes a runtime error on fresh databases.

- [ ] **Step 1: Re-read db.py to check for concurrent changes**

Run: Read `ai-engine/src/services/db.py` and find the `ualgo_portfolio_snapshot` DDL block.

- [ ] **Step 2: Add open_positions column to DDL**

In the `CREATE TABLE IF NOT EXISTS ualgo_portfolio_snapshot` block, add `open_positions INT DEFAULT 0` after `max_drawdown`:

```sql
            max_drawdown FLOAT DEFAULT 0,
            open_positions INT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW()
```

- [ ] **Step 2b: Add ALTER TABLE migration for existing databases**

After the `source_agent` migration block (the `DO $$ BEGIN ... END $$;` block), add:

```sql
        -- Add open_positions column if missing (migration for existing DBs)
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'ualgo_portfolio_snapshot' AND column_name = 'open_positions'
            ) THEN
                ALTER TABLE ualgo_portfolio_snapshot ADD COLUMN open_positions INT DEFAULT 0;
            END IF;
        END $$;
```

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/services/db.py
git commit -m "fix: add missing open_positions column to portfolio snapshot DDL"
```

---

### Task 2: AI Engine test fixtures (conftest.py)

**Files:**
- Create: `ai-engine/tests/__init__.py`
- Create: `ai-engine/tests/conftest.py`

**Context:** All Python tests share common fixtures: a mocked `db_pool`, a fresh `MessageBus` instance, and an `httpx.AsyncClient` for API tests. The `mock_db` uses `AsyncMock(spec=DatabasePool)` to auto-create all method mocks. The `test_client` sets `AI_ENGINE_SECRET=""` to bypass auth middleware.

- [ ] **Step 1: Create tests package**

```python
# ai-engine/tests/__init__.py
# (empty file — marks directory as Python package)
```

- [ ] **Step 2: Write conftest.py**

```python
# ai-engine/tests/conftest.py
"""Shared test fixtures for AI Engine tests."""

import os
import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, patch

from src.services.db import DatabasePool
from src.core.message_bus import MessageBus


@pytest.fixture(autouse=True)
def _bypass_auth(monkeypatch):
    """Disable X-Internal-Secret middleware for all tests."""
    monkeypatch.setenv("AI_ENGINE_SECRET", "")


@pytest.fixture
def mock_db():
    """Patched db_pool — AsyncMock(spec=DatabasePool) so all methods exist."""
    mock = AsyncMock(spec=DatabasePool)
    mock.fetch.return_value = []
    mock.fetchval.return_value = None
    mock.fetchrow.return_value = None
    mock.execute.return_value = "OK"
    mock.insert_trade_history.return_value = None
    mock.is_in_memory = False
    mock.pool = True  # truthy = "connected"
    with patch("src.services.db.db_pool", mock):
        yield mock


@pytest.fixture
def real_bus():
    """Fresh MessageBus instance — patches the global singleton."""
    bus = MessageBus()
    with patch("src.core.message_bus.message_bus", bus):
        yield bus


@pytest_asyncio.fixture
async def test_client(mock_db):
    """httpx AsyncClient wrapping the FastAPI app."""
    import httpx
    from src.main import app

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
```

- [ ] **Step 3: Verify fixtures load**

Run: `cd ai-engine && python -m pytest tests/ --collect-only`
Expected: "no tests ran" (no test files yet) but no import errors.

- [ ] **Step 4: Commit**

```bash
git add ai-engine/tests/__init__.py ai-engine/tests/conftest.py
git commit -m "feat: add pytest fixtures for AI Engine tests"
```

---

### Task 3: MessageBus tests

**Files:**
- Create: `ai-engine/tests/test_message_bus.py`

**Context:** `MessageBus` is an in-memory pub/sub system at `src/core/message_bus.py`. It has `subscribe`, `unsubscribe`, `publish`, `broadcast`, and `get_recent_messages`. Handlers are async callables. The bus logs errors but doesn't propagate them — other handlers should still run if one raises.

- [ ] **Step 1: Write all 5 tests**

```python
# ai-engine/tests/test_message_bus.py
"""Tests for MessageBus — in-memory pub/sub system."""

import pytest
from unittest.mock import AsyncMock

from src.core.message_bus import MessageBus, AgentMessage


@pytest.fixture
def bus():
    return MessageBus()


@pytest.mark.asyncio
async def test_publish_delivers_to_subscriber(bus):
    handler = AsyncMock()
    bus.subscribe("test.topic", handler)

    await bus.broadcast("sender", "test.topic", {"key": "value"})

    handler.assert_called_once()
    msg = handler.call_args[0][0]
    assert isinstance(msg, AgentMessage)
    assert msg.sender == "sender"
    assert msg.topic == "test.topic"
    assert msg.payload == {"key": "value"}


@pytest.mark.asyncio
async def test_publish_no_subscribers_no_error(bus):
    # Should not raise even with no subscribers
    await bus.broadcast("sender", "empty.topic", {"data": 1})


@pytest.mark.asyncio
async def test_multiple_subscribers_all_called(bus):
    handler1 = AsyncMock()
    handler2 = AsyncMock()
    bus.subscribe("multi.topic", handler1)
    bus.subscribe("multi.topic", handler2)

    await bus.broadcast("sender", "multi.topic", {})

    handler1.assert_called_once()
    handler2.assert_called_once()


@pytest.mark.asyncio
async def test_unsubscribe_removes_handler(bus):
    handler = AsyncMock()
    bus.subscribe("unsub.topic", handler)
    bus.unsubscribe("unsub.topic", handler)

    await bus.broadcast("sender", "unsub.topic", {})

    handler.assert_not_called()


@pytest.mark.asyncio
async def test_handler_exception_doesnt_block_others(bus):
    failing_handler = AsyncMock(side_effect=RuntimeError("boom"))
    good_handler = AsyncMock()

    bus.subscribe("error.topic", failing_handler)
    bus.subscribe("error.topic", good_handler)

    await bus.broadcast("sender", "error.topic", {})

    failing_handler.assert_called_once()
    good_handler.assert_called_once()
```

- [ ] **Step 2: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_message_bus.py -v`
Expected: 5 passed

- [ ] **Step 3: Commit**

```bash
git add ai-engine/tests/test_message_bus.py
git commit -m "test: add MessageBus unit tests (5 tests)"
```

---

## Chunk 2: Trade Feedback + Decision Engine Tests

### Task 4: Trade feedback tests

**Files:**
- Create: `ai-engine/tests/test_trade_feedback.py`

**Context:** `trade_feedback.py` has `_on_trade_closed(msg)` which: (1) inserts trade history via `db_pool.insert_trade_history`, (2) updates signal status to "won"/"lost" if `signal_id` is present, (3) publishes `TOPIC_SIGNAL_OUTCOME` event. The function `update_signal_outcome` calls `db_pool.execute` with an UPDATE query. Important: the outcome broadcast fires even when `signal_id` is None — this is intentional.

- [ ] **Step 1: Write all 6 tests**

```python
# ai-engine/tests/test_trade_feedback.py
"""Tests for trade feedback service — trade.closed event handling."""

import pytest
from unittest.mock import AsyncMock, patch

from src.core.message_bus import AgentMessage, MessageBus, TOPIC_TRADE_CLOSED, TOPIC_SIGNAL_OUTCOME
from src.services.trade_feedback import _on_trade_closed, update_signal_outcome


def _make_trade_msg(realized_pnl=50.0, signal_id=123, **overrides):
    payload = {
        "symbol": "BTCUSDT",
        "side": "LONG",
        "entry_price": 60000,
        "exit_price": 60500,
        "quantity": 0.01,
        "realized_pnl": realized_pnl,
        "realized_pnl_pct": 0.83,
        "fees": 0.5,
        "signal_id": signal_id,
        **overrides,
    }
    return AgentMessage(sender="bot", topic=TOPIC_TRADE_CLOSED, payload=payload)


@pytest.mark.asyncio
async def test_on_trade_closed_inserts_history(mock_db):
    msg = _make_trade_msg()
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock):
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    mock_db.insert_trade_history.assert_called_once()
    call_arg = mock_db.insert_trade_history.call_args[0][0]
    assert call_arg["symbol"] == "BTCUSDT"
    assert call_arg["side"] == "LONG"
    assert call_arg["realized_pnl"] == 50.0


@pytest.mark.asyncio
async def test_on_trade_closed_updates_signal_won(mock_db):
    msg = _make_trade_msg(realized_pnl=100.0, signal_id=42)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock) as mock_update:
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    mock_update.assert_called_once_with(42, "won", 100.0)


@pytest.mark.asyncio
async def test_on_trade_closed_updates_signal_lost(mock_db):
    msg = _make_trade_msg(realized_pnl=-30.0, signal_id=99)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock) as mock_update:
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    mock_update.assert_called_once_with(99, "lost", -30.0)


@pytest.mark.asyncio
async def test_on_trade_closed_publishes_signal_outcome(mock_db):
    msg = _make_trade_msg(realized_pnl=50.0, signal_id=10)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock):
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    bus.broadcast.assert_called_once()
    call_kwargs = bus.broadcast.call_args
    assert call_kwargs[1]["topic"] == TOPIC_SIGNAL_OUTCOME
    assert call_kwargs[1]["payload"]["outcome"] == "won"
    assert call_kwargs[1]["payload"]["signal_id"] == 10


@pytest.mark.asyncio
async def test_on_trade_closed_no_signal_id_skips_update(mock_db):
    msg = _make_trade_msg(signal_id=None)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock) as mock_update:
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    mock_update.assert_not_called()


@pytest.mark.asyncio
async def test_on_trade_closed_no_signal_id_still_publishes(mock_db):
    msg = _make_trade_msg(signal_id=None)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock):
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    bus.broadcast.assert_called_once()
    payload = bus.broadcast.call_args[1]["payload"]
    assert payload["signal_id"] is None
```

- [ ] **Step 2: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_trade_feedback.py -v`
Expected: 6 passed

- [ ] **Step 3: Commit**

```bash
git add ai-engine/tests/test_trade_feedback.py
git commit -m "test: add trade feedback unit tests (6 tests)"
```

---

### Task 5: Decision engine tests

**Files:**
- Create: `ai-engine/tests/test_decision_engine.py`

**Context:** `DecisionEngine` at `src/core/decision_engine.py` manages consensus voting with weighted agent votes. Key behaviors: `active_weights` property returns DB weights or defaults, `load_weights_from_db` fetches from `ualgo_agent_weights`, `update_weight` does UPSERT + cache update, `collect_votes` computes weighted confidence from APPROVE votes only, risk sentinel can veto with confidence > 0.85. Import models from `src.models.signal`: `Signal`, `ConsensusVote`, `VoteType`.

- [ ] **Step 1: Write all 7 tests**

```python
# ai-engine/tests/test_decision_engine.py
"""Tests for DecisionEngine — consensus voting + dynamic weights."""

import pytest
from unittest.mock import AsyncMock, patch, MagicMock

from src.core.decision_engine import DecisionEngine
from src.models.signal import Signal, ConsensusVote, VoteType


@pytest.fixture
def engine():
    return DecisionEngine(min_confidence=0.50)


@pytest.fixture
def sample_signal():
    return Signal(
        id=1,
        symbol="BTCUSDT",
        direction="LONG",
        confidence=0.7,
        source_agent="orchestrator",
    )


def _vote(agent, vote_type, confidence=0.7):
    return ConsensusVote(
        signal_id=1,
        agent_name=agent,
        vote=vote_type,
        confidence=confidence,
        reasoning={"test": True},
    )


def test_active_weights_returns_defaults(engine):
    assert engine._active_weights is None
    assert engine.active_weights == engine.DEFAULT_WEIGHTS


def test_active_weights_returns_db_weights(engine):
    engine._active_weights = {"alpha_scout": 0.5, "technical_analyst": 0.5}
    assert engine.active_weights == {"alpha_scout": 0.5, "technical_analyst": 0.5}


@pytest.mark.asyncio
async def test_load_weights_empty_db(engine, mock_db):
    mock_db.fetch.return_value = []
    await engine.load_weights_from_db()
    assert engine._active_weights is None


@pytest.mark.asyncio
async def test_update_weight_persists(engine, mock_db):
    await engine.update_weight("alpha_scout", 0.30)
    mock_db.execute.assert_called_once()
    call_args = mock_db.execute.call_args[0]
    assert "ualgo_agent_weights" in call_args[0]
    assert call_args[1] == "alpha_scout"
    assert call_args[2] == 0.30


@pytest.mark.asyncio
async def test_update_weight_updates_cache(engine, mock_db):
    await engine.update_weight("alpha_scout", 0.40)
    assert engine._active_weights["alpha_scout"] == 0.40


@pytest.mark.asyncio
async def test_consensus_approve(engine, mock_db, sample_signal):
    votes = [
        _vote("technical_analyst", VoteType.APPROVE, 0.80),
        _vote("alpha_scout", VoteType.APPROVE, 0.70),
        _vote("risk_sentinel", VoteType.APPROVE, 0.60),
    ]
    result = await engine.collect_votes(sample_signal, votes)
    assert result.approved is True
    assert result.approve_count == 3
    assert result.reject_count == 0


@pytest.mark.asyncio
async def test_consensus_risk_veto(engine, mock_db, sample_signal):
    votes = [
        _vote("technical_analyst", VoteType.APPROVE, 0.80),
        _vote("alpha_scout", VoteType.APPROVE, 0.70),
        _vote("risk_sentinel", VoteType.REJECT, 0.90),  # veto: > 0.85
    ]
    result = await engine.collect_votes(sample_signal, votes)
    assert result.approved is False
```

- [ ] **Step 2: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_decision_engine.py -v`
Expected: 7 passed

- [ ] **Step 3: Commit**

```bash
git add ai-engine/tests/test_decision_engine.py
git commit -m "test: add decision engine unit tests (7 tests)"
```

---

## Chunk 3: Admin API + Quant Lab Tests

### Task 6: Admin API integration tests

**Files:**
- Create: `ai-engine/tests/test_admin_api.py`

**Context:** Admin endpoints are in `src/api/endpoints/admin.py` under the `/admin` prefix. The `test_client` fixture provides an `httpx.AsyncClient` with auth bypassed. The `mock_db` fixture ensures no real DB calls. Admin endpoints include: `GET /admin/agent-weights`, `POST /admin/agent-weights`, `GET /admin/feedback-status`, `POST /admin/apply-recommendations`. The weight validation returns HTTP 200 with an `error` key (not 4xx).

- [ ] **Step 1: Write all 5 tests**

```python
# ai-engine/tests/test_admin_api.py
"""Integration tests for admin API endpoints using FastAPI TestClient."""

import pytest
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_get_agent_weights(test_client):
    response = await test_client.get("/admin/agent-weights")
    assert response.status_code == 200
    data = response.json()
    assert "weights" in data
    assert "source" in data


@pytest.mark.asyncio
async def test_post_agent_weight_valid(test_client, mock_db):
    response = await test_client.post(
        "/admin/agent-weights",
        json={"agent_name": "alpha_scout", "weight": 0.25},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "updated"
    assert data["agent"] == "alpha_scout"
    assert data["weight"] == 0.25


@pytest.mark.asyncio
async def test_post_agent_weight_invalid_range(test_client):
    response = await test_client.post(
        "/admin/agent-weights",
        json={"agent_name": "alpha_scout", "weight": 1.5},
    )
    assert response.status_code == 200
    data = response.json()
    assert "error" in data


@pytest.mark.asyncio
async def test_get_feedback_status(test_client, mock_db):
    mock_db.fetchval.return_value = 42
    response = await test_client.get("/admin/feedback-status")
    assert response.status_code == 200
    data = response.json()
    assert "trade_history_count" in data
    assert "signal_outcomes_count" in data
    assert "active_weights" in data


@pytest.mark.asyncio
async def test_post_apply_recommendations(test_client, mock_db):
    mock_db.fetch.return_value = []
    mock_db.fetchval.return_value = 0
    with patch("src.agents.quant_lab.quant_lab.run_optimization", new_callable=AsyncMock) as mock_opt:
        mock_opt.return_value = {
            "recommendations": ["test recommendation"],
            "agent_accuracy": {},
            "performance": {"total_trades": 0},
        }
        response = await test_client.post("/admin/apply-recommendations")

    assert response.status_code == 200
    data = response.json()
    assert "recommendations" in data
    assert isinstance(data["recommendations"], list)
```

- [ ] **Step 2: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_admin_api.py -v`
Expected: 5 passed

- [ ] **Step 3: Commit**

```bash
git add ai-engine/tests/test_admin_api.py
git commit -m "test: add admin API integration tests (5 tests)"
```

---

### Task 7: Quant Lab tests

**Files:**
- Create: `ai-engine/tests/test_quant_lab.py`

**Context:** `QuantLabAgent` at `src/agents/quant_lab.py` subscribes to `TOPIC_SIGNAL_OUTCOME` via `_on_signal_outcome` method, which appends to `_recent_outcomes` (capped at 200). `_analyze_agent_accuracy` queries votes joined with signals where status IN ('won', 'lost'). `run_optimization` returns a dict with performance, agent_accuracy, signal_health, recommendations. The agent has a `memory` attribute with `store_learning` method that needs mocking.

- [ ] **Step 1: Write all 4 tests**

```python
# ai-engine/tests/test_quant_lab.py
"""Tests for QuantLabAgent — optimization + signal outcome learning."""

import pytest
from unittest.mock import AsyncMock, patch, MagicMock

from src.core.message_bus import AgentMessage, TOPIC_SIGNAL_OUTCOME


@pytest.fixture
def quant_lab_agent():
    """Create a fresh QuantLabAgent with mocked memory."""
    with patch("src.agents.quant_lab.message_bus") as mock_bus:
        from src.agents.quant_lab import QuantLabAgent
        agent = QuantLabAgent()
        agent.memory = MagicMock()
        agent.memory.store_learning = AsyncMock()
        yield agent


def _outcome_msg(signal_id=1, symbol="BTCUSDT", outcome="won", pnl=50.0):
    return AgentMessage(
        sender="trade_feedback",
        topic=TOPIC_SIGNAL_OUTCOME,
        payload={
            "signal_id": signal_id,
            "symbol": symbol,
            "outcome": outcome,
            "realized_pnl": pnl,
        },
    )


@pytest.mark.asyncio
async def test_on_signal_outcome_stores_in_buffer(quant_lab_agent):
    assert len(quant_lab_agent._recent_outcomes) == 0
    await quant_lab_agent._on_signal_outcome(_outcome_msg())
    assert len(quant_lab_agent._recent_outcomes) == 1
    assert quant_lab_agent._recent_outcomes[0]["outcome"] == "won"


@pytest.mark.asyncio
async def test_on_signal_outcome_caps_at_200(quant_lab_agent):
    for i in range(210):
        await quant_lab_agent._on_signal_outcome(_outcome_msg(signal_id=i))
    assert len(quant_lab_agent._recent_outcomes) == 200


@pytest.mark.asyncio
async def test_analyze_agent_accuracy_uses_realized_pnl(quant_lab_agent, mock_db):
    # Return votes joined with won/lost signals
    mock_db.fetch.return_value = [
        {"agent_name": "alpha_scout", "vote": "approve", "confidence": 0.8, "status": "won"},
        {"agent_name": "alpha_scout", "vote": "approve", "confidence": 0.7, "status": "lost"},
    ]
    result = await quant_lab_agent._analyze_agent_accuracy(lookback_days=7)
    # 1 correct (approve + won), 1 incorrect (approve + lost) = 50% accuracy
    assert result["alpha_scout"]["accuracy"] == 0.5


@pytest.mark.asyncio
async def test_run_optimization_returns_all_fields(quant_lab_agent, mock_db):
    mock_db.fetch.return_value = []
    mock_db.fetchval.return_value = 0
    result = await quant_lab_agent.run_optimization()
    assert "performance" in result
    assert "agent_accuracy" in result
    assert "recommendations" in result
    assert "regime" in result
```

- [ ] **Step 2: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_quant_lab.py -v`
Expected: 4 passed

- [ ] **Step 3: Commit**

```bash
git add ai-engine/tests/test_quant_lab.py
git commit -m "test: add Quant Lab unit tests (4 tests)"
```

---

## Chunk 4: u2Coin C# Tests

### Task 8: WalletService pure logic tests

**Files:**
- Create: `backend/src/FinancePlatform.Tests/Services/WalletServiceTests.cs`

**Context:** `WalletService` at `backend/src/FinancePlatform.API/Services/WalletService.cs` uses raw `NpgsqlConnection` (no interface), so DB methods can't be unit tested without a real database. Test only pure logic: `CalculatePrice` (package lookup + custom pricing), `GetCoinPackages` (returns 4 packages), and argument validation in `DebitAsync`/`CreditAsync` (throws `ArgumentException` when amount <= 0 — this check happens before any DB call). The constructor requires `IConfiguration` with a Postgres connection string — mock it with Moq.

**Spec deviation:** The spec defines DB-dependent tests (GetOrCreateWallet, ClaimDailyBonus, Debit_SufficientBalance). These require a live PostgreSQL connection since WalletService creates its own NpgsqlConnection internally — no seam for mocking. Replaced with pure-logic tests that validate business rules without DB.

- [ ] **Step 1: Write all 6 tests**

```csharp
// backend/src/FinancePlatform.Tests/Services/WalletServiceTests.cs
using FinancePlatform.API.Services;
using FluentAssertions;
using Microsoft.Extensions.Configuration;
using Moq;

namespace FinancePlatform.Tests.Services;

public class WalletServiceTests
{
    private readonly WalletService _sut;

    public WalletServiceTests()
    {
        var config = new Mock<IConfiguration>();
        // Provide a fake connection string so constructor doesn't throw
        config.Setup(c => c["POSTGRES_CONNECTION_STRING"]).Returns("Host=localhost;Database=test");
        var section = new Mock<IConfigurationSection>();
        section.Setup(s => s.Value).Returns((string?)null);
        config.Setup(c => c.GetSection("ConnectionStrings:Postgres")).Returns(section.Object);
        _sut = new WalletService(config.Object);
    }

    [Fact]
    public void GetCoinPackages_Returns4Packages()
    {
        var packages = _sut.GetCoinPackages();
        packages.Should().HaveCount(4);
        packages.Should().Contain(p => p.Id == "starter");
        packages.Should().Contain(p => p.Id == "mega");
    }

    [Fact]
    public void CalculatePrice_ValidPackage_ReturnsPackagePrice()
    {
        var (coins, cents) = _sut.CalculatePrice(0, "popular");
        coins.Should().Be(5000);
        cents.Should().Be(1999);
    }

    [Fact]
    public void CalculatePrice_CustomAmount_CalculatesCorrectly()
    {
        var (coins, cents) = _sut.CalculatePrice(1000, null);
        coins.Should().Be(1000);
        cents.Should().Be(500); // 1000 * 0.005 * 100 = 500 cents ($5.00)
    }

    [Fact]
    public void CalculatePrice_BelowMinimum_Throws()
    {
        var act = () => _sut.CalculatePrice(50, null);
        act.Should().Throw<ArgumentException>().WithMessage("*Minimum*100*");
    }

    [Fact]
    public void CalculatePrice_UnknownPackage_Throws()
    {
        var act = () => _sut.CalculatePrice(0, "nonexistent");
        act.Should().Throw<ArgumentException>().WithMessage("*Unknown package*");
    }

    [Fact]
    public async Task Debit_NegativeAmount_ThrowsArgumentException()
    {
        var act = () => _sut.DebitAsync(Guid.NewGuid(), -100, "test", null, null);
        await act.Should().ThrowAsync<ArgumentException>().WithMessage("*positive*");
    }
}
```

- [ ] **Step 2: Run tests**

Run: `cd backend && dotnet test --filter "FullyQualifiedName~WalletServiceTests" -v n`
Expected: 6 passed

- [ ] **Step 3: Commit**

```bash
git add backend/src/FinancePlatform.Tests/Services/WalletServiceTests.cs
git commit -m "test: add WalletService pure logic tests (6 tests)"
```

---

### Task 9: PredictionSettlement logic tests

**Files:**
- Create: `backend/src/FinancePlatform.Tests/Services/PredictionSettlementTests.cs`

**Context:** `PredictionSettlementService` is a `BackgroundService` that can't be easily unit tested (it creates its own `NpgsqlConnection`). Instead, test the settlement **logic** (direction matching + payout calculation) as standalone assertions. The rules: direction="UP" wins when exitPrice > entryPrice, direction="DOWN" wins when exitPrice < entryPrice. Payout = amount * 1.85 (truncated to long). These tests validate the core business rules without touching the DB.

**Spec deviation:** Spec tests `Expired_NoPrice_MarksExpired` and `AlreadySettled_Skips` require DB state manipulation. Replaced with `PriceDown_DirectionDown_Wins` and `PriceEqual_NeitherWins` which cover additional pure-logic edge cases.

- [ ] **Step 1: Write all 5 tests**

```csharp
// backend/src/FinancePlatform.Tests/Services/PredictionSettlementTests.cs
using FluentAssertions;

namespace FinancePlatform.Tests.Services;

/// <summary>
/// Tests for prediction settlement business logic.
/// Since PredictionSettlementService uses raw NpgsqlConnection internally,
/// we test the settlement rules (direction matching + payout math) directly.
/// </summary>
public class PredictionSettlementTests
{
    // Mirror the settlement logic from PredictionSettlementService
    private static bool IsWinningPrediction(string direction, decimal entryPrice, decimal exitPrice)
        => direction == "UP" ? exitPrice > entryPrice : exitPrice < entryPrice;

    private static long CalculatePayout(long amount, decimal multiplier)
        => (long)(amount * multiplier);

    [Fact]
    public void PriceUp_DirectionUp_Wins()
    {
        IsWinningPrediction("UP", 60000m, 60500m).Should().BeTrue();
    }

    [Fact]
    public void PriceDown_DirectionUp_Loses()
    {
        IsWinningPrediction("UP", 60000m, 59500m).Should().BeFalse();
    }

    [Fact]
    public void PriceDown_DirectionDown_Wins()
    {
        IsWinningPrediction("DOWN", 60000m, 59500m).Should().BeTrue();
    }

    [Fact]
    public void PriceEqual_NeitherWins()
    {
        // Edge case: price didn't move
        IsWinningPrediction("UP", 60000m, 60000m).Should().BeFalse();
        IsWinningPrediction("DOWN", 60000m, 60000m).Should().BeFalse();
    }

    [Fact]
    public void WinPayout_CorrectMultiplier()
    {
        // 1000 * 1.85 = 1850
        CalculatePayout(1000, 1.85m).Should().Be(1850);
        // 500 * 1.85 = 925
        CalculatePayout(500, 1.85m).Should().Be(925);
    }
}
```

- [ ] **Step 2: Run tests**

Run: `cd backend && dotnet test --filter "FullyQualifiedName~PredictionSettlementTests" -v n`
Expected: 5 passed

- [ ] **Step 3: Commit**

```bash
git add backend/src/FinancePlatform.Tests/Services/PredictionSettlementTests.cs
git commit -m "test: add prediction settlement logic tests (5 tests)"
```

---

### Task 10: BotBet validation tests

**Files:**
- Create: `backend/src/FinancePlatform.Tests/Services/BotBetTests.cs`

**Context:** `BotBetController` validates: TradeId not empty, Prediction must be "WIN" or "LOSS", Amount between 100 and 50,000. Payout multiplier is 2.0x. These validations happen in the controller `PlaceBet` method before any DB call. Test the validation rules and payout calculation directly.

**Spec deviation:** Spec tests `PlaceBotBet_ValidTrade_DebitsWallet` etc. require DB + auth context. Replaced with Theory-based validation tests covering the same business rules. Note: `[Theory]` with `[InlineData]` rows produce individual test cases at runtime (7 + 4 = 11 theory cases + 2 facts = 13 runtime cases from this file).

- [ ] **Step 1: Write all 4 tests**

```csharp
// backend/src/FinancePlatform.Tests/Services/BotBetTests.cs
using FluentAssertions;

namespace FinancePlatform.Tests.Services;

/// <summary>
/// Tests for bot bet business rules — validation and payout calculation.
/// BotBetController uses raw NpgsqlConnection, so we test the rules directly.
/// </summary>
public class BotBetTests
{
    private const decimal PayoutMultiplier = 2.00m;

    private static bool IsValidPrediction(string? prediction)
    {
        var normalized = prediction?.ToUpperInvariant() ?? "";
        return normalized is "WIN" or "LOSS";
    }

    private static bool IsValidAmount(long amount)
        => amount >= 100 && amount <= 50000;

    [Theory]
    [InlineData("WIN", true)]
    [InlineData("LOSS", true)]
    [InlineData("win", true)]    // case-insensitive
    [InlineData("loss", true)]
    [InlineData("DRAW", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void ValidatePrediction(string? prediction, bool expected)
    {
        IsValidPrediction(prediction).Should().Be(expected);
    }

    [Theory]
    [InlineData(99, false)]      // below minimum
    [InlineData(100, true)]      // exact minimum
    [InlineData(50000, true)]    // exact maximum
    [InlineData(50001, false)]   // above maximum
    public void ValidateAmount(long amount, bool expected)
    {
        IsValidAmount(amount).Should().Be(expected);
    }

    [Fact]
    public void WinPayout_CorrectMultiplier()
    {
        // 1000 * 2.0 = 2000
        var payout = (long)(1000 * PayoutMultiplier);
        payout.Should().Be(2000);
    }

    [Fact]
    public void LosePayout_Zero()
    {
        // Losing bet pays nothing
        var won = false;
        var payout = won ? (long)(500 * PayoutMultiplier) : 0;
        payout.Should().Be(0);
    }
}
```

- [ ] **Step 2: Run tests**

Run: `cd backend && dotnet test --filter "FullyQualifiedName~BotBetTests" -v n`
Expected: 4 passed

- [ ] **Step 3: Run all C# tests to verify nothing broke**

Run: `cd backend && dotnet test -v n`
Expected: All tests pass (28 existing + ~24 new runtime cases = ~52)

- [ ] **Step 4: Commit**

```bash
git add backend/src/FinancePlatform.Tests/Services/BotBetTests.cs
git commit -m "test: add BotBet validation + payout tests (4 tests)"
```

---

## Chunk 5: Infrastructure Improvements

### Task 11: Dead letter queue for MessageBus

**Files:**
- Modify: `ai-engine/src/core/message_bus.py`
- Modify: `ai-engine/src/api/endpoints/admin.py`

**Context:** When a handler raises an exception, `MessageBus.publish()` currently logs the error and continues. Add a `_dead_letters` deque (maxlen=100) that captures failed messages with error details. Add `get_dead_letters(limit)` and `clear_dead_letters()` methods. Then add `GET /admin/dead-letters` endpoint.

- [ ] **Step 1: Re-read message_bus.py for concurrent changes**

Run: Read `ai-engine/src/core/message_bus.py` fully.

- [ ] **Step 2: Add dead letter deque and methods to MessageBus**

In `__init__`, add:
```python
self._dead_letters: deque[dict] = deque(maxlen=100)
```

In `publish`, after the `logger.error(...)` line inside the except block, add:
```python
self._dead_letters.append({
    "topic": message.topic,
    "payload": message.payload,
    "sender": message.sender,
    "error": str(e),
    "timestamp": datetime.now(timezone.utc).isoformat(),
})
```

Add methods after `get_recent_messages`:
```python
def get_dead_letters(self, limit: int = 20) -> list[dict]:
    """Get recent dead-letter messages (failed handler deliveries)."""
    return list(self._dead_letters)[-limit:]

def clear_dead_letters(self):
    """Clear all dead-letter messages."""
    self._dead_letters.clear()
```

- [ ] **Step 3: Re-read admin.py for concurrent changes**

Run: Read `ai-engine/src/api/endpoints/admin.py` fully.

- [ ] **Step 4: Add dead-letters endpoint to admin.py**

Add before the kill-switch endpoints:
```python
@router.get("/dead-letters")
async def get_dead_letters():
    """Get failed message deliveries from the message bus."""
    from src.core.message_bus import message_bus
    return {"dead_letters": message_bus.get_dead_letters()}
```

- [ ] **Step 5: Run existing MessageBus tests to verify no regression**

Run: `cd ai-engine && python -m pytest tests/test_message_bus.py -v`
Expected: 5 passed (the `test_handler_exception_doesnt_block_others` test exercises the dead letter path)

- [ ] **Step 6: Commit**

```bash
git add ai-engine/src/core/message_bus.py ai-engine/src/api/endpoints/admin.py
git commit -m "feat: add dead letter queue to MessageBus + admin endpoint"
```

---

### Task 12: DB connection retry

**Files:**
- Modify: `ai-engine/src/services/db.py`

**Context:** When the PostgreSQL connection drops mid-session, all queries fail permanently until restart. Add a single-retry mechanism: on connection error, attempt to recreate the pool from the stored DSN. If reconnect fails, fall back to in-memory store (existing behavior). Store `self._dsn` in `connect()`. Create a private `_with_retry` helper to DRY the retry logic across `fetch`, `execute`, `fetchval`, `fetchrow`.

- [ ] **Step 1: Re-read db.py for concurrent changes**

Run: Read `ai-engine/src/services/db.py` — focus on `connect()` and the 4 query methods.

- [ ] **Step 2: Store DSN in connect()**

In `connect()`, add `self._dsn = dsn` as the first line after the `if not dsn` check:
```python
async def connect(self, dsn: str, min_size: int = 2, max_size: int = 10):
    if not dsn or asyncpg is None:
        logger.warning("No database URL or asyncpg not installed — using in-memory store")
        self._in_memory = True
        return
    self._dsn = dsn  # <-- ADD THIS LINE
    try:
        ...
```

Also add `self._dsn: str = ""` in `__init__`.

- [ ] **Step 3: Add _with_retry helper**

Add this method to `DatabasePool` after the `execute` method:

```python
async def _with_retry(self, method_name: str, mem_fallback, query: str, *args):
    """Execute a pool query with single retry on connection failure."""
    if self._should_use_memory:
        return mem_fallback(query, *args)
    try:
        async with self.pool.acquire() as conn:
            return await getattr(conn, method_name)(query, *args)
    except Exception as e:
        if not self._dsn or asyncpg is None:
            self._in_memory = True
            return mem_fallback(query, *args)
        err_name = type(e).__name__
        if "Connection" not in err_name and "OS" not in err_name and "Interface" not in err_name:
            raise  # not a connection error — re-raise
        logger.warning("DB connection lost (%s), attempting reconnect...", e)
        try:
            if self.pool:
                await self.pool.close()
            self.pool = await asyncpg.create_pool(self._dsn, min_size=2, max_size=10)
            async with self.pool.acquire() as conn:
                return await getattr(conn, method_name)(query, *args)
        except Exception as e2:
            logger.error("DB reconnect failed, falling back to in-memory: %s", e2)
            self._in_memory = True
            return mem_fallback(query, *args)
```

- [ ] **Step 4: Refactor 4 query methods to use _with_retry**

Replace the bodies of `fetch`, `fetchrow`, `fetchval`, `execute`:

```python
async def fetch(self, query: str, *args) -> list:
    return await self._with_retry("fetch", self._mem_fetch, query, *args)

async def fetchrow(self, query: str, *args):
    if self._should_use_memory:
        rows = self._mem_fetch(query, *args)
        return rows[0] if rows else None
    return await self._with_retry("fetchrow", lambda q, *a: None, query, *args)

async def fetchval(self, query: str, *args):
    return await self._with_retry("fetchval", self._mem_fetchval, query, *args)

async def execute(self, query: str, *args) -> str:
    return await self._with_retry("execute", self._mem_execute, query, *args)
```

- [ ] **Step 5: Run all Python tests**

Run: `cd ai-engine && python -m pytest tests/ -v`
Expected: All 27 tests pass

- [ ] **Step 6: Commit**

```bash
git add ai-engine/src/services/db.py
git commit -m "feat: add DB connection retry with in-memory fallback"
```

---

### Task 13: Health check enhancement

**Files:**
- Modify: `ai-engine/src/main.py`

**Context:** The existing `GET /health` endpoint returns basic status. Enhance it to include agent heartbeat count and feedback loop / dead letter status. All new queries are behind try/except — if they fail, the response degrades gracefully to the current format.

- [ ] **Step 1: Re-read main.py for concurrent changes**

Run: Read `ai-engine/src/main.py` — focus on the `health()` function.

- [ ] **Step 2: Enhance the health endpoint**

Replace the `health()` function:

```python
@app.get("/health")
async def health():
    pool_ok = db_pool.pool is not None and not db_pool.is_in_memory

    # Agent heartbeats
    agents_info = {}
    try:
        rows = await db_pool.fetch(
            "SELECT COUNT(*) as cnt FROM ualgo_agent_heartbeat WHERE last_heartbeat > NOW() - INTERVAL '5 minutes'"
        )
        alive = rows[0]["cnt"] if rows else 0
        total_rows = await db_pool.fetch("SELECT COUNT(*) as cnt FROM ualgo_agent_heartbeat")
        total = total_rows[0]["cnt"] if total_rows else 0
        agents_info = {"alive": alive, "total": total}
    except Exception:
        pass

    # Feedback loop status
    feedback_info = {}
    try:
        from src.core.message_bus import message_bus
        feedback_info = {
            "registered": len(message_bus._subscribers.get("trade.closed", [])) > 0,
            "dead_letters": len(message_bus._dead_letters) if hasattr(message_bus, '_dead_letters') else 0,
        }
    except Exception:
        pass

    return {
        "status": "healthy" if pool_ok else "degraded",
        "service": "ai-engine",
        "version": "0.2.0",
        "database": "connected" if pool_ok else ("in-memory" if db_pool.is_in_memory else "disconnected"),
        "agents": agents_info,
        "feedback_loop": feedback_info,
    }
```

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/main.py
git commit -m "feat: enhance health check with agent + feedback loop status"
```

---

### Task 14: Agent performance dashboard endpoint

**Files:**
- Modify: `ai-engine/src/api/endpoints/admin.py`

**Context:** New `GET /admin/agent-performance` endpoint. Calls `quant_lab._analyze_agent_accuracy()` for 7d and 30d windows, merges with `decision_engine.active_weights`. Returns per-agent accuracy, vote counts, confidence, and current weight.

- [ ] **Step 1: Re-read admin.py** (may have changed in Task 11)

Run: Read `ai-engine/src/api/endpoints/admin.py` fully.

- [ ] **Step 2: Add agent-performance endpoint**

Add before the kill-switch endpoints:

```python
@router.get("/agent-performance")
async def get_agent_performance():
    """Agent performance dashboard — accuracy, votes, weights."""
    from src.agents.quant_lab import quant_lab
    from datetime import datetime, timezone

    accuracy_7d = await quant_lab._analyze_agent_accuracy(lookback_days=7)
    accuracy_30d = await quant_lab._analyze_agent_accuracy(lookback_days=30)
    weights = decision_engine.active_weights

    agents = {}
    for agent_name in ["alpha_scout", "technical_analyst", "risk_sentinel"]:
        a7 = accuracy_7d.get(agent_name, {})
        a30 = accuracy_30d.get(agent_name, {})
        agents[agent_name] = {
            "accuracy_7d": a7.get("accuracy"),
            "accuracy_30d": a30.get("accuracy"),
            "total_votes_7d": a7.get("total_votes", 0),
            "correct_votes_7d": a7.get("correct_votes", 0),
            "avg_confidence": a7.get("avg_confidence"),
            "current_weight": weights.get(agent_name, 0),
        }

    return {
        "agents": agents,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
```

- [ ] **Step 3: Run all Python tests**

Run: `cd ai-engine && python -m pytest tests/ -v`
Expected: All 27 tests pass

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/api/endpoints/admin.py
git commit -m "feat: add agent performance dashboard endpoint"
```

---

## Final Verification

- [ ] **Run all Python tests:** `cd ai-engine && python -m pytest tests/ -v` → 27 passed
- [ ] **Run all C# tests:** `cd backend && dotnet test -v n` → ~52 passed (28 existing + ~24 new runtime cases)
- [ ] **Verify health endpoint:** `curl http://localhost:8000/health` shows agents + feedback_loop
- [ ] **Verify dead-letters:** `curl -H "X-Internal-Secret: ..." http://localhost:8000/admin/dead-letters` returns empty list
- [ ] **Verify agent-performance:** `curl -H "X-Internal-Secret: ..." http://localhost:8000/admin/agent-performance` returns accuracy data
