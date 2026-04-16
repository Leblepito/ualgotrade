# Backtest ARQ Worker Deploy — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Isolate backtest CPU load from the main FastAPI process by deploying the already-defined ARQ worker as a second Railway service, and make prod-mode strictly queue-based (no sync fallback).

**Architecture:** Keep the single Docker image; add a `scripts/start_worker.sh` entrypoint that runs `arq src.workers.arq_worker.WorkerSettings`. Create a second Railway service using the same repo/Dockerfile with a startCommand override. Gate the sync fallback in `strategies.py` behind a new `arq_strict_mode` setting — prod ON, dev OFF.

**Tech Stack:** Python 3.12, FastAPI, arq 0.25+, Redis, pytest-asyncio, Railway.

---

## Context

- Current: `WorkerSettings` defined in `src/workers/arq_worker.py:115-129`, `arq_pool` initialized in `src/main.py:190-203`, endpoint `POST /strategies/{id}/backtest` at `src/api/endpoints/strategies.py:364-460` falls back to sync when `arq_pool` is None.
- Problem: No worker process runs in Railway → every backtest hits the sync fallback → main FastAPI event loop blocks for up to 120s → APScheduler signal scans and HTTP requests stall.
- Solution: deploy the worker + refuse sync fallback in production.

## File Map

| Change | Path |
|--------|------|
| Create | `u2Algo/ai-engine/scripts/start_worker.sh` |
| Modify | `u2Algo/ai-engine/src/config.py` (add `arq_strict_mode`) |
| Modify | `u2Algo/ai-engine/src/api/endpoints/strategies.py:384` (strict gate) |
| Modify | `u2Algo/ai-engine/src/api/endpoints/strategies.py:600-680` (same gate for `/indicator-backtest` + `/ew-smc-backtest`) |
| Create | `u2Algo/ai-engine/tests/test_arq_worker_settings.py` |
| Create | `u2Algo/ai-engine/tests/api/test_backtest_strict_mode.py` |
| Modify | `u2Algo/ai-engine/CLAUDE.md` (worker service section) |
| Modify | `u2Algo/CLAUDE.md` (known-issues update after verification) |

## Pre-flight Checks

- [ ] Local Redis reachable: `redis-cli -u redis://localhost:6379/0 ping` → `PONG`
- [ ] pytest runs: `cd u2Algo/ai-engine && python -m pytest tests/test_backtest_engine.py -x --tb=short`
- [ ] Current branch: `git -C u2Algo status` clean (besides untracked items)

---

## Chunk 1: Strict-mode config + endpoint gate

### Task 1: Add `arq_strict_mode` config flag

**Files:**
- Modify: `u2Algo/ai-engine/src/config.py` (insert after line 69, next to `use_arq_queue`)
- Test: `u2Algo/ai-engine/tests/test_config_arq_strict.py` (create)

- [ ] **Step 1.1: Write the failing test**

Create `u2Algo/ai-engine/tests/test_config_arq_strict.py`:

```python
"""Verify the arq_strict_mode config flag loads correctly."""

import os


def test_arq_strict_mode_defaults_to_false(monkeypatch):
    """Default must be False so dev environments keep the sync fallback."""
    monkeypatch.delenv("U2ALGO_ARQ_STRICT_MODE", raising=False)
    from src.config import Settings
    s = Settings()
    assert s.arq_strict_mode is False


def test_arq_strict_mode_reads_env(monkeypatch):
    monkeypatch.setenv("U2ALGO_ARQ_STRICT_MODE", "true")
    from src.config import Settings
    s = Settings()
    assert s.arq_strict_mode is True
```

- [ ] **Step 1.2: Run — expect FAIL (field missing)**

```bash
cd u2Algo/ai-engine && python -m pytest tests/test_config_arq_strict.py -v
```

Expected: `AttributeError` or validation error — `Settings` has no `arq_strict_mode`.

- [ ] **Step 1.3: Add the field**

In `src/config.py`, after line 69 (`use_arq_queue: bool = True`), add:

```python
    arq_strict_mode: bool = False  # Prod: True → sync fallback disabled, 503 when worker down
```

- [ ] **Step 1.4: Run — expect PASS**

```bash
python -m pytest tests/test_config_arq_strict.py -v
```

Expected: 2 passed.

- [ ] **Step 1.5: Commit**

```bash
cd u2Algo && git add ai-engine/src/config.py ai-engine/tests/test_config_arq_strict.py
git commit -m "feat(ai-engine): add arq_strict_mode config flag"
```

---

### Task 2: Gate sync fallback in `/strategies/{id}/backtest`

**Files:**
- Modify: `src/api/endpoints/strategies.py:384-400`
- Test: `tests/api/test_backtest_strict_mode.py` (create)

- [ ] **Step 2.1: Write the failing test**

Create `u2Algo/ai-engine/tests/api/__init__.py` if missing (empty file).

Create `u2Algo/ai-engine/tests/api/test_backtest_strict_mode.py`:

```python
"""Verify strict mode refuses sync fallback with 503."""

import pytest
from unittest.mock import AsyncMock, MagicMock
from fastapi import HTTPException

from src.api.endpoints import strategies as strategies_module


@pytest.mark.asyncio
async def test_strict_mode_returns_503_when_pool_none(monkeypatch):
    """When strict mode is on and arq_pool is None, endpoint must raise 503."""
    monkeypatch.setattr(strategies_module.settings, "arq_strict_mode", True, raising=False)
    monkeypatch.setattr(strategies_module.settings, "use_arq_queue", True, raising=False)

    request = MagicMock()
    request.app.state.arq_pool = None
    request.headers = {}

    # Directly call the fallback gate helper (introduced in Step 2.3)
    with pytest.raises(HTTPException) as exc:
        strategies_module._require_arq_pool_or_503(request)
    assert exc.value.status_code == 503
    assert "Retry-After" in exc.value.headers


@pytest.mark.asyncio
async def test_non_strict_allows_sync_fallback(monkeypatch):
    """When strict mode off (dev), helper returns None and caller proceeds to sync."""
    monkeypatch.setattr(strategies_module.settings, "arq_strict_mode", False, raising=False)

    request = MagicMock()
    request.app.state.arq_pool = None

    result = strategies_module._require_arq_pool_or_503(request)
    assert result is None
```

- [ ] **Step 2.2: Run — expect FAIL (`_require_arq_pool_or_503` missing)**

```bash
python -m pytest tests/api/test_backtest_strict_mode.py -v
```

Expected: `AttributeError: module 'src.api.endpoints.strategies' has no attribute '_require_arq_pool_or_503'`.

- [ ] **Step 2.3: Add the helper and apply it at each backtest endpoint**

In `src/api/endpoints/strategies.py`, add near the top (after imports, before routes):

```python
def _require_arq_pool_or_503(request: Request) -> None:
    """In strict mode, raise 503 if the ARQ pool is unavailable.

    Returns None in non-strict mode so caller can proceed to sync fallback.
    """
    if not settings.arq_strict_mode:
        return None
    pool = getattr(request.app.state, "arq_pool", None)
    if pool is None:
        raise HTTPException(
            status_code=503,
            detail="Backtest worker unavailable. Retry shortly.",
            headers={"Retry-After": "30"},
        )
    return None
```

Then, in the `/strategies/{id}/backtest` handler, at line 384 (just before `# --- Sync fallback`):

```python
    # --- Strict mode gate: in prod, never run sync in-process ---
    _require_arq_pool_or_503(request)

    # --- Sync fallback (ARQ unavailable, dev only) ---
```

Apply the same one-line call at the top of `/indicator-backtest` (around line 573-585) and `/ew-smc-backtest` (around line 630-645) — insert after request validation, before the inline `asyncio.wait_for(run_indicator_backtest(...))` / `run_ew_smc_backtest(...)` call. Search for `asyncio.wait_for` to locate.

- [ ] **Step 2.4: Run — expect PASS**

```bash
python -m pytest tests/api/test_backtest_strict_mode.py -v
```

Expected: 2 passed.

- [ ] **Step 2.5: Run full strategies test file (regression)**

```bash
python -m pytest tests/ -k "backtest or strateg" -v --tb=short
```

Expected: no new failures vs baseline. If a pre-existing test fails, capture the name and continue — do not attempt fixes unrelated to this plan.

- [ ] **Step 2.6: Commit**

```bash
cd u2Algo && git add ai-engine/src/api/endpoints/strategies.py \
  ai-engine/tests/api/__init__.py \
  ai-engine/tests/api/test_backtest_strict_mode.py
git commit -m "feat(ai-engine): strict arq mode — 503 when worker down in prod"
```

---

## Chunk 2: Worker entrypoint + local verification

### Task 3: Create explicit worker start script

**Files:**
- Create: `u2Algo/ai-engine/scripts/start_worker.sh`

- [ ] **Step 3.1: Write the script**

Create `u2Algo/ai-engine/scripts/start_worker.sh`:

```bash
#!/usr/bin/env bash
# Backtest worker entrypoint. Used by Railway "ai-engine-worker" service.
# Runs the ARQ worker against the backtest queue defined in src/workers/arq_worker.py.
set -euo pipefail
exec arq src.workers.arq_worker.WorkerSettings
```

- [ ] **Step 3.2: Make executable and verify shebang**

```bash
chmod +x u2Algo/ai-engine/scripts/start_worker.sh
head -1 u2Algo/ai-engine/scripts/start_worker.sh
```

Expected: `#!/usr/bin/env bash`

- [ ] **Step 3.3: Local smoke run**

In terminal 1:
```bash
cd u2Algo/ai-engine
# Ensure Redis is up:
redis-cli -u redis://localhost:6379/0 ping   # expect PONG
bash scripts/start_worker.sh
```

Expected output includes `Starting worker for ...` and `queue=u2algo:backtest max_jobs=2`.

In terminal 2 (enqueue a test job):
```bash
cd u2Algo/ai-engine
python -c "
import asyncio
from arq import create_pool
from src.workers.arq_worker import _parse_redis_url
from src.config import settings

async def main():
    pool = await create_pool(_parse_redis_url(settings.redis_url))
    job = await pool.enqueue_job(
        'backtest_indicator',
        symbol='BTCUSDT', timeframe='1h', indicator='RSI',
        start_date='2026-03-01T00:00:00+00:00',
        end_date='2026-03-02T00:00:00+00:00',
        _queue_name='u2algo:backtest',
    )
    print(f'enqueued job_id={job.job_id}')
    await pool.close()

asyncio.run(main())
"
```

Expected: worker terminal logs `backtest_indicator: symbol=BTCUSDT ...`. Success = worker picks up the job (don't care about DB persistence here — just routing).

- [ ] **Step 3.4: Commit**

```bash
cd u2Algo && git add ai-engine/scripts/start_worker.sh
git commit -m "feat(ai-engine): add arq worker entrypoint script"
```

---

### Task 4: Smoke test for `WorkerSettings` integrity

**Files:**
- Create: `u2Algo/ai-engine/tests/test_arq_worker_settings.py`

- [ ] **Step 4.1: Write the test**

```python
"""Guard-rail test: ensure WorkerSettings stays wired up."""


def test_worker_registers_all_three_backtest_functions():
    from src.workers.arq_worker import (
        WorkerSettings, backtest_strategy, backtest_ew_smc, backtest_indicator,
    )
    registered = set(WorkerSettings.functions)
    assert registered == {backtest_strategy, backtest_ew_smc, backtest_indicator}


def test_worker_uses_dedicated_queue_name():
    from src.workers.arq_worker import WorkerSettings
    assert WorkerSettings.queue_name == "u2algo:backtest"


def test_worker_max_jobs_matches_semaphore():
    """max_jobs must match combined_backtest._MAX_CONCURRENT (Bot Safety #14)."""
    from src.workers.arq_worker import WorkerSettings
    from src.services import combined_backtest
    assert WorkerSettings.max_jobs == combined_backtest._MAX_CONCURRENT._value
```

- [ ] **Step 4.2: Run — expect PASS**

```bash
python -m pytest tests/test_arq_worker_settings.py -v
```

If `test_worker_max_jobs_matches_semaphore` fails because `_MAX_CONCURRENT._value` is not the public attribute, replace with `combined_backtest._MAX_CONCURRENT._value` → try `getattr(combined_backtest._MAX_CONCURRENT, '_value', None)` then fall back to inspecting its string repr. Adjust only this single assertion.

- [ ] **Step 4.3: Commit**

```bash
cd u2Algo && git add ai-engine/tests/test_arq_worker_settings.py
git commit -m "test(ai-engine): guard-rail for arq WorkerSettings wiring"
```

---

## Chunk 3: Docs + Railway deploy checklist

### Task 5: Document second Railway service

**Files:**
- Modify: `u2Algo/ai-engine/CLAUDE.md`

- [ ] **Step 5.1: Append a new section after "Environment Variables"**

Add this section (use Edit tool, insert before `## Testing`):

```markdown
## Backtest Worker Service (Railway)

Backtests run in a **separate Railway service** to keep the main FastAPI event loop free.

### Service definition (Railway dashboard)
- Name: `ai-engine-worker`
- Source: same repo, same branch (main)
- Builder: DOCKERFILE, path: `ai-engine/Dockerfile`
- Start command override: `bash scripts/start_worker.sh`
- Healthcheck: **disabled** (worker is not an HTTP server)
- Restart policy: ON_FAILURE, max retries 3

### Required env vars (same Redis + DB as API)
```
U2ALGO_REDIS_URL       -- shared Redis (same instance as API service)
U2ALGO_DATABASE_URL    -- Postgres (worker writes backtest_results)
U2ALGO_BINANCE_API_KEY -- market data for backtest OHLCV fetch
U2ALGO_BINANCE_API_SECRET
```

### Strict mode env var (API service only)
```
U2ALGO_ARQ_STRICT_MODE=true  -- prod: refuse sync fallback, 503 when worker down
```

### Local dev
Leave `U2ALGO_ARQ_STRICT_MODE=false` (default). Run worker manually:
```bash
bash scripts/start_worker.sh
```
```

- [ ] **Step 5.2: Commit**

```bash
cd u2Algo && git add ai-engine/CLAUDE.md
git commit -m "docs(ai-engine): document backtest worker Railway service"
```

---

### Task 6: Update u2Algo "known issues"

**Files:**
- Modify: `u2Algo/CLAUDE.md` (if it lists the backtest issue)
- Modify: `C:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\CLAUDE.md` — "U2Algo Bilinen Sorunlar" section

- [ ] **Step 6.1: Flip status marker**

In the parent `Med-UI-Tra/CLAUDE.md`, find:
```
- Backtesting CPU spike — AI Engine'de arq job queue var ama backtest isolated değil
```

Replace with:
```
- ~~Backtesting CPU spike — arq worker prodüksiyonda çalışmıyordu~~ — 🟡 Code ready, Railway service deploy bekliyor (see u2Algo/docs/superpowers/plans/2026-04-16-backtest-worker-deploy.md)
```

Once deploy is live + verified, swap `🟡` for `✅` in a follow-up commit.

- [ ] **Step 6.2: Commit**

```bash
cd /c/Users/utkuc/OneDrive/Masaüstü/Med-UI-Tra
git add CLAUDE.md
git commit -m "docs: mark u2Algo backtest isolation as code-ready"
```

---

## Chunk 4: Deploy handoff (user-driven)

**This chunk is not automatable — it modifies Railway infrastructure. Present it to the user and stop.**

### Task 7: Create Railway worker service

**Order matters.** Provision and verify the worker first; only then flip strict mode on the API. If you reverse these steps, every backtest request returns 503 until the worker is live.

- [ ] **Step 7.1: User creates service in Railway dashboard**

Steps for the user:
1. Railway project → **+ New Service** → **GitHub Repo** → select `u2Algo` repo
2. Service name: `ai-engine-worker`
3. Settings → **Build**: Dockerfile, path `ai-engine/Dockerfile`
4. Settings → **Deploy** → Start Command: `bash scripts/start_worker.sh`
5. Settings → **Deploy** → Healthcheck: clear the field (disabled)
6. Variables tab → copy from `ai-engine` service: `U2ALGO_REDIS_URL`, `U2ALGO_DATABASE_URL`, `U2ALGO_BINANCE_API_KEY`, `U2ALGO_BINANCE_API_SECRET`, `SENTRY_DSN` (so worker errors are observable)

- [ ] **Step 7.2: Verify worker is consuming the queue BEFORE touching the API**

Railway logs for `ai-engine-worker` must show a startup line like:
```
Starting worker for queue=u2algo:backtest, max_jobs=2
```
Enqueue a smoke job from any machine with Redis access:
```python
python -c "
import asyncio
from arq import create_pool
from src.workers.arq_worker import _parse_redis_url
from src.config import settings
async def m():
    p = await create_pool(_parse_redis_url(settings.redis_url))
    j = await p.enqueue_job('backtest_indicator', symbol='BTCUSDT', timeframe='1h', indicator='RSI',
        start_date='2026-03-01T00:00:00+00:00', end_date='2026-03-02T00:00:00+00:00',
        _queue_name='u2algo:backtest')
    print('job_id=', j.job_id); await p.close()
asyncio.run(m())
"
```
Worker logs should show `backtest_indicator: symbol=BTCUSDT ...`. Do NOT proceed to Step 7.3 until this works.

- [ ] **Step 7.3: Turn on strict mode on the existing API service**

On the `ai-engine` (API) service → Variables → add:
```
U2ALGO_ARQ_STRICT_MODE=true
```
Redeploy.

- [ ] **Step 7.4: Verify end-to-end from a real client**

From a pro/premium user session, POST a backtest:
```bash
curl -X POST https://<api-url>/strategies/<id>/backtest \
  -H "Authorization: Bearer <token>" \
  -d '{"symbol":"BTCUSDT","timeframe":"1h","start_date":"2026-03-01T00:00:00Z","end_date":"2026-03-02T00:00:00Z"}'
```

Expected: HTTP 200 with `status: "queued"` and a `task_id`. Then `GET /strategies/backtest/task/<task_id>` should transition `queued → in_progress → complete`.

Check Railway logs for `ai-engine-worker` → should show `backtest_strategy: symbol=BTCUSDT ...`.

- [ ] **Step 7.5: Flip known-issue marker to ✅ after verification**

In `Med-UI-Tra/CLAUDE.md`, change `🟡 Code ready, Railway service deploy bekliyor` to `✅ İzole edildi — ai-engine-worker servisinde`.

```bash
cd /c/Users/utkuc/OneDrive/Masaüstü/Med-UI-Tra
git add CLAUDE.md
git commit -m "docs: u2Algo backtest isolation verified in prod"
```

---

## Rollback

If the worker service misbehaves:
1. On the API service, set BOTH:
   - `U2ALGO_ARQ_STRICT_MODE=false`
   - `U2ALGO_USE_ARQ_QUEUE=false`  ← critical: without this, enqueue still fires (Redis alone is enough) and jobs pile up forever with no consumer
2. Redeploy the API service
3. Stop the `ai-engine-worker` service in Railway (optional — it now has nothing to consume)
4. Sync fallback restores — no code change needed

## Known Limitations

- `/indicator-backtest` and `/ew-smc-backtest` still execute **inline on the API event loop** in all modes. The strict-mode gate on these endpoints only prevents execution when the ARQ pool is down; it does not re-route them through the queue. They are rate-limited (5/min, 2/min) and have 120s timeouts, so the blast radius is bounded, but a future PR should add ARQ enqueue paths for them. The worker already has `backtest_indicator` and `backtest_ew_smc` functions registered and tested — only the enqueue call sites are missing.
- Queued backtests do not write to the `backtest_results` table — only the sync fallback path does. This is pre-existing behavior; re-evaluate in a follow-up if product expects persistence for queued results.

## Verification Checklist (post-deploy)

- [ ] API service logs show no more `run_backtest` invocations during backtest requests
- [ ] Worker service logs show job executions with `execution_time_ms` under ~120s
- [ ] APScheduler signal scans continue at 60s cadence without gaps during a backtest
- [ ] `/readiness` on API service stays green while worker crunches
