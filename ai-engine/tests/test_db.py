"""Tests for db.py — InMemoryStore and DatabasePool in-memory mode."""
import pytest
import pytest_asyncio

from src.services.db import InMemoryStore, DatabasePool


# ---------------------------------------------------------------------------
# InMemoryStore tests (no mocks needed — pure in-memory)
# ---------------------------------------------------------------------------

@pytest.fixture
def store():
    return InMemoryStore()


@pytest.mark.asyncio
async def test_insert_signal_returns_incrementing_ids(store):
    id1 = await store.insert_signal(symbol="BTCUSDT", direction="LONG", confidence=0.8)
    id2 = await store.insert_signal(symbol="ETHUSDT", direction="SHORT", confidence=0.6)
    assert id1 == 1
    assert id2 == 2


@pytest.mark.asyncio
async def test_get_recent_signals_returns_all(store):
    await store.insert_signal(symbol="BTCUSDT", direction="LONG", confidence=0.8)
    await store.insert_signal(symbol="ETHUSDT", direction="SHORT", confidence=0.6)
    results = await store.get_recent_signals(limit=10)
    assert len(results) == 2


@pytest.mark.asyncio
async def test_get_recent_signals_filters_by_symbol(store):
    await store.insert_signal(symbol="BTCUSDT", direction="LONG", confidence=0.8)
    await store.insert_signal(symbol="ETHUSDT", direction="SHORT", confidence=0.6)
    results = await store.get_recent_signals(symbol="BTCUSDT")
    assert all(r["symbol"] == "BTCUSDT" for r in results)
    assert len(results) == 1


@pytest.mark.asyncio
async def test_get_recent_signals_filters_by_status(store):
    await store.insert_signal(symbol="BTCUSDT", direction="LONG", status="pending")
    await store.insert_signal(symbol="ETHUSDT", direction="SHORT", status="approved")
    results = await store.get_recent_signals(status="pending")
    assert all(r.get("status") == "pending" for r in results)
    assert len(results) == 1


@pytest.mark.asyncio
async def test_get_recent_signals_respects_limit(store):
    for i in range(5):
        await store.insert_signal(symbol="BTCUSDT", direction="LONG", confidence=0.5)
    results = await store.get_recent_signals(limit=3)
    assert len(results) == 3


@pytest.mark.asyncio
async def test_update_signal_status_updates_correct_signal(store):
    sig_id = await store.insert_signal(symbol="BTCUSDT", direction="LONG", status="pending")
    await store.update_signal_status(sig_id, "approved")
    results = await store.get_recent_signals()
    updated = next(r for r in results if r["id"] == sig_id)
    assert updated["status"] == "approved"


@pytest.mark.asyncio
async def test_insert_vote_stores_vote(store):
    await store.insert_vote(signal_id=1, agent_name="alpha_scout", vote="APPROVE", confidence=0.9)
    async with store._lock:
        assert len(store._votes) == 1
        assert store._votes[0]["agent_name"] == "alpha_scout"


@pytest.mark.asyncio
async def test_upsert_heartbeat_creates_heartbeat(store):
    await store.upsert_heartbeat("orchestrator", status="alive", active_tasks=2)
    hb = await store.get_heartbeat("orchestrator")
    assert hb is not None
    assert hb["agent_name"] == "orchestrator"
    assert hb["active_tasks"] == 2


@pytest.mark.asyncio
async def test_upsert_heartbeat_overwrites_existing(store):
    await store.upsert_heartbeat("orchestrator", status="alive", active_tasks=1)
    await store.upsert_heartbeat("orchestrator", status="alive", active_tasks=5)
    hb = await store.get_heartbeat("orchestrator")
    assert hb["active_tasks"] == 5


@pytest.mark.asyncio
async def test_get_heartbeat_returns_none_for_unknown_agent(store):
    result = await store.get_heartbeat("nonexistent_agent")
    assert result is None


@pytest.mark.asyncio
async def test_get_heartbeats_returns_all(store):
    await store.upsert_heartbeat("agent_a")
    await store.upsert_heartbeat("agent_b")
    heartbeats = await store.get_heartbeats()
    names = {h["agent_name"] for h in heartbeats}
    assert "agent_a" in names
    assert "agent_b" in names


@pytest.mark.asyncio
async def test_insert_memory_returns_incrementing_ids(store):
    id1 = await store.insert_memory(agent_name="alpha_scout", memory_type="trade", content={})
    id2 = await store.insert_memory(agent_name="alpha_scout", memory_type="trade", content={})
    assert id1 == 1
    assert id2 == 2


@pytest.mark.asyncio
async def test_get_memories_filters_by_agent_name(store):
    await store.insert_memory(agent_name="alpha_scout", memory_type="trade", content={})
    await store.insert_memory(agent_name="risk_sentinel", memory_type="risk", content={})
    results = await store.get_memories("alpha_scout")
    assert all(m["agent_name"] == "alpha_scout" for m in results)
    assert len(results) == 1


@pytest.mark.asyncio
async def test_get_memories_filters_by_memory_type(store):
    await store.insert_memory(agent_name="alpha_scout", memory_type="trade", content={})
    await store.insert_memory(agent_name="alpha_scout", memory_type="risk", content={})
    results = await store.get_memories("alpha_scout", memory_type="trade")
    assert all(m["memory_type"] == "trade" for m in results)
    assert len(results) == 1


@pytest.mark.asyncio
async def test_get_memories_filters_by_symbol(store):
    await store.insert_memory(agent_name="alpha_scout", memory_type="trade", symbol="BTCUSDT", content={})
    await store.insert_memory(agent_name="alpha_scout", memory_type="trade", symbol="ETHUSDT", content={})
    results = await store.get_memories("alpha_scout", symbol="BTCUSDT")
    assert all(m.get("symbol") == "BTCUSDT" for m in results)
    assert len(results) == 1


@pytest.mark.asyncio
async def test_get_memories_respects_limit(store):
    for i in range(5):
        await store.insert_memory(agent_name="alpha_scout", memory_type="trade", content={"i": i})
    results = await store.get_memories("alpha_scout", limit=2)
    assert len(results) == 2


# ---------------------------------------------------------------------------
# DatabasePool tests — in-memory mode only (no asyncpg needed)
# ---------------------------------------------------------------------------

@pytest.fixture
def db():
    """Fresh DatabasePool in in-memory mode with a clean in-memory store."""
    import src.services.db as db_module
    db_module._mem_store = db_module.InMemoryStore()
    pool = DatabasePool()
    pool._in_memory = True
    return pool


@pytest.mark.asyncio
async def test_connect_sets_in_memory_when_no_dsn(monkeypatch):
    pool = DatabasePool()
    await pool.connect("")
    assert pool._in_memory is True


@pytest.mark.asyncio
async def test_is_in_memory_true_when_pool_is_none():
    pool = DatabasePool()
    assert pool.pool is None
    assert pool.is_in_memory is True


@pytest.mark.asyncio
async def test_fetch_routes_to_mem_fetch_when_in_memory(db):
    # Should return empty list (no ualgo_signal rows yet)
    result = await db.fetch("SELECT * FROM ualgo_signal WHERE symbol = $1", "BTCUSDT")
    assert isinstance(result, list)


@pytest.mark.asyncio
async def test_execute_routes_to_mem_execute_when_in_memory(db):
    result = await db.execute(
        "INSERT INTO ualgo_agent_heartbeat (agent_name) VALUES ($1) ON CONFLICT DO NOTHING",
        "test_agent",
    )
    assert result == "OK"


@pytest.mark.asyncio
async def test_fetchval_routes_to_mem_fetchval_when_in_memory(db):
    # INSERT with RETURNING id — should route to _mem_fetchval
    result = await db.fetchval(
        """INSERT INTO ualgo_signal
           (symbol, direction, confidence, source_agent, reasoning, status,
            strategy_id, timeframe, entry_price, stop_loss, take_profit, risk_reward)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id""",
        "BTCUSDT", "LONG", 0.75, "orchestrator", {}, "pending",
        "default", "1h", 65000.0, 63000.0, 68000.0, 1.5,
    )
    assert result is not None
    assert isinstance(result, int)


@pytest.mark.asyncio
async def test_get_kill_switch_state_returns_false_when_in_memory(db):
    result = await db.get_kill_switch_state()
    assert result is False


@pytest.mark.asyncio
async def test_set_kill_switch_state_noop_when_in_memory(db):
    # Should not raise, just return None silently
    result = await db.set_kill_switch_state(True, "test", "admin")
    assert result is None


@pytest.mark.asyncio
async def test_insert_trade_history_noop_when_in_memory(db):
    trade = {
        "symbol": "BTCUSDT", "side": "LONG",
        "entry_price": 65000.0, "exit_price": 66000.0,
        "quantity": 0.01, "realized_pnl": 10.0,
        "entry_time": "2026-01-01T00:00:00Z", "exit_time": "2026-01-01T01:00:00Z",
    }
    result = await db.insert_trade_history(trade)
    assert result is None


@pytest.mark.asyncio
async def test_get_trade_history_returns_empty_when_in_memory(db):
    result = await db.get_trade_history()
    assert result == []


@pytest.mark.asyncio
async def test_get_daily_pnl_returns_empty_when_in_memory(db):
    result = await db.get_daily_pnl()
    assert result == []


@pytest.mark.asyncio
async def test_mem_fetch_parses_ualgo_signal_query(db):
    # Insert a signal via _mem_fetchval first
    await db.fetchval(
        """INSERT INTO ualgo_signal
           (symbol, direction, confidence, source_agent, reasoning, status,
            strategy_id, timeframe, entry_price, stop_loss, take_profit, risk_reward)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id""",
        "BTCUSDT", "LONG", 0.75, "orchestrator", {}, "pending",
        "default", "1h", 65000.0, 63000.0, 68000.0, 1.5,
    )
    rows = await db._mem_fetch("SELECT * FROM ualgo_signal ORDER BY id DESC LIMIT $1", 10)
    assert len(rows) == 1
    assert rows[0]["symbol"] == "BTCUSDT"


@pytest.mark.asyncio
async def test_mem_fetch_parses_ualgo_agent_heartbeat_query(db):
    await db._mem_execute(
        "INSERT INTO ualgo_agent_heartbeat (agent_name) VALUES ($1) ON CONFLICT DO NOTHING",
        "test_agent",
    )
    rows = await db._mem_fetch("SELECT * FROM ualgo_agent_heartbeat", )
    assert any(r["agent_name"] == "test_agent" for r in rows)


@pytest.mark.asyncio
async def test_mem_execute_handles_update_signal_status(db):
    sig_id = await db.fetchval(
        """INSERT INTO ualgo_signal
           (symbol, direction, confidence, source_agent, reasoning, status,
            strategy_id, timeframe, entry_price, stop_loss, take_profit, risk_reward)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id""",
        "BTCUSDT", "LONG", 0.75, "orchestrator", {}, "pending",
        "default", "1h", 65000.0, 63000.0, 68000.0, 1.5,
    )
    await db._mem_execute(
        "UPDATE ualgo_signal SET status = $1 WHERE id = $2",
        "approved", sig_id,
    )
    rows = await db._mem_fetch("SELECT * FROM ualgo_signal WHERE symbol = $1", "BTCUSDT")
    assert rows[0]["status"] == "approved"
