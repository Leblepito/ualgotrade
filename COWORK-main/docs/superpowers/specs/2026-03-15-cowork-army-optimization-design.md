# COWORK.ARMY Full Optimization Design

**Date:** 2026-03-15
**Approach:** Security-First (Backend → Frontend → Architecture → Features)
**Status:** Approved

---

## Current State Assessment

### Backend (Score: 6.5/10)
- 6+ bare `except:` blocks swallowing errors silently
- No API authentication — production endpoints fully open
- CORS set to `allow_origins=["*"]` in production
- `PROCS` dict grows unbounded (memory leak)
- No LLM response streaming
- Type hint coverage ~40%
- No request validation (accepts empty strings)
- File upload has no size/type limits

### Frontend (Score: 7/10)
- Monolithic `page.tsx` (466 lines) with 3 inline modals
- No `React.memo` on child components — wasted re-renders every 2s polling
- 3D `useFrame` runs collaboration detection every frame (60fps) with Date.now() throttle
- `CharacterBuilder` may recreate geometries each render
- Silent `catch {}` swallows errors in polling loop
- No `ErrorBoundary` around Canvas — crash unmounts entire 3D scene
- No loading states or toast notifications

### Architecture
- 2s polling via `setInterval` for all data (agents, statuses, events)
- Naive keyword-based task routing (no fuzzy/NLP)
- No caching layer — every read hits disk/DB
- No retry logic for LLM API calls
- DB pool size 10 (insufficient for production)
- No event retention policy

---

## Phase 1: Backend Hardening

### 1.1 Centralized Error Handling
- FastAPI exception handler middleware replacing all scattered `JSONResponse` error returns
- Exception hierarchy: `AppException` base → `NotFoundError`, `ValidationError`, `AuthError`
- All 6+ bare `except:` → specific exception catching with logging
- Structured JSON error responses: `{error, detail, request_id, timestamp}`

### 1.2 Authentication & Security
- JWT auth middleware (python-jose + passlib) — same pattern as ThaiTurk
- Bearer token for API endpoints, optional X-API-Key header for service-to-service
- CORS origin whitelist: `ireska.com`, `localhost:3333` — remove wildcard `*`
- File upload constraints: max 5MB, MIME type whitelist (text/*, application/json, image/*)
- Path traversal hardening in `tools.py`: absolute paths must resolve within WORKSPACE or PROJECT_ROOT

### 1.3 Code Quality
- Type hints on all function signatures (~40% → ~90%)
- Pydantic v2 request/response models for all endpoints
- Replace FormData with typed JSON bodies where appropriate

### 1.4 Resource Management
- `PROCS` dict TTL-based cleanup: completed agents removed after 5 minutes
- DB connection pool: `pool_size=25`, `max_overflow=10`
- `AgentProc.lines`: list → `collections.deque(maxlen=200)` (thread-safe)
- Agent spawn timeout: max 5 minutes, then auto-kill thread
- Graceful shutdown: lifespan handler kills all active agent threads

### 1.5 Observability
- Structured logging: `logging` → `structlog` with JSON output
- Health check endpoint: `GET /api/health` — DB connectivity, LLM provider status, uptime, active agents
- Request ID tracking: UUID per request, propagated through logs
- Rate limiting: `slowapi` — spawn: 10/min, upload: 5/min, general: 60/min

### 1.6 Environment & Dependencies
- Startup validation: check all required env vars, fail fast with clear message
- Dependency pinning: `>=` → `==` in requirements.txt
- `.env` parsing: replace manual string split with `python-dotenv`

---

## Phase 2: Frontend Performance

### 2.1 Component Decomposition
Split `page.tsx` (466 lines) into focused modules:

| File | Responsibility | Est. Lines |
|------|---------------|------------|
| `page.tsx` | Layout shell + data fetching | ~80 |
| `components/AgentSidebar.tsx` | Left panel — agent list by department | ~80 |
| `components/EventPanel.tsx` | Right panel — event feed + auto status | ~60 |
| `components/TaskModal.tsx` | Task creation form | ~50 |
| `components/AgentModal.tsx` | Agent creation form | ~60 |
| `components/SettingsModal.tsx` | Provider/API key settings | ~80 |

### 2.2 React Optimization
- `React.memo` on all child components: AgentNode, Department buildings, modals, EventPanel
- `useMemo` for: latestMessages, department filtering, agent grouping by dept
- `useCallback` for: all event handlers (modal open/close, form submit, fetch triggers)
- Status magic strings → `const STATUS = { WORKING: "working", ... } as const`

### 2.3 3D Scene Optimization
- `useFrame` collaboration detection: replace `Date.now()` throttle → `useInterval` custom hook (500ms, frame-independent)
- `CharacterBuilder` geometries → wrap in `useMemo` (prevent per-frame allocation)
- Path calculations → memoize with dependency on agent position/target only
- `React.memo` on: `AgentAvatar`, `DynamicAgentZone`, all 4 Department components

### 2.4 Error & Loading States
- `ErrorBoundary` wrapping `<Canvas>` — 3D crash shows fallback, not blank page
- Loading skeletons for agent list and event feed (initial load)
- Toast notification system replacing single `error` string state
- Polling error handling: `catch {}` → exponential backoff + user notification after 3 failures

### 2.5 Bundle & Network
- `React.lazy` + `Suspense` with proper fallback for CoworkOffice3D
- Stale-while-revalidate: show cached data immediately, refresh in background
- Consider ETag-based API caching for agent list (changes infrequently)

---

## Phase 3: Architecture Improvements

### 3.1 Real-time Event System (SSE)
Replace 2s polling with Server-Sent Events:

- **Backend**: `GET /api/events/stream` — SSE endpoint using `sse-starlette`
  - Events: agent_status_change, task_update, autonomous_event, system_health
  - Heartbeat every 15s to keep connection alive
- **Frontend**: `EventSource` API with auto-reconnect
- **Fallback**: polling remains but interval increases to 5s
- **Why SSE over WebSocket**: unidirectional data flow sufficient, simpler, proxy-friendly, no socket management

### 3.2 Smart Task Routing
Upgrade keyword matching to similarity-based:

- TF-IDF vectorization of agent skills/descriptions (scikit-learn, lightweight)
- Cosine similarity between task description and agent vectors
- Threshold: similarity > 0.3 → assign, otherwise fallback to keyword matching
- Agent skill vectors computed on startup, cached in memory
- Future path: Claude/Gemini embedding API for semantic routing

### 3.3 Caching Layer
In-memory caching (no Redis — single instance app):

| Cache Target | TTL | Library |
|-------------|-----|---------|
| Workspace file context | 60s | `cachetools.TTLCache` |
| Agent registry (base agents) | 300s | `cachetools.TTLCache` |
| LLM provider config | 600s | `cachetools.TTLCache` |
| Task routing vectors | Until restart | `functools.lru_cache` |

### 3.4 Retry & Resilience
- LLM API calls: `tenacity` — 3 attempts, exponential backoff (1s, 2s, 4s)
- DB connections: retry on transient errors (connection reset, timeout)
- Tool execution: subprocess timeout configurable per-tool (default 30s, LLM tools 120s)

### 3.5 Database Improvements
- Connection pool: `pool_size=25`, `max_overflow=10`, `pool_recycle=3600`
- Selective column queries: `select(Agent.id, Agent.status)` where full model not needed
- Event retention: background task purges events older than 7 days
- Transaction support: `async with session.begin()` for multi-step operations
- Index additions: `events(agent_id)`, `tasks(created_at)`

---

## Phase 4: New Features

### 4.1 LLM Cost Tracking
- **New DB table**: `llm_usage`
  - Columns: id, agent_id, provider, model, input_tokens, output_tokens, cost_usd, timestamp
  - Index on: (agent_id, timestamp), (timestamp)
- **Runner integration**: after each LLM call, record token usage from response metadata
- **API endpoints**:
  - `GET /api/usage/summary?period=day|week|month` — aggregated costs
  - `GET /api/usage/by-agent?agent_id=...` — per-agent breakdown
- **Frontend widget**: cost chart in dashboard (daily/weekly), per-agent bar chart
- **Budget alert**: configurable limit in settings, warning when 80% reached

### 4.2 Task Timeline
- **New DB table**: `task_history`
  - Columns: id, task_id, old_status, new_status, changed_by (agent/user), changed_at
- **Auto-logging**: repository layer records status transitions
- **API**: `GET /api/tasks/:id/history` — full transition log
- **Frontend**: horizontal timeline component per task (created → assigned → working → done)
- **Filters**: by agent, department, date range, status

### 4.3 Live Dashboard Enhancements
- SSE-powered real-time agent status LEDs (no more 2s delay)
- Agent terminal output streaming via SSE (live output during spawn)
- System health widget: DB latency, LLM avg response time, active agent count, uptime
- Department summary cards: active/idle/error counts per department

### 4.4 Agent Collaboration UI
- Info panel showing active collaborations: which agents, on what task, duration
- Collaboration history log: past collaborations with outcomes
- Click collaboration beam → show detail sidebar

### 4.5 3D Scene Enhancements
- Agent hover → tooltip: name, status, current task preview
- Agent click → detail sidebar: output stream, task history, cost spent
- Department focus: click department building → zoom + highlight agents
- Mini-map: top-right overview when 20+ agents present

---

## New Database Schema

```sql
-- Phase 1: No new tables, only pool/index changes

-- Phase 4.1: LLM Usage Tracking
CREATE TABLE llm_usage (
    id SERIAL PRIMARY KEY,
    agent_id VARCHAR REFERENCES agents(id),
    provider VARCHAR NOT NULL,       -- 'anthropic' | 'gemini'
    model VARCHAR NOT NULL,
    input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    cost_usd NUMERIC(10, 6) NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ix_llm_usage_agent_ts ON llm_usage(agent_id, timestamp);
CREATE INDEX ix_llm_usage_ts ON llm_usage(timestamp);

-- Phase 4.2: Task History
CREATE TABLE task_history (
    id SERIAL PRIMARY KEY,
    task_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
    old_status VARCHAR,
    new_status VARCHAR NOT NULL,
    changed_by VARCHAR,              -- agent_id or 'user'
    changed_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ix_task_history_task ON task_history(task_id);
CREATE INDEX ix_task_history_ts ON task_history(changed_at);
```

---

## Files Modified/Created Summary

### Modified (Backend)
- `server.py` — error middleware, auth, health check, rate limiting, SSE endpoint
- `runner.py` — deque, timeout, structured logging, cost tracking, retry
- `llm_providers.py` — thread safety fix, streaming support, token usage extraction
- `autonomous.py` — backoff strategy, max agent limit, cleanup
- `commander.py` — TF-IDF routing, file locking, deduplication
- `tools.py` — path security hardening, configurable timeouts
- `database/connection.py` — pool tuning, retry config
- `database/repository.py` — transactions, selective queries, event purge
- `database/models.py` — new tables (llm_usage, task_history)
- `requirements.txt` — pinned versions + new deps (structlog, slowapi, tenacity, scikit-learn, sse-starlette)

### Modified (Frontend)
- `app/page.tsx` — decomposed into shell + imported components
- `components/cowork-army/CoworkOffice3D.tsx` — useInterval, memoization, error boundary
- `components/cowork-army/characters/AgentAvatar.tsx` — React.memo, geometry cache
- `components/cowork-army/characters/CharacterBuilder.tsx` — useMemo geometries
- `components/cowork-army/movement/MovementSystem.tsx` — memoized paths
- `lib/cowork-api.ts` — typed responses, SSE client, usage API

### Created (Frontend)
- `components/cowork-army/AgentSidebar.tsx`
- `components/cowork-army/EventPanel.tsx`
- `components/cowork-army/TaskModal.tsx`
- `components/cowork-army/AgentModal.tsx`
- `components/cowork-army/SettingsModal.tsx`
- `components/cowork-army/ErrorBoundary.tsx`
- `components/cowork-army/CostDashboard.tsx`
- `components/cowork-army/TaskTimeline.tsx`
- `components/cowork-army/SystemHealth.tsx`
- `hooks/useInterval.ts`
- `hooks/useSSE.ts`

### Created (Backend)
- `middleware/error_handler.py`
- `middleware/auth.py`
- `middleware/rate_limit.py`
- `middleware/request_id.py`
- `cache.py`
- `routing.py` (TF-IDF router)
- `alembic/versions/xxx_add_llm_usage_task_history.py`

---

## Risk Assessment

| Risk | Mitigation |
|------|-----------|
| Auth breaks existing frontend | Add auth gradually — first optional header, then required |
| SSE connection limits | Max 100 concurrent SSE, fallback to polling |
| TF-IDF routing wrong assignments | Threshold + keyword fallback, logging for tuning |
| Component split breaks 3D state | Extract state first, then split components |
| Migration data loss | Additive-only migrations, no column drops |
| scikit-learn binary size | ~30MB, acceptable for backend container |
| SSE + JWT auth incompatibility | SSE cannot send headers — use query-param token (`?token=...`) for SSE auth |
| JWT secret key confusion | Use dedicated `COWORK_JWT_SECRET` env var, separate from ThaiTurk's `API_SECRET_KEY` |
| LLM cost pricing source | Hardcode per-model pricing table in config, update manually per provider changelog |
| Phase rollback | Feature flags for major changes (SSE, smart routing), gradual rollout via env toggle |

---

## Implementation Notes (from Spec Review)

1. **SSE Auth**: `EventSource` API cannot send custom headers. Phase 3 SSE endpoint must accept auth via query param `?token=<jwt>` instead of Bearer header.
2. **DB Pool Config**: Consolidate pool tuning to Phase 1.4 only — Phase 3.5 references same values, apply once.
3. **Phase 4.5 Decomposition**: Split 3D enhancements into 4 independent sub-tasks during planning (tooltip, click-detail, dept-zoom, mini-map).
4. **Cost Tracking Pricing**: Maintain a `PRICING` dict in config: `{"claude-sonnet-4-20250514": {"input": 3.0, "output": 15.0}, "gemini-2.5-pro": {"input": 1.25, "output": 10.0}}` per 1M tokens.
