# Backend Testing, Infrastructure & Agent Performance API

**Date:** 2026-03-13
**Status:** Approved (v2 — u2Coin test coverage added)
**Scope:** AI Engine (Python) + .NET Backend (C# u2Coin) — tests, infra hardening, new endpoint

---

## Context

Security Hardening + AI Feedback Loop plan (15 tasks) has been implemented:
- Trade feedback service, message bus topics, decision engine dynamic weights
- Quant Lab accuracy fix, admin API endpoints, DB helpers
- Frontend rate limiting, proxy auth, mobile JWT

This spec covers four areas:
1. **AI Engine Pytest suite** for the newly implemented feedback loop code
2. **u2Coin C# xUnit tests** for WalletService, PredictionSettlement, BotBet
3. **Infrastructure improvements** (health check, dead letters, DB reconnection)
4. **Agent Performance Dashboard API** (new endpoint)

**Conflict note:** Another Claude Code instance added the u2Coin system (wallet, prediction, bot-bet, coin purchase). Files may have changed since last read — always re-read before editing.

---

## Part 1: Test Suite

### Structure

```
ai-engine/tests/
├── conftest.py
├── test_message_bus.py
├── test_trade_feedback.py
├── test_decision_engine.py
├── test_admin_api.py
└── test_quant_lab.py
```

### conftest.py — Shared Fixtures

- `mock_db`: Patches `src.services.db.db_pool` with `AsyncMock(spec=DatabasePool)`. This auto-creates mocks for all methods including `fetch`, `execute`, `fetchval`, `fetchrow`, `insert_trade_history`, `get_trade_history`, etc. Higher-level methods like `insert_trade_history` can be asserted directly.
- `real_bus`: Creates a fresh `MessageBus()` instance per test (already in-memory, no mock needed). Patches `src.core.message_bus.message_bus` so all imports see the test instance.
- `test_client`: `httpx.AsyncClient` wrapping `app` from `src.main` via `ASGITransport`. Sets `AI_ENGINE_SECRET` env var to empty string via `monkeypatch` so auth middleware is bypassed during tests. Used for admin API integration tests.

### test_message_bus.py (5 tests)

| Test | Asserts |
|------|---------|
| `test_publish_delivers_to_subscriber` | Handler called with correct `AgentMessage` |
| `test_publish_no_subscribers_no_error` | Publishing to empty topic doesn't raise |
| `test_multiple_subscribers_all_called` | Both handlers invoked for same topic |
| `test_unsubscribe_removes_handler` | Handler no longer called after unsubscribe |
| `test_handler_exception_doesnt_block_others` | Second handler still called if first raises |

### test_trade_feedback.py (5 tests)

| Test | Asserts |
|------|---------|
| `test_on_trade_closed_inserts_history` | `db_pool.insert_trade_history` called with correct dict |
| `test_on_trade_closed_updates_signal_won` | Signal status set to `"won"` when `realized_pnl > 0` |
| `test_on_trade_closed_updates_signal_lost` | Signal status set to `"lost"` when `realized_pnl <= 0` |
| `test_on_trade_closed_publishes_signal_outcome` | `TOPIC_SIGNAL_OUTCOME` event published with correct payload |
| `test_on_trade_closed_no_signal_id_skips_update` | `update_signal_outcome` not called when `signal_id` is `None` |
| `test_on_trade_closed_no_signal_id_still_publishes` | `TOPIC_SIGNAL_OUTCOME` broadcast still fires with `signal_id=None` (intentional — agents may track symbol-level outcomes) |

### test_decision_engine.py (7 tests)

| Test | Asserts |
|------|---------|
| `test_active_weights_returns_defaults` | When `_active_weights` is None, returns `DEFAULT_WEIGHTS` |
| `test_active_weights_returns_db_weights` | After `load_weights_from_db`, returns DB values |
| `test_load_weights_empty_db` | Empty DB → `_active_weights` stays None |
| `test_update_weight_persists` | `update_weight` calls `db_pool.execute` with UPSERT SQL |
| `test_update_weight_updates_cache` | Local `_active_weights` dict updated after `update_weight` |
| `test_consensus_approve` | Signal approved when weighted confidence >= threshold and approvals >= rejections |
| `test_consensus_risk_veto` | Risk sentinel rejects with confidence > 0.85 → signal rejected regardless |

### test_admin_api.py (5 tests)

| Test | Asserts |
|------|---------|
| `test_get_agent_weights` | `GET /admin/agent-weights` returns weights dict + source |
| `test_post_agent_weight_valid` | `POST /admin/agent-weights` with valid body → 200, weight updated |
| `test_post_agent_weight_invalid_range` | Weight > 1 → 200 with `{"error": "Weight must be between 0 and 1"}` (current code returns 200, not 4xx — acceptable for internal admin API) |
| `test_get_feedback_status` | `GET /admin/feedback-status` returns trade count + outcome count |
| `test_post_apply_recommendations` | `POST /admin/apply-recommendations` returns recommendations list |

### test_quant_lab.py (4 tests)

| Test | Asserts |
|------|---------|
| `test_on_signal_outcome_stores_in_buffer` | `_recent_outcomes` list grows after event |
| `test_on_signal_outcome_caps_at_200` | Buffer doesn't exceed 200 entries |
| `test_analyze_agent_accuracy_uses_realized_pnl` | Accuracy computed against won/lost, not approve/reject |
| `test_run_optimization_returns_all_fields` | Result dict contains performance, agent_accuracy, recommendations keys |

**AI Engine total: 27 tests**

---

## Part 1b: u2Coin C# xUnit Tests

### Structure

Tests added to existing `backend/src/FinancePlatform.Tests/` project.

```
FinancePlatform.Tests/
├── Auth/                          # (existing)
├── Validators/                    # (existing)
└── Services/
    ├── WalletServiceTests.cs
    ├── PredictionSettlementTests.cs
    └── BotBetTests.cs
```

### WalletServiceTests.cs (6 tests)

| Test | Asserts |
|------|---------|
| `GetOrCreateWallet_NewUser_CreatesWithSignupBonus` | New wallet has 10,000 u2Coin balance |
| `GetOrCreateWallet_ExistingUser_ReturnsSameWallet` | Idempotent — no duplicate creation |
| `ClaimDailyBonus_FirstClaim_Credits500` | Balance increases by 500, transaction logged |
| `ClaimDailyBonus_AlreadyClaimed_ReturnsError` | Cannot claim twice in same UTC day |
| `Debit_SufficientBalance_Succeeds` | Balance decreased, transaction with correct type |
| `Debit_InsufficientBalance_Fails` | Throws/returns error, balance unchanged |

### PredictionSettlementTests.cs (5 tests)

| Test | Asserts |
|------|---------|
| `SettlePrediction_PriceUp_DirectionUp_Wins` | Status = "won", wallet credited with amount * 1.85 |
| `SettlePrediction_PriceDown_DirectionUp_Loses` | Status = "lost", no credit |
| `SettlePrediction_Expired_NoPrice_MarksExpired` | Status = "expired" when exit price unavailable |
| `SettlePrediction_AlreadySettled_Skips` | Won/lost predictions not re-processed |
| `SettlePrediction_WinPayout_CorrectMultiplier` | Payout = amount * 1.85 exactly |

### BotBetTests.cs (4 tests)

| Test | Asserts |
|------|---------|
| `PlaceBotBet_ValidTrade_DebitsWallet` | Wallet balance decreased by bet amount |
| `PlaceBotBet_InsufficientBalance_Fails` | Error returned, no debit |
| `PlaceBotBet_InvalidTradeId_Fails` | Non-existent trade_id → error |
| `SettleBotBet_TradeWon_BetWin_Credits` | Payout = amount * 2.0 credited |

**u2Coin total: 15 tests**

**Grand total: 42 tests (27 Python + 15 C#)**

---

## Pre-requisite: Schema Fix

The `ualgo_portfolio_snapshot` DDL in `db.py` is missing the `open_positions` column that `quant_lab._create_snapshot()` writes to. Add to the DDL:

```sql
ALTER TABLE ualgo_portfolio_snapshot ADD COLUMN IF NOT EXISTS open_positions INT DEFAULT 0;
```

This is a 1-line addition to `_ensure_tables()` in `db.py`.

---

## Part 2: Infrastructure Improvements

### 2a. Health Check Enhancement (`main.py`)

Extend existing `GET /health` endpoint. No new endpoints.

```python
# Current response:
{"status": "healthy", "database": "connected", ...}

# Enhanced response:
{
    "status": "healthy",
    "database": "connected",
    "agents": {"alive": 3, "total": 4, "last_heartbeat": "2026-03-13T..."},
    "feedback_loop": {"registered": true, "dead_letters": 0},
    "version": "0.2.0"
}
```

**Changes:**
- Query `ualgo_agent_heartbeat` count (single SQL, <1ms)
- Check `message_bus._dead_letters` length (in-memory, instant)
- All behind try/except — failure degrades gracefully to current response

### 2b. Message Bus Dead Letter Queue (`message_bus.py`)

Add `_dead_letters: deque[dict]` (maxlen=100) to `MessageBus`.

When a handler raises an exception:
1. Log the error (already done)
2. Append `{"topic", "payload", "error", "timestamp"}` to `_dead_letters`

New methods:
- `get_dead_letters(limit=20) -> list[dict]`
- `clear_dead_letters()`

New admin endpoint: `GET /admin/dead-letters` → returns dead letter list.

### 2c. DB Connection Retry (`db.py`)

Wrap `fetch`, `execute`, `fetchval`, `fetchrow` with a single retry on connection error:

```python
async def fetch(self, query, *args):
    if self._should_use_memory:
        return self._mem_fetch(query, *args)
    try:
        async with self.pool.acquire() as conn:
            return await conn.fetch(query, *args)
    except (asyncpg.PostgresConnectionError, OSError):
        logger.warning("DB connection lost, attempting reconnect...")
        try:
            await self.pool.close()
            self.pool = await asyncpg.create_pool(self._dsn, min_size=2, max_size=10)
            async with self.pool.acquire() as conn:
                return await conn.fetch(query, *args)
        except Exception:
            logger.error("DB reconnect failed, falling back to in-memory")
            self._in_memory = True
            return self._mem_fetch(query, *args)
```

**Changes:**
- Store `self._dsn` during `connect()` (1 line)
- Add retry wrapper to 4 methods (DRY via helper `_with_retry`)
- Fallback to in-memory on second failure (existing behavior)

---

## Part 3: Agent Performance Dashboard API

### `GET /admin/agent-performance`

Single new endpoint in `admin.py`. Reuses `QuantLabAgent._analyze_agent_accuracy()`.

**Response:**
```json
{
    "agents": {
        "alpha_scout": {
            "accuracy_7d": 0.62,
            "accuracy_30d": 0.58,
            "total_votes_7d": 45,
            "correct_votes_7d": 28,
            "avg_confidence": 0.71,
            "current_weight": 0.20
        },
        "technical_analyst": { ... },
        "risk_sentinel": { ... }
    },
    "generated_at": "2026-03-13T12:00:00Z"
}
```

**Implementation:**
- Call `quant_lab._analyze_agent_accuracy(lookback_days=7)` for 7d
- Call `quant_lab._analyze_agent_accuracy(lookback_days=30)` for 30d
- Merge with `decision_engine.active_weights` for current weight
- ~15 lines of code in `admin.py`

---

## Implementation Order

| Task | Description | Files | Depends On |
|------|-------------|-------|------------|
| 1 | Schema fix (open_positions column) | `ai-engine/src/services/db.py` | — |
| 2 | AI Engine test fixtures | `ai-engine/tests/conftest.py` | — |
| 3 | MessageBus tests | `ai-engine/tests/test_message_bus.py` | Task 2 |
| 4 | Trade feedback tests | `ai-engine/tests/test_trade_feedback.py` | Task 2 |
| 5 | Decision engine tests | `ai-engine/tests/test_decision_engine.py` | Task 2 |
| 6 | Admin API tests | `ai-engine/tests/test_admin_api.py` | Task 2 |
| 7 | Quant Lab tests | `ai-engine/tests/test_quant_lab.py` | Task 2 |
| 8 | u2Coin WalletService tests | `FinancePlatform.Tests/Services/WalletServiceTests.cs` | — |
| 9 | u2Coin PredictionSettlement tests | `FinancePlatform.Tests/Services/PredictionSettlementTests.cs` | — |
| 10 | u2Coin BotBet tests | `FinancePlatform.Tests/Services/BotBetTests.cs` | — |
| 11 | Dead letter queue | `message_bus.py`, `admin.py` | — |
| 12 | DB reconnection retry | `db.py` | Task 1 |
| 13 | Health check enhancement | `main.py` | Task 11 |
| 14 | Agent performance endpoint | `admin.py` | — |

---

## Verification

1. `cd ai-engine && python -m pytest tests/ -v` → 27 tests pass
2. `cd backend && dotnet test` → 15 new u2Coin tests + 28 existing = 43 tests pass
3. `GET /health` returns agent count + feedback loop status
4. `GET /admin/dead-letters` returns empty list (no errors)
5. `GET /admin/agent-performance` returns accuracy data for all agents
6. DB disconnect → reconnect → queries resume without restart
