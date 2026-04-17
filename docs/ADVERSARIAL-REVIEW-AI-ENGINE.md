# Adversarial Security Review: ai-engine/

**Date:** 2026-04-01
**Branch:** `codex-review/ai-engine`
**Scope:** Python FastAPI trading engine (`ai-engine/src/`)
**Method:** 10 parallel review agents, each targeting a specific safety invariant
**Overall Verdict:** **8/10 FAIL -- DO NOT DEPLOY without fixes**

---

## Executive Summary

| # | Area | Verdict | Critical | High | Medium |
|---|------|---------|----------|------|--------|
| 1 | Kill Switch DB Persistence | **FAIL** | 2 | 3 | 2 |
| 2 | Order Seal Idempotency | **PASS** | 0 | 0 | 3 |
| 3 | Reconciler Safety | **FAIL** | 3 | 5 | 1 |
| 4 | Position Sizing (2% cap) | **FAIL** | 2 | 2 | 0 |
| 5 | Exchange API Retry | **FAIL** | 1 | 2 | 4 |
| 6 | WebSocket Recovery | **FAIL** | 4 | 3 | 0 |
| 7 | LLM Sandbox (exec safety) | **FAIL** | 2 | 2 | 1 |
| 8 | API Key Encryption | **FAIL** | 3 | 0 | 2 |
| 9 | Hedge Cooldown (5min) | **PASS** | 1 | 0 | 2 |
| 10 | Signal Confidence | **FAIL** | 4 | 0 | 1 |
| | **TOTALS** | | **22** | **17** | **16** |

---

## CRITICAL Findings (Must Fix Before Production)

### C1. Remote Code Execution via Backtest Engine
**Severity:** CRITICAL (RCE)
**Files:** `backtest_engine.py:495-545`, `strategies.py:319-350`

The backtest endpoint executes LLM-generated strategy code via `subprocess.run()` **without calling `code_validator`**. The `sandbox_runner.py` (RestrictedPython) and `code_validator.py` both exist and work correctly, but are **never wired into the backtest path**. An attacker controlling strategy code can execute arbitrary Python.

```
POST /strategies/{id}/backtest
  -> run_backtest(strategy_code)     # NO validate_code() call
    -> _execute_strategy_in_subprocess()
      -> subprocess.run([python, script])  # Unvalidated code
```

**Fix:** Add `validate_code()` call at `backtest_engine.py:527` before `_execute_strategy_in_subprocess()`. Replace subprocess with `sandbox_runner.run_in_sandbox()`.

---

### C2. Kill Switch Not Checked Before Trade Execution
**Severity:** CRITICAL
**File:** `executor.py:439-700`

`execute_trade()` has **no kill switch guard**. Race condition: kill switch activates between scan loop check and trade execution -- trade proceeds anyway.

**Fix:** Add at `executor.py:445`:
```python
if self._state.kill_switch_triggered:
    logger.warning("Kill switch active -- rejecting trade %s", symbol)
    return
```

---

### C3. Bot Kill Switch Never Persists to DB
**Severity:** CRITICAL
**File:** `position_mgmt.py:406-426`

Bot's drawdown-triggered kill switch sets `self.state.kill_switch_triggered = True` (in-memory) but **never calls `db_pool.set_kill_switch_state()`**. State stored in `/tmp/ew_smc_bot_state.json` which is wiped on container restart. Risk Sentinel's kill switch correctly persists to DB, but bot has its own separate in-memory copy that diverges.

**Fix:** Call `await db_pool.set_kill_switch_state(True, reason, "bot_orchestrator")` at `position_mgmt.py:415`.

---

### C4. Encryption Infrastructure Exists But Is Never Used
**Severity:** CRITICAL
**Files:** `encryption.py`, `config.py:22-23`, `.env:5-8`

Fernet AES-256 encryption is correctly implemented. Database schema (`exchange_connections`) has `api_key_encrypted`/`api_secret_encrypted` columns. Keys are encrypted on INSERT. BUT: **no code ever SELECTs and decrypts them**. All active trading code reads plaintext keys from environment variables. The `decrypt()` function is dead code.

**Fix:** Implement `get_exchange_credentials()` that fetches + decrypts from DB. Route all trading through decrypted DB credentials instead of env vars.

---

### C5. `update_config()` Bypasses Position Sizing Hard Caps
**Severity:** CRITICAL
**File:** `orchestrator_core.py:557-583`

Hard caps exist at execution time (`executor.py:527-545`: 2% risk, 25% exposure), but `update_config()` accepts ANY value via `setattr(self.config, key, value)` without bounds checking. Also `start_bot()` in `utils.py:195` allows up to 10% risk (should cap at 2%).

**Fix:** Add `HARD_CAPS` dict validation in `update_config()`:
```python
HARD_CAPS = {
    "max_risk_per_trade_pct": (0.1, 2.0),
    "max_position_pct": (1.0, 25.0),
    "max_daily_trades": (1, 10),
}
```

---

### C6. WebSocket Silent Disconnect Undetected
**Severity:** CRITICAL
**File:** `binance_user_stream.py:403-465`

Market data streams use `async for msg in ws:` which blocks **indefinitely** on silent disconnect. No heartbeat/timeout detection. Stale prices (potentially hours old) continue to be returned by `get_price()` with no timestamp validation.

**Fix:** Wrap in `asyncio.wait_for(..., timeout=30.0)`. Add `last_message_time` to `is_connected()` check.

---

### C7. Listen Key Creation Silently Swallows Failures
**Severity:** CRITICAL
**File:** `binance_user_stream.py:226-230`

```python
try:
    self._listen_key = await self._create_listen_key()
except Exception:
    pass  # Silently uses old/stale key
```

If listen key creation fails, bot appears connected but receives no position updates. Kill switch won't trigger on liquidation.

**Fix:** Raise exception; don't proceed with invalid state.

---

### C8. Reconciler Race: Re-fetch Outside Coordination Lock
**Severity:** CRITICAL
**File:** `reconciliation.py:112-144`

Order re-fetch happens BEFORE acquiring coordination lock. Lifecycle can place an order between re-fetch and lock acquisition, causing duplicate placement.

**Fix:** Move re-fetch INSIDE the `coordination()` lock context.

---

### C9. Hedge Mode Position Side Filter Missing
**Severity:** CRITICAL
**File:** `reconciliation.py:55-58, 228-231`

In hedge mode, reconciler calls `get_position(symbol, "")` without specifying position side. `_matches_position_side()` with `"BOTH"` returns True for ALL orders, causing cleanup of wrong position's orders.

**Fix:** Always query by specific side (LONG/SHORT) in hedge mode.

---

### C10. Signal Confidence Votes Not Validated Before Consensus
**Severity:** CRITICAL
**Files:** `decision_engine.py:156-169`, `orchestrator.py:263-295`

Agent votes with `confidence: -0.5` or `confidence: 2.5` are used directly in weighted calculations without bounds checking. This can flip consensus decisions. Pydantic model enforces [0,1] but is **not used** when constructing votes.

**Fix:** Add `vote.confidence = max(0.0, min(1.0, vote.confidence))` at `decision_engine.py:156`.

---

## HIGH Findings

### H1. `async_retry()` Defined But Never Called
**File:** `utils.py:315-351`
Proper exponential backoff exists but is **never imported or used**. 15+ critical exchange API methods (order placement, account queries, position fetches) have zero retry logic. Single failure = bot crash.

### H2. Bot Never Checks DB Kill Switch on Startup
**File:** `lifecycle.py:42-72`
Only `risk_sentinel.load_kill_switch_from_db()` runs at startup. Bot's own `state.kill_switch_triggered` is loaded from `/tmp` JSON, never from DB.

### H3. Bot State Stored in `/tmp/` (Non-Persistent)
**File:** `state.py:16` -- `STATE_FILE = "/tmp/ew_smc_bot_state.json"`
Container restart / Railway redeploy wipes `/tmp/`. Kill switch state, trade history, hedge timestamps all lost.

### H4. Reconciler Has No Cycle Mutex
**File:** `reconciliation.py:26-36`
If a cycle takes >30s, next cycle starts concurrently. Shared `_last_fix` dict gets concurrent modifications.

### H5. Reconciler Doesn't Account for Partial Fills
**File:** `reconciliation.py:153-172`
Quantity mismatch detection re-places orders with original sealed quantity, not adjusted for TP1 partial fill.

### H6. WebSocket Reconnect Has No Exponential Backoff
**File:** `binance_user_stream.py` (3 locations)
Fixed 3s/5s delays on all WS reconnect loops. No max retry limit. Could trigger Binance IP ban during extended outage.

### H7. Strategy Optimizer Modifies Code Without Re-validation
**File:** `strategy_optimizer.py:256-270`
`_inject_params()` uses regex replacement on strategy code, then passes to backtest without re-running `validate_code()`.

---

## MEDIUM Findings

### M1. Order Seal: Initial Placement Lacks Coordination Lock
**File:** `executor.py:730-810`
Window between SL/TP placement and `record_placement()` call allows reconciler to see "missing" orders.

### M2. Order Seal: `record_placement()` Called Outside Lock in Lifecycle
**File:** `lifecycle.py:781`
Moving it inside the `coordination()` context manager closes the timing gap.

### M3. OrderGateway SL/TP Counts Not Persisted
**File:** `order_gateway.py:45-52`
In-memory dict lost on restart. Seal DB still protects, but gateway tracking is useless after restart.

### M4. Hedge Cooldown Race Condition (No asyncio Lock)
**File:** `hedge_coord.py:217-345`
TOCTOU: two concurrent `_execute_hedge_open()` calls can both pass cooldown + max_hedge checks. Fix: wrap in `asyncio.Lock()`.

### M5. `HedgeCooldownTracker` Class Defined But Never Used
**File:** `hedge_agent.py:59-74`
Dead code from incomplete refactoring.

### M6. Ephemeral Encryption Key in Development
**File:** `encryption.py:13-26`
Missing `ENCRYPTION_KEY` silently generates random key. Should fail fast in production.

### M7. DB Kill Switch Returns False on Failure
**File:** `db.py:507-514`
`get_kill_switch_state()` returns `False` (inactive) when DB is down. Unknown state treated as safe.

### M8. Signal Engine Bypasses Pydantic Model
**File:** `signal_engine.py:320`
Raw dict inserted to DB without constructing `Signal` model, bypassing `Field(ge=0.0, le=1.0)` validation.

### M9. Telegram/Discord Notifications: No Retry
**Files:** `telegram_notifier.py:13-32`, `discord_notifier.py:20-66`
Single POST, silent fail. Critical trade alerts can be silently dropped.

---

## What Works Well

- **Order Seal System**: Multi-layer defense (DB persistence, immutability guard, grace period, cooldown, coordination lock). Solid architecture.
- **Hedge Cooldown Core Logic**: 5-minute per-symbol cooldown correctly implemented and persisted to state JSON.
- **Code Validator**: Comprehensive regex + AST analysis blocking dangerous patterns (exec, eval, subprocess, os, socket, etc.).
- **RestrictedPython Sandbox**: Correct implementation with whitelisted imports and timeout.
- **Log Masking**: Structlog processor automatically masks `api_key`, `secret`, `password`, `token` fields.
- **Position Sizing Math**: Formula `(Account * Risk%) / |Entry - SL|` correctly implemented with hard caps at execution time.

---

## Priority Fix Order

### Immediate (Before Any Live Trading)
1. **C1**: Add `validate_code()` to backtest engine (RCE fix)
2. **C2**: Add kill switch guard in `execute_trade()`
3. **C3**: Persist bot kill switch to DB
4. **C5**: Add bounds validation to `update_config()`
5. **H1**: Wire `async_retry()` to all exchange API calls

### This Week
6. **C4**: Implement DB credential retrieval + decryption
7. **C6+C7**: WebSocket timeout detection + listen key validation
8. **C8+C9**: Reconciler lock + hedge mode fixes
9. **C10**: Signal confidence validation
10. **H2+H3**: Bot startup DB check + migrate state from `/tmp/`

### Next Sprint
11. **M1-M3**: Order seal coordination tightening
12. **M4**: Hedge asyncio lock
13. **H4-H7**: Reconciler mutex, partial fills, WS backoff, optimizer re-validation
14. **M6-M9**: Encryption fail-fast, notification retry, signal schema enforcement

---

## Methodology

Each of the 10 review areas was assigned to an independent Explore agent that:
1. Searched all relevant files in `ai-engine/src/` using pattern matching
2. Read full implementations of critical code paths
3. Traced execution flows from API endpoint to exchange call
4. Identified invariant violations with exact file:line references
5. Assessed severity based on exploitability and impact
6. Proposed specific fixes with code examples

Total analysis: ~850K tokens across 10 agents, ~300+ file reads, ~15 minutes wall clock.
