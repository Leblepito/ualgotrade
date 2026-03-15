# Phase 3: Architecture Improvements — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade COWORK.ARMY architecture: replace polling with SSE, add smart task routing, implement caching, add retry logic for LLM calls, and improve database operations.

**Architecture:** Add SSE endpoint for real-time events (replacing 2s polling), TF-IDF based task routing (replacing keyword matching), in-memory TTL caching for workspace/registry, tenacity retry for LLM API calls, and DB query optimization with event retention.

**Tech Stack:** sse-starlette, scikit-learn (TF-IDF), cachetools, tenacity, asyncio

**Spec:** `docs/superpowers/specs/2026-03-15-cowork-army-optimization-design.md` — Phase 3

---

## File Structure

### New Files (Backend)
| File | Responsibility |
|------|---------------|
| `cowork-army/sse.py` | SSE event broadcasting + endpoint logic |
| `cowork-army/routing.py` | TF-IDF based smart task routing |
| `cowork-army/cache.py` | In-memory TTL cache layer |
| `cowork-army/tests/test_sse.py` | SSE endpoint tests |
| `cowork-army/tests/test_routing.py` | Smart routing tests |
| `cowork-army/tests/test_cache.py` | Cache layer tests |

### New Files (Frontend)
| File | Responsibility |
|------|---------------|
| `cowork-army/frontend/hooks/useSSE.ts` | EventSource hook for real-time events |

### Modified Files
| File | Changes |
|------|---------|
| `cowork-army/server.py` | Add SSE endpoint, wire smart routing, wire cache |
| `cowork-army/runner.py` | Add tenacity retry on LLM calls, emit SSE events |
| `cowork-army/commander.py` | Use smart routing instead of keyword matching |
| `cowork-army/database/repository.py` | Add event retention purge, selective queries |
| `cowork-army/requirements.txt` | Add scikit-learn, cachetools |
| `cowork-army/frontend/app/page.tsx` | Use SSE hook instead of polling |
| `cowork-army/frontend/lib/cowork-api.ts` | Add typed SSE event types |

---

## Chunk 1: SSE Real-Time Events

### Task 1: Add scikit-learn and cachetools Dependencies

**Files:**
- Modify: `cowork-army/requirements.txt`

- [ ] **Step 1: Add new packages**

Note: `sse-starlette` and `tenacity` are already in requirements.txt from Phase 1. Append to requirements.txt:
```txt
scikit-learn==1.6.1
cachetools==5.5.1
```

- [ ] **Step 2: Install**

Run: `cd cowork-army && pip install -r requirements.txt`

- [ ] **Step 3: Commit**

```bash
git add cowork-army/requirements.txt
git commit -m "chore: add scikit-learn and cachetools dependencies"
```

---

### Task 2: Create SSE Event Broadcaster

**Files:**
- Create: `cowork-army/sse.py`
- Test: `cowork-army/tests/test_sse.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_sse.py
import pytest
import asyncio
from sse import SSEBroadcaster


@pytest.fixture
def broadcaster():
    return SSEBroadcaster()


def test_broadcaster_starts_empty(broadcaster):
    assert broadcaster.client_count == 0


@pytest.mark.asyncio
async def test_broadcast_sends_to_subscribers(broadcaster):
    queue = asyncio.Queue()
    broadcaster.subscribe(queue)
    assert broadcaster.client_count == 1

    await broadcaster.broadcast("test_event", {"msg": "hello"})

    event = await asyncio.wait_for(queue.get(), timeout=1.0)
    assert event["event"] == "test_event"
    assert event["data"]["msg"] == "hello"


@pytest.mark.asyncio
async def test_unsubscribe_removes_client(broadcaster):
    queue = asyncio.Queue()
    broadcaster.subscribe(queue)
    assert broadcaster.client_count == 1

    broadcaster.unsubscribe(queue)
    assert broadcaster.client_count == 0


@pytest.mark.asyncio
async def test_broadcast_skips_full_queues(broadcaster):
    queue = asyncio.Queue(maxsize=1)
    broadcaster.subscribe(queue)

    # Fill the queue
    await broadcaster.broadcast("e1", {"n": 1})
    # This should not raise even though queue is full
    await broadcaster.broadcast("e2", {"n": 2})

    assert queue.qsize() == 1
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_sse.py -v`
Expected: FAIL — ModuleNotFoundError

- [ ] **Step 3: Write implementation**

```python
# cowork-army/sse.py
"""Server-Sent Events broadcaster for COWORK.ARMY real-time updates."""
import asyncio
import json
from typing import Any
import structlog

logger = structlog.get_logger()


class SSEBroadcaster:
    """Manages SSE client subscriptions and event broadcasting."""

    MAX_CLIENTS = 100

    def __init__(self) -> None:
        self._clients: list[asyncio.Queue] = []

    @property
    def client_count(self) -> int:
        return len(self._clients)

    def subscribe(self, queue: asyncio.Queue) -> bool:
        """Subscribe a client. Returns False if at capacity."""
        if len(self._clients) >= self.MAX_CLIENTS:
            logger.warning("sse_max_clients_reached", max=self.MAX_CLIENTS)
            return False
        self._clients.append(queue)
        logger.info("sse_client_connected", total=self.client_count)
        return True

    def unsubscribe(self, queue: asyncio.Queue) -> None:
        if queue in self._clients:
            self._clients.remove(queue)
        logger.info("sse_client_disconnected", total=self.client_count)

    async def broadcast(self, event: str, data: dict[str, Any]) -> None:
        """Send event to all connected clients. Drops if queue full."""
        message = {"event": event, "data": data}
        for queue in list(self._clients):
            try:
                queue.put_nowait(message)
            except asyncio.QueueFull:
                pass  # Drop oldest-style: client will catch up


# Global broadcaster instance
broadcaster = SSEBroadcaster()
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_sse.py -v`
Expected: 4 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/sse.py cowork-army/tests/test_sse.py
git commit -m "feat: add SSE event broadcaster with subscribe/unsubscribe/broadcast"
```

---

### Task 3: Add SSE Endpoint to Server

**Files:**
- Modify: `cowork-army/server.py`

- [ ] **Step 1: Read server.py to understand current structure**

- [ ] **Step 2: Add SSE stream endpoint**

Add imports:
```python
from sse_starlette.sse import EventSourceResponse
from sse import broadcaster
import json
```

Add endpoint after the health check:
```python
@app.get("/api/events/stream")
async def event_stream(request: Request):
    """SSE endpoint for real-time events. Auth via ?token= query param."""
    # Optional auth — validate token if provided
    token = request.query_params.get("token")
    if token:
        from middleware.auth import verify_token
        if verify_token(token) is None:
            raise AuthError("Invalid or expired token")

    queue = asyncio.Queue(maxsize=100)
    if not broadcaster.subscribe(queue):
        raise ValidationError("Too many SSE connections (max 100)")

    async def generate():
        try:
            # Send heartbeat immediately
            yield {"event": "connected", "data": json.dumps({"status": "connected", "clients": broadcaster.client_count})}
            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield {"event": msg["event"], "data": json.dumps(msg["data"])}
                except asyncio.TimeoutError:
                    yield {"event": "heartbeat", "data": json.dumps({"ts": int(asyncio.get_event_loop().time())})}
        except asyncio.CancelledError:
            pass
        finally:
            broadcaster.unsubscribe(queue)

    return EventSourceResponse(generate())
```

- [ ] **Step 3: Wire broadcaster into existing event sources**

In server.py, after events are added to DB, also broadcast them. Add to the relevant endpoints:

After `db.add_event(...)` calls in spawn, kill, autonomous endpoints:
```python
await broadcaster.broadcast("agent_event", {"agent_id": agent_id, "message": msg, "type": etype})
```

In the spawn endpoint after spawning:
```python
await broadcaster.broadcast("agent_status", {"agent_id": agent_id, "status": "working"})
```

In the task creation endpoint after creating:
```python
await broadcaster.broadcast("task_update", {"task_id": task["id"], "status": "created", "title": task["title"]})
```

In the health check endpoint (optional periodic emit via autonomous loop):
```python
# In autonomous.py _tick(), every 10 ticks:
if self._tick_count % 10 == 0:
    from sse import broadcaster
    await broadcaster.broadcast("system_health", {
        "active_agents": len([p for p in PROCS.values() if p.alive]),
        "tick_count": self._tick_count,
    })
```

- [ ] **Step 4: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short 2>&1 | tail -5`
Expected: All pass

- [ ] **Step 5: Commit**

```bash
git add cowork-army/server.py
git commit -m "feat: add SSE /api/events/stream endpoint with heartbeat"
```

---

### Task 4: Create useSSE Frontend Hook

**Files:**
- Create: `cowork-army/frontend/hooks/useSSE.ts`

- [ ] **Step 1: Write implementation**

```typescript
// cowork-army/frontend/hooks/useSSE.ts
import { useEffect, useRef, useCallback } from "react"

export interface SSEEvent {
  event: string
  data: Record<string, unknown>
}

interface UseSSEOptions {
  url: string
  onEvent: (event: SSEEvent) => void
  enabled?: boolean
}

export function useSSE({ url, onEvent, enabled = true }: UseSSEOptions): { connected: boolean } {
  const eventSourceRef = useRef<EventSource | null>(null)
  const connectedRef = useRef(false)
  const onEventRef = useRef(onEvent)

  useEffect(() => {
    onEventRef.current = onEvent
  }, [onEvent])

  useEffect(() => {
    if (!enabled) return

    const es = new EventSource(url)
    eventSourceRef.current = es

    es.onopen = () => {
      connectedRef.current = true
    }

    es.onerror = () => {
      connectedRef.current = false
      // EventSource natively auto-reconnects on transient errors.
      // For permanent failures, the browser will keep retrying with
      // increasing delay. No manual reconnect needed.
    }

    // Listen to all event types
    const handleMessage = (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data)
        onEventRef.current({ event: e.type, data })
      } catch {
        // Skip unparseable events
      }
    }

    es.addEventListener("agent_event", handleMessage)
    es.addEventListener("agent_status", handleMessage)
    es.addEventListener("task_update", handleMessage)
    es.addEventListener("system_health", handleMessage)
    es.addEventListener("connected", handleMessage)
    es.addEventListener("heartbeat", handleMessage)

    return () => {
      es.close()
      connectedRef.current = false
    }
  }, [url, enabled])

  return { connected: connectedRef.current }
}
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/hooks/useSSE.ts
git commit -m "feat: add useSSE hook for real-time EventSource connection"
```

---

### Task 5: Integrate SSE into page.tsx (Hybrid: SSE + Fallback Polling)

**Files:**
- Modify: `cowork-army/frontend/app/page.tsx`

- [ ] **Step 1: Read current page.tsx**

- [ ] **Step 2: Add SSE alongside polling**

Keep the existing polling as fallback but extend the interval to 5s when SSE is connected. Add the SSE hook:

```tsx
import { useSSE } from "../hooks/useSSE"

// In the Home component:
const sseUrl = `${process.env.NEXT_PUBLIC_COWORK_API_URL || "/cowork-api"}/events/stream`

const handleSSEEvent = useCallback((event: SSEEvent) => {
  if (event.event === "agent_event" || event.event === "agent_status") {
    // Trigger a lightweight refresh
    fetchAll()
  }
}, [fetchAll])

const { connected: sseConnected } = useSSE({
  url: sseUrl,
  onEvent: handleSSEEvent,
  enabled: true,
})

// Adjust poll interval: 5s when SSE connected, 2s when not
useEffect(() => {
  if (sseConnected && pollInterval < 5000) {
    setPollInterval(5000)
  }
}, [sseConnected, pollInterval])
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/app/page.tsx
git commit -m "feat: integrate SSE with fallback polling (5s when connected, 2s fallback)"
```

---

## Chunk 2: Smart Task Routing

### Task 6: Create TF-IDF Smart Router

**Files:**
- Create: `cowork-army/routing.py`
- Test: `cowork-army/tests/test_routing.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_routing.py
import pytest
from routing import SmartRouter


@pytest.fixture
def router():
    agents = [
        {"id": "trade-master", "skills": ["trading", "market analysis", "portfolio"], "description": "Trading orchestrator", "triggers": ["trade", "market"]},
        {"id": "tech-lead", "skills": ["coding", "software", "architecture"], "description": "Software development lead", "triggers": ["code", "develop"]},
        {"id": "clinic-director", "skills": ["medical", "patient", "hospital"], "description": "Medical clinic director", "triggers": ["medical", "health"]},
    ]
    r = SmartRouter()
    r.fit(agents)
    return r


def test_routes_trading_task(router):
    result = router.route("analyze market trends for AAPL stock")
    assert result is not None
    assert result["agent_id"] == "trade-master"
    assert result["score"] > 0


def test_routes_coding_task(router):
    result = router.route("fix the login page bug in React")
    assert result is not None
    assert result["agent_id"] == "tech-lead"


def test_routes_medical_task(router):
    result = router.route("schedule patient appointment at hospital")
    assert result is not None
    assert result["agent_id"] == "clinic-director"


def test_returns_none_for_unrelated(router):
    result = router.route("xyz qwerty asdf")
    # Should return something (best match) or None if below threshold
    # SmartRouter always returns best match, score may be low
    if result:
        assert result["score"] < 0.5


def test_empty_router():
    r = SmartRouter()
    result = r.route("anything")
    assert result is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_routing.py -v`
Expected: FAIL

- [ ] **Step 3: Write implementation**

```python
# cowork-army/routing.py
"""TF-IDF based smart task routing for COWORK.ARMY."""
from typing import Optional
import structlog

logger = structlog.get_logger()

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    HAS_SKLEARN = True
except ImportError:
    HAS_SKLEARN = False


class SmartRouter:
    """Routes tasks to agents using TF-IDF + cosine similarity."""

    THRESHOLD = 0.3  # Minimum similarity to consider a match (spec-defined)

    def __init__(self) -> None:
        self._agents: list[dict] = []
        self._vectorizer: Optional[object] = None
        self._agent_vectors = None
        self._fitted = False

    def fit(self, agents: list[dict]) -> None:
        """Build TF-IDF vectors from agent skills, descriptions, and triggers."""
        if not HAS_SKLEARN or not agents:
            self._agents = agents
            return

        self._agents = agents
        corpus = []
        for a in agents:
            text_parts = [
                a.get("description", ""),
                " ".join(a.get("skills", [])),
                " ".join(a.get("triggers", [])),
                a.get("id", "").replace("-", " "),
            ]
            corpus.append(" ".join(text_parts).lower())

        self._vectorizer = TfidfVectorizer(stop_words="english")
        self._agent_vectors = self._vectorizer.fit_transform(corpus)
        self._fitted = True
        logger.info("smart_router_fitted", agent_count=len(agents))

    def route(self, task_description: str) -> Optional[dict]:
        """Find best matching agent for a task description."""
        if not self._agents:
            return None

        if not self._fitted or not HAS_SKLEARN:
            return self._keyword_fallback(task_description)

        task_vector = self._vectorizer.transform([task_description.lower()])
        similarities = cosine_similarity(task_vector, self._agent_vectors)[0]

        best_idx = similarities.argmax()
        best_score = float(similarities[best_idx])

        if best_score < self.THRESHOLD:
            return self._keyword_fallback(task_description)

        agent = self._agents[best_idx]
        logger.info("smart_route", task=task_description[:50], agent=agent["id"], score=round(best_score, 3))
        return {"agent_id": agent["id"], "score": best_score, "method": "tfidf"}

    def _keyword_fallback(self, task_description: str) -> Optional[dict]:
        """Fallback to keyword matching when TF-IDF fails."""
        desc_lower = task_description.lower()
        best_agent = None
        best_count = 0

        for a in self._agents:
            count = 0
            for trigger in a.get("triggers", []):
                if trigger.lower() in desc_lower:
                    count += 1
            if count > best_count:
                best_count = count
                best_agent = a

        if best_agent and best_count > 0:
            return {"agent_id": best_agent["id"], "score": best_count * 0.1, "method": "keyword"}
        return None
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_routing.py -v`
Expected: 5 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/routing.py cowork-army/tests/test_routing.py
git commit -m "feat: add TF-IDF smart task routing with keyword fallback"
```

---

### Task 7: Wire Smart Router into Commander

**Files:**
- Modify: `cowork-army/commander.py`

- [ ] **Step 1: Read commander.py**

- [ ] **Step 2: Add SmartRouter integration**

```python
# At top of commander.py:
from routing import SmartRouter
import structlog

logger = structlog.get_logger()

_router = SmartRouter()

async def init_router() -> None:
    """Initialize smart router with current agents. Call on startup."""
    db = get_db()
    agents = await db.get_all_agents()
    _router.fit(agents)

async def route_task(task_description: str) -> str:
    """Route task using smart router, fallback to keyword matching."""
    result = _router.route(task_description)
    if result:
        return result["agent_id"]

    # Original keyword fallback (existing code)
    # ... keep existing keyword matching as ultimate fallback ...
    return ""
```

- [ ] **Step 3: Call init_router() from server.py lifespan**

In server.py lifespan, after seeding agents:
```python
from commander import init_router
await init_router()
```

- [ ] **Step 4: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short 2>&1 | tail -5`

- [ ] **Step 5: Commit**

```bash
git add cowork-army/commander.py cowork-army/server.py
git commit -m "feat: wire TF-IDF smart router into commander with init on startup"
```

---

## Chunk 3: Caching, Retry & Database

### Task 8: Create Cache Layer

**Files:**
- Create: `cowork-army/cache.py`
- Test: `cowork-army/tests/test_cache.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_cache.py
import pytest
import time
from cache import app_cache, cached


def test_cache_set_and_get():
    app_cache.set("test_key", "test_value", ttl=60)
    assert app_cache.get("test_key") == "test_value"


def test_cache_returns_none_for_missing():
    assert app_cache.get("nonexistent") is None


def test_cache_expires():
    app_cache.set("expire_key", "value", ttl=0.1)
    time.sleep(0.2)
    assert app_cache.get("expire_key") is None


def test_cache_clear():
    app_cache.set("clear_key", "value", ttl=60)
    app_cache.clear()
    assert app_cache.get("clear_key") is None


def test_cached_decorator():
    call_count = 0

    @cached("test_decorator", ttl=60)
    def expensive():
        nonlocal call_count
        call_count += 1
        return "result"

    assert expensive() == "result"
    assert expensive() == "result"
    assert call_count == 1  # Called only once
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_cache.py -v`

- [ ] **Step 3: Write implementation**

```python
# cowork-army/cache.py
"""In-memory TTL cache for COWORK.ARMY."""
from typing import Any, Optional, Callable
from functools import wraps
from cachetools import TTLCache
import structlog

logger = structlog.get_logger()


class AppCache:
    """Simple TTL-based in-memory cache."""

    def __init__(self, maxsize: int = 1000) -> None:
        self._stores: dict[str, TTLCache] = {}
        self._maxsize = maxsize

    def _get_store(self, ttl: float) -> TTLCache:
        key = str(ttl)
        if key not in self._stores:
            self._stores[key] = TTLCache(maxsize=self._maxsize, ttl=ttl)
        return self._stores[key]

    def set(self, key: str, value: Any, ttl: float = 60) -> None:
        store = self._get_store(ttl)
        store[key] = value

    def get(self, key: str) -> Optional[Any]:
        for store in self._stores.values():
            if key in store:
                return store[key]
        return None

    def clear(self) -> None:
        for store in self._stores.values():
            store.clear()
        logger.info("cache_cleared")


# Global cache instance
app_cache = AppCache()


def cached(key_prefix: str, ttl: float = 60) -> Callable:
    """Decorator for caching function results."""
    def decorator(func: Callable) -> Callable:
        @wraps(func)
        def wrapper(*args, **kwargs):
            cache_key = f"{key_prefix}:{hash((args, tuple(sorted(kwargs.items()))))}"
            result = app_cache.get(cache_key)
            if result is not None:
                return result
            result = func(*args, **kwargs)
            app_cache.set(cache_key, result, ttl=ttl)
            return result
        return wrapper
    return decorator
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_cache.py -v`
Expected: 5 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/cache.py cowork-army/tests/test_cache.py
git commit -m "feat: add in-memory TTL cache layer with decorator"
```

---

### Task 9: Add Tenacity Retry to LLM Calls

**Files:**
- Modify: `cowork-army/runner.py`

- [ ] **Step 1: Read runner.py, find the LLM chat call in _run()**

- [ ] **Step 2: Wrap LLM call with tenacity retry**

```python
# At top of runner.py, add:
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

# Create a retry-wrapped LLM call function:
@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=1, max=8),
    retry=retry_if_exception_type((ConnectionError, TimeoutError, OSError)),
    reraise=True,
)
def _llm_chat_with_retry(provider, messages, system_prompt):
    """Call LLM provider with automatic retry on transient errors."""
    return provider.chat(messages, system=system_prompt)
```

Replace the direct `provider.chat(...)` call in `_run()` with `_llm_chat_with_retry(provider, messages, system_prompt)`.

- [ ] **Step 3: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short 2>&1 | tail -5`

- [ ] **Step 4: Commit**

```bash
git add cowork-army/runner.py
git commit -m "feat: add tenacity retry (3 attempts, exponential backoff) for LLM calls"
```

---

### Task 10: Add Event Retention Purge

**Files:**
- Modify: `cowork-army/database/repository.py`
- Modify: `cowork-army/autonomous.py`
- Test: `cowork-army/tests/test_event_retention.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_event_retention.py
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timedelta, timezone


@pytest.mark.asyncio
async def test_purge_old_events_deletes_expired():
    from database.repository import Database
    db = Database.__new__(Database)
    db._sf = AsyncMock()

    session = AsyncMock()
    db._sf.return_value.__aenter__ = AsyncMock(return_value=session)
    db._sf.return_value.__aexit__ = AsyncMock(return_value=False)

    result = MagicMock()
    result.rowcount = 5
    session.execute.return_value = result

    count = await db.purge_old_events(days=7)
    assert count == 5
    session.execute.assert_called_once()
    session.commit.assert_called_once()
```

- [ ] **Step 2: Add purge_old_events to repository.py**

```python
# In Database class:
async def purge_old_events(self, days: int = 7) -> int:
    """Delete events older than N days. Returns count of deleted rows."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    async with self._sf() as session:
        result = await session.execute(
            delete(Event).where(Event.timestamp < cutoff)
        )
        await session.commit()
        return result.rowcount
```

Add `from datetime import timedelta` to imports if not present.

- [ ] **Step 3: Wire into autonomous loop**

In `autonomous.py`, in `_tick()`, add periodic purge (every 100 ticks):

```python
# At start of _tick():
if self._tick_count % 100 == 0:
    try:
        purged = await db.purge_old_events(days=7)
        if purged > 0:
            logger.info("events_purged", count=purged)
    except Exception as e:
        logger.warning("purge_failed", error=str(e))
```

- [ ] **Step 4: Run tests**

Run: `cd cowork-army && python -m pytest tests/test_event_retention.py -v`

- [ ] **Step 5: Commit**

```bash
git add cowork-army/database/repository.py cowork-army/autonomous.py cowork-army/tests/test_event_retention.py
git commit -m "feat: add event retention purge (7 days) triggered every 100 ticks"
```

---

### Task 11: Add Database Index Improvements

**Files:**
- Modify: `cowork-army/database/models.py`

- [ ] **Step 1: Read models.py**

- [ ] **Step 2: Add missing indexes**

```python
# In Event model, add index on agent_id:
agent_id: Mapped[str] = mapped_column(String, nullable=True, index=True)

# In Task model, add index on created_at:
created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, default=_utcnow, index=True)
```

Note: These are additive changes. Run `alembic revision --autogenerate` in production to create migration.

- [ ] **Step 3: Commit**

```bash
git add cowork-army/database/models.py
git commit -m "feat: add database indexes on events.agent_id and tasks.created_at"
```

---

### Task 12: Wire Cache into Runner and Server

**Files:**
- Modify: `cowork-army/runner.py`
- Modify: `cowork-army/server.py`

- [ ] **Step 1: Cache workspace context in runner.py**

In `_workspace_context()`, wrap the file-reading logic with cache:

```python
from cache import app_cache

def _workspace_context(agent_id: str) -> str:
    cache_key = f"workspace:{agent_id}"
    cached = app_cache.get(cache_key)
    if cached is not None:
        return cached

    # ... existing workspace context building logic ...

    app_cache.set(cache_key, result, ttl=60)  # 60s TTL
    return result
```

- [ ] **Step 2: Cache agent registry in server.py**

In the `GET /api/agents` endpoint:
```python
from cache import app_cache

@app.get("/api/agents")
async def get_agents():
    cached = app_cache.get("all_agents")
    if cached is not None:
        return cached
    db = get_db()
    agents = await db.get_all_agents()
    app_cache.set("all_agents", agents, ttl=300)  # 5 min TTL
    return agents
```

Invalidate cache on agent create/update/delete:
```python
app_cache.set("all_agents", None, ttl=0)  # Or just delete
```

- [ ] **Step 3: Cache LLM provider config**

In server.py, in the settings/api-key-status endpoint:
```python
@app.get("/api/settings/api-key-status")
async def api_key_status():
    cached = app_cache.get("llm_provider_config")
    if cached is not None:
        return cached
    # ... existing logic to build config ...
    app_cache.set("llm_provider_config", result, ttl=600)  # 10 min TTL
    return result
```

Invalidate on provider/key change:
```python
# In POST /api/settings/api-key and POST /api/settings/llm-provider:
app_cache.set("llm_provider_config", None, ttl=0)
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/runner.py cowork-army/server.py
git commit -m "feat: wire TTL cache for workspace context (60s) and agent registry (300s)"
```

---

### Task 13: Add DB Retry and Tool Timeout Configuration

**Files:**
- Modify: `cowork-army/database/connection.py`
- Modify: `cowork-army/tools.py`

- [ ] **Step 1: Add DB connection retry**

In `connection.py`, add `pool_pre_ping=True` (already done in Phase 1) and add retry on session creation:

```python
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
from sqlalchemy.exc import OperationalError

# Wrap the session factory with retry logic
_original_sf = async_session_factory

@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=0.5, min=0.5, max=4),
    retry=retry_if_exception_type(OperationalError),
    reraise=True,
)
async def resilient_session():
    return _original_sf()
```

Note: Since `async_session_factory` is a sessionmaker, retry should be at the query level in repository.py. Add a helper:

```python
# In repository.py, add retry decorator for DB operations:
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
from sqlalchemy.exc import OperationalError, InterfaceError

db_retry = retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=0.5, min=0.5, max=4),
    retry=retry_if_exception_type((OperationalError, InterfaceError, OSError)),
    reraise=True,
)
```

Apply to key methods like `get_all_agents`, `add_event`, `create_task`.

- [ ] **Step 2: Add configurable tool timeout in tools.py**

```python
# At top of tools.py:
TOOL_TIMEOUTS = {
    "run_command": 30,
    "read_file": 10,
    "write_file": 10,
    "list_dir": 10,
    "search_files": 15,
}

# LLM-related operations get longer timeout (used in runner.py)
LLM_TOOL_TIMEOUT = 120  # 2 minutes for LLM calls

# In run_command():
def run_command(agent_id: str, command: str) -> dict:
    timeout = TOOL_TIMEOUTS.get("run_command", 30)
    # ... existing logic using timeout ...
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/database/connection.py cowork-army/database/repository.py cowork-army/tools.py
git commit -m "feat: add DB retry on transient errors and configurable tool timeouts"
```

---

### Task 14: Add Selective Queries and Transaction Support

**Files:**
- Modify: `cowork-army/database/repository.py`

- [ ] **Step 1: Add selective query for agent statuses**

```python
async def get_agent_ids_and_status(self) -> list[dict]:
    """Fetch only agent id and is_base fields (lightweight)."""
    async with self._sf() as session:
        result = await session.execute(
            select(Agent.id, Agent.name, Agent.is_base)
        )
        return [{"id": r.id, "name": r.name, "is_base": r.is_base} for r in result.all()]
```

- [ ] **Step 2: Add transaction-wrapped task creation with event**

```python
async def create_task_with_event(self, title: str, description: str, assigned_to: str, priority: str) -> dict:
    """Create task and log event atomically."""
    async with self._sf() as session:
        async with session.begin():
            task = Task(title=title, description=description, assigned_to=assigned_to, priority=priority, status="pending")
            session.add(task)
            await session.flush()  # Get task.id

            event = Event(agent_id=assigned_to or "system", message=f"Task created: {title}", type="task_created")
            session.add(event)

        return self._task_to_dict(task)
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/database/repository.py
git commit -m "feat: add selective queries and transaction-wrapped task creation"
```

---

### Task 15: Final Test Suite Verification

- [ ] **Step 1: Run full backend test suite**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short 2>&1 | tail -10`
Expected: All new tests pass, pre-existing failures unchanged

- [ ] **Step 2: Run frontend build**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -10`
Expected: Build passes

- [ ] **Step 3: Run frontend tests**

Run: `cd cowork-army/frontend && npx vitest run 2>&1 | tail -10`
Expected: All pass

- [ ] **Step 4: Commit any fixes**

```bash
git add cowork-army/ cowork-army/frontend/
git commit -m "chore: phase 3 architecture improvements complete"
```
