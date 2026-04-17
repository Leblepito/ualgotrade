# Redis + ARQ Backtest Queue — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Backtest CPU spike'ını çözmek — senkron blocking endpoint'i ARQ async queue'ya dönüştür, Redis ile rate limiting ve result caching.

**Architecture:** ARQ (async Redis queue) + Redis broker/result store. Mevcut backtest fonksiyonları değişmez, ARQ wrapper onları çağırır. Frontend polling pattern ile sonuç alır.

**Tech Stack:** ARQ 0.26+, Redis 7, FastAPI, asyncpg (mevcut)

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `ai-engine/pyproject.toml` | MODIFY | Add `arq>=0.26`, `redis>=5.0` |
| `ai-engine/src/config.py` | MODIFY | Add Redis URL + ARQ config |
| `ai-engine/src/workers/__init__.py` | CREATE | Package marker |
| `ai-engine/src/workers/arq_worker.py` | CREATE | ARQ worker + task definitions |
| `ai-engine/src/main.py` | MODIFY | Init Redis pool in lifespan |
| `ai-engine/src/api/endpoints/strategies.py` | MODIFY | Async queue + polling endpoint |
| `ai-engine/src/api/rate_limit.py` | MODIFY | Redis-backed rate limiter |
| `docker-compose.yml` (u2Algo root) | MODIFY | Add Redis service |
| `frontend/app/(platform)/backtest/BacktestPageClient.tsx` | MODIFY | Polling pattern |
| `frontend/app/api/strategies/route.ts` | MODIFY | Task status proxy |
| `ai-engine/tests/test_arq_worker.py` | CREATE | Worker unit tests |
| `ai-engine/tests/test_redis_rate_limit.py` | CREATE | Rate limiter tests |

---

## Chunk 1: Infrastructure (Redis + Dependencies)

### Task 1: Add Redis to docker-compose

**Files:** `docker-compose.yml`

- [ ] Add Redis service after ai-engine service
- [ ] Add REDIS_URL env to ai-engine service
- [ ] Test: `docker compose up redis -d && docker compose exec redis redis-cli ping`

### Task 2: Add Python dependencies

**Files:** `ai-engine/pyproject.toml`

- [ ] Add `arq>=0.26` and `redis>=5.0` to dependencies
- [ ] Test: `cd ai-engine && pip install -e ".[dev]"`

### Task 3: Add Redis config to Settings

**Files:** `ai-engine/src/config.py`

- [ ] Add `redis_url`, `arq_max_jobs`, `arq_job_timeout`, `arq_result_ttl` to Settings
- [ ] Commit: `feat(ai-engine): add Redis + ARQ configuration`

---

## Chunk 2: ARQ Worker

### Task 4: Create ARQ worker

**Files:** `ai-engine/src/workers/__init__.py`, `ai-engine/src/workers/arq_worker.py`

- [ ] Write test: worker task wraps backtest_engine.run_backtest correctly
- [ ] Create `__init__.py`
- [ ] Create `arq_worker.py` with 3 task functions + WorkerSettings
- [ ] Test: worker starts without errors
- [ ] Commit: `feat(ai-engine): add ARQ backtest worker`

### Task 5: Init Redis pool in main.py

**Files:** `ai-engine/src/main.py`

- [ ] Import arq and create Redis pool in lifespan startup
- [ ] Store pool in `app.state.arq_pool`
- [ ] Close pool in lifespan shutdown
- [ ] Test: `/health` still works, pool initialized
- [ ] Commit: `feat(ai-engine): initialize ARQ Redis pool in lifespan`

---

## Chunk 3: Endpoint Refactor

### Task 6: Refactor backtest endpoint to queue

**Files:** `ai-engine/src/api/endpoints/strategies.py`

- [ ] Write test: POST /strategies/{id}/backtest returns task_id immediately
- [ ] Modify endpoint: enqueue_job instead of await engine_run
- [ ] Add feature flag: USE_ARQ_QUEUE (fallback to sync)
- [ ] Test: endpoint returns {task_id, status: "queued"} in <200ms
- [ ] Commit: `feat(ai-engine): async backtest via ARQ queue`

### Task 7: Add polling endpoint

**Files:** `ai-engine/src/api/endpoints/strategies.py`

- [ ] Write test: GET /backtest/task/{task_id} returns status
- [ ] Add endpoint: returns queued/running/complete/failed + result
- [ ] Test: full cycle queue→poll→result
- [ ] Commit: `feat(ai-engine): add backtest task polling endpoint`

---

## Chunk 4: Redis Rate Limiter

### Task 8: Replace in-memory rate limiter

**Files:** `ai-engine/src/api/rate_limit.py`

- [ ] Write test: Redis INCR + EXPIRE atomic rate limiting
- [ ] Replace DailyRateLimiter with RedisRateLimiter
- [ ] Fallback: Redis unavailable → in-memory (existing behavior)
- [ ] Test: rate limit persists across requests
- [ ] Commit: `feat(ai-engine): Redis-backed rate limiter`

---

## Chunk 5: Frontend Polling

### Task 9: Update frontend backtest flow

**Files:** `frontend/app/(platform)/backtest/BacktestPageClient.tsx`, `frontend/app/api/strategies/route.ts`

- [ ] Add task status proxy endpoint in Next.js API
- [ ] Modify BacktestPageClient: POST → get task_id → poll every 2s → show result
- [ ] Add loading state with progress indicator
- [ ] Test: full E2E flow in browser
- [ ] Commit: `feat(frontend): polling-based backtest results`

---

## Chunk 6: Tests + Cleanup

### Task 10: Integration tests

**Files:** `ai-engine/tests/test_arq_worker.py`, `ai-engine/tests/test_redis_rate_limit.py`

- [ ] Worker: mock Redis, test task execution + timeout + retry
- [ ] Rate limiter: mock Redis, test INCR/EXPIRE/fallback
- [ ] E2E: queue → execute → poll → result (requires Redis)
- [ ] Commit: `test(ai-engine): ARQ worker + Redis rate limiter tests`

### Task 11: Documentation + commit

- [ ] Update ai-engine/CLAUDE.md with Redis/ARQ info
- [ ] Final commit + push to u2Algo repo
