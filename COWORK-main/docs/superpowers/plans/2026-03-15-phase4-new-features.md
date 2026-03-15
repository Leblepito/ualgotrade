# Phase 4: New Features — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add LLM cost tracking, task timeline history, live dashboard enhancements, and 3D scene improvements to COWORK.ARMY.

**Architecture:** Two new DB tables (llm_usage, task_history) with repository methods. Cost tracking hooks into runner.py after each LLM call. Task history auto-logs status transitions. Frontend gets new dashboard widgets via SSE + API endpoints. 3D scene gets hover tooltips and click-to-detail.

**Tech Stack:** SQLAlchemy 2.0 (new models), FastAPI endpoints, React components, Three.js/R3F (Html from drei)

**Spec:** `docs/superpowers/specs/2026-03-15-cowork-army-optimization-design.md` — Phase 4

---

## File Structure

### New Files (Backend)
| File | Responsibility |
|------|---------------|
| `cowork-army/database/models.py` | Add LlmUsage + TaskHistory models |
| `cowork-army/cost_tracking.py` | LLM pricing config + cost calculation |
| `cowork-army/tests/test_cost_tracking.py` | Cost calculation tests |
| `cowork-army/tests/test_task_history.py` | Task history tests |

### New Files (Frontend)
| File | Responsibility |
|------|---------------|
| `frontend/components/cowork-army/CostDashboard.tsx` | LLM cost chart widget |
| `frontend/components/cowork-army/TaskTimeline.tsx` | Task status timeline |
| `frontend/components/cowork-army/SystemHealth.tsx` | System health widget |
| `frontend/components/cowork-army/AgentTooltip.tsx` | 3D hover tooltip |

### Modified Files
| File | Changes |
|------|---------|
| `cowork-army/database/repository.py` | Add CRUD for llm_usage + task_history |
| `cowork-army/database/connection.py` | init_db creates new tables |
| `cowork-army/runner.py` | Record token usage after each LLM call |
| `cowork-army/server.py` | New API endpoints for usage, history, dashboard |
| `cowork-army/llm_providers.py` | Extract token counts from responses |
| `frontend/app/page.tsx` | Add dashboard tab/overlay |
| `frontend/lib/cowork-api.ts` | New API client functions |
| `frontend/components/cowork-army/CoworkOffice3D.tsx` | Tooltip on hover |

---

## Chunk 1: LLM Cost Tracking (Backend)

### Task 1: Add LlmUsage and TaskHistory DB Models

**Files:**
- Modify: `cowork-army/database/models.py`

- [ ] **Step 1: Add new models to models.py**

```python
# Add after Event class in models.py:
from sqlalchemy import Numeric, ForeignKey

class LlmUsage(Base):
    __tablename__ = "llm_usage"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    agent_id: Mapped[str] = mapped_column(String(100), nullable=True)
    provider: Mapped[str] = mapped_column(String(30), nullable=False)
    model: Mapped[str] = mapped_column(String(100), nullable=False)
    input_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cost_usd: Mapped[float] = mapped_column(Numeric(10, 6), nullable=False, default=0)
    timestamp: Mapped[datetime] = mapped_column(TIMESTAMPTZ, default=_utcnow)

    __table_args__ = (
        Index("ix_llm_usage_agent_ts", "agent_id", "timestamp"),
        Index("ix_llm_usage_ts", "timestamp"),
    )


class TaskHistory(Base):
    __tablename__ = "task_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    task_id: Mapped[str] = mapped_column(String(100), nullable=False)
    old_status: Mapped[str] = mapped_column(String(30), nullable=True)
    new_status: Mapped[str] = mapped_column(String(30), nullable=False)
    changed_by: Mapped[str] = mapped_column(String(100), default="system")
    changed_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, default=_utcnow)

    __table_args__ = (
        Index("ix_task_history_task", "task_id"),
        Index("ix_task_history_ts", "changed_at"),
    )
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/database/models.py
git commit -m "feat: add LlmUsage and TaskHistory database models"
```

---

### Task 2: Create Cost Tracking Module

**Files:**
- Create: `cowork-army/cost_tracking.py`
- Test: `cowork-army/tests/test_cost_tracking.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_cost_tracking.py
import pytest
from cost_tracking import calculate_cost, PRICING


def test_pricing_has_known_models():
    assert "claude-sonnet-4-20250514" in PRICING
    assert "gemini-2.5-pro" in PRICING


def test_calculate_cost_anthropic():
    cost = calculate_cost("claude-sonnet-4-20250514", input_tokens=1000, output_tokens=500)
    assert cost > 0
    assert isinstance(cost, float)


def test_calculate_cost_gemini():
    cost = calculate_cost("gemini-2.5-pro", input_tokens=1000, output_tokens=500)
    assert cost > 0


def test_calculate_cost_unknown_model():
    cost = calculate_cost("unknown-model", input_tokens=1000, output_tokens=500)
    assert cost == 0.0


def test_calculate_cost_zero_tokens():
    cost = calculate_cost("claude-sonnet-4-20250514", input_tokens=0, output_tokens=0)
    assert cost == 0.0
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_cost_tracking.py -v`

- [ ] **Step 3: Write implementation**

```python
# cowork-army/cost_tracking.py
"""LLM cost tracking and pricing for COWORK.ARMY."""

# Pricing per 1M tokens (USD)
PRICING: dict[str, dict[str, float]] = {
    "claude-sonnet-4-20250514": {"input": 3.0, "output": 15.0},
    "claude-haiku-4-5-20251001": {"input": 0.80, "output": 4.0},
    "gemini-2.5-pro": {"input": 1.25, "output": 10.0},
    "gemini-2.5-flash": {"input": 0.15, "output": 0.60},
}


def calculate_cost(model: str, input_tokens: int, output_tokens: int) -> float:
    """Calculate USD cost for a given model and token counts."""
    if model not in PRICING:
        return 0.0
    rates = PRICING[model]
    input_cost = (input_tokens / 1_000_000) * rates["input"]
    output_cost = (output_tokens / 1_000_000) * rates["output"]
    return round(input_cost + output_cost, 6)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_cost_tracking.py -v`
Expected: 5 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/cost_tracking.py cowork-army/tests/test_cost_tracking.py
git commit -m "feat: add LLM cost tracking with per-model pricing"
```

---

### Task 3: Add Repository Methods for LlmUsage and TaskHistory

**Files:**
- Modify: `cowork-army/database/repository.py`
- Test: `cowork-army/tests/test_task_history.py`

- [ ] **Step 1: Write the test**

```python
# cowork-army/tests/test_task_history.py
import pytest
from unittest.mock import AsyncMock, MagicMock


@pytest.mark.asyncio
async def test_record_llm_usage():
    from database.repository import Database
    db = Database.__new__(Database)
    db._sf = AsyncMock()
    session = AsyncMock()
    db._sf.return_value.__aenter__ = AsyncMock(return_value=session)
    db._sf.return_value.__aexit__ = AsyncMock(return_value=False)

    await db.record_llm_usage(
        agent_id="test-agent",
        provider="anthropic",
        model="claude-sonnet-4-20250514",
        input_tokens=100,
        output_tokens=50,
        cost_usd=0.001,
    )
    session.add.assert_called_once()
    session.commit.assert_called_once()


@pytest.mark.asyncio
async def test_record_task_transition():
    from database.repository import Database
    db = Database.__new__(Database)
    db._sf = AsyncMock()
    session = AsyncMock()
    db._sf.return_value.__aenter__ = AsyncMock(return_value=session)
    db._sf.return_value.__aexit__ = AsyncMock(return_value=False)

    await db.record_task_transition(
        task_id="task-1",
        old_status="pending",
        new_status="working",
        changed_by="test-agent",
    )
    session.add.assert_called_once()
    session.commit.assert_called_once()
```

- [ ] **Step 2: Add repository methods**

```python
# Add to Database class in repository.py:
from database.models import LlmUsage, TaskHistory

async def record_llm_usage(self, agent_id: str, provider: str, model: str,
                           input_tokens: int, output_tokens: int, cost_usd: float) -> None:
    """Record LLM API usage for cost tracking."""
    async with self._sf() as session:
        session.add(LlmUsage(
            agent_id=agent_id, provider=provider, model=model,
            input_tokens=input_tokens, output_tokens=output_tokens, cost_usd=cost_usd,
        ))
        await session.commit()

async def get_usage_summary(self, period: str = "day") -> dict:
    """Get aggregated LLM usage. period: day, week, month."""
    from sqlalchemy import func
    from datetime import timedelta
    delta = {"day": 1, "week": 7, "month": 30}.get(period, 1)
    cutoff = datetime.now(timezone.utc) - timedelta(days=delta)
    async with self._sf() as session:
        result = await session.execute(
            select(
                func.sum(LlmUsage.input_tokens).label("total_input"),
                func.sum(LlmUsage.output_tokens).label("total_output"),
                func.sum(LlmUsage.cost_usd).label("total_cost"),
                func.count(LlmUsage.id).label("call_count"),
            ).where(LlmUsage.timestamp >= cutoff)
        )
        row = result.one()
        return {
            "period": period,
            "total_input_tokens": int(row.total_input or 0),
            "total_output_tokens": int(row.total_output or 0),
            "total_cost_usd": float(row.total_cost or 0),
            "call_count": int(row.call_count or 0),
        }

async def get_usage_by_agent(self, agent_id: str) -> list[dict]:
    """Get LLM usage breakdown for a specific agent."""
    async with self._sf() as session:
        result = await session.execute(
            select(LlmUsage)
            .where(LlmUsage.agent_id == agent_id)
            .order_by(LlmUsage.timestamp.desc())
            .limit(100)
        )
        return [{"provider": r.provider, "model": r.model, "input_tokens": r.input_tokens,
                 "output_tokens": r.output_tokens, "cost_usd": float(r.cost_usd),
                 "timestamp": r.timestamp.isoformat()} for r in result.scalars().all()]

async def record_task_transition(self, task_id: str, old_status: str | None,
                                  new_status: str, changed_by: str = "system") -> None:
    """Record a task status change for timeline."""
    async with self._sf() as session:
        session.add(TaskHistory(
            task_id=task_id, old_status=old_status,
            new_status=new_status, changed_by=changed_by,
        ))
        await session.commit()

async def get_task_history(self, task_id: str) -> list[dict]:
    """Get full status transition history for a task."""
    async with self._sf() as session:
        result = await session.execute(
            select(TaskHistory)
            .where(TaskHistory.task_id == task_id)
            .order_by(TaskHistory.changed_at.asc())
        )
        return [{"old_status": r.old_status, "new_status": r.new_status,
                 "changed_by": r.changed_by, "changed_at": r.changed_at.isoformat()}
                for r in result.scalars().all()]
```

- [ ] **Step 3: Run tests**

Run: `cd cowork-army && python -m pytest tests/test_task_history.py -v`
Expected: 2 passed

- [ ] **Step 4: Commit**

```bash
git add cowork-army/database/repository.py cowork-army/tests/test_task_history.py
git commit -m "feat: add repository methods for LLM usage and task history"
```

---

### Task 4: Hook Cost Tracking into Runner

**Files:**
- Modify: `cowork-army/runner.py`
- Modify: `cowork-army/llm_providers.py`

- [ ] **Step 1: Read llm_providers.py to understand response format**

Check how Anthropic and Gemini return token usage in their responses.

- [ ] **Step 2: Add token extraction to LLM providers**

In `llm_providers.py`, add a method to each provider to extract usage:

```python
# In AnthropicProvider:
def get_last_usage(self) -> dict:
    """Extract token usage from last response."""
    if hasattr(self, '_last_response') and self._last_response:
        usage = getattr(self._last_response, 'usage', None)
        if usage:
            return {"input_tokens": usage.input_tokens, "output_tokens": usage.output_tokens}
    return {"input_tokens": 0, "output_tokens": 0}

# In GeminiProvider:
def get_last_usage(self) -> dict:
    if hasattr(self, '_last_response') and self._last_response:
        meta = getattr(self._last_response, 'usage_metadata', None)
        if meta:
            return {"input_tokens": getattr(meta, 'prompt_token_count', 0),
                    "output_tokens": getattr(meta, 'candidates_token_count', 0)}
    return {"input_tokens": 0, "output_tokens": 0}
```

Store `self._last_response` in the `chat()` method of each provider.

- [ ] **Step 3: Add cost recording in runner.py**

In `_run()`, after each LLM chat call:

```python
from cost_tracking import calculate_cost

# After provider.chat():
usage = provider.get_last_usage()
if usage["input_tokens"] > 0 or usage["output_tokens"] > 0:
    model_name = os.environ.get("LLM_MODEL", "claude-sonnet-4-20250514")
    cost = calculate_cost(model_name, usage["input_tokens"], usage["output_tokens"])
    try:
        _sync_db(db.record_llm_usage(
            agent_id=proc.agent_id, provider=provider_name,
            model=model_name, input_tokens=usage["input_tokens"],
            output_tokens=usage["output_tokens"], cost_usd=cost,
        ))
    except Exception as e:
        logger.warning("cost_tracking_failed", error=str(e))
```

- [ ] **Step 4: Hook task status transitions**

In `server.py`, wherever task status changes (update_task endpoint), add:
```python
await db.record_task_transition(task_id, old_status, new_status, changed_by="user")
```

- [ ] **Step 5: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short 2>&1 | tail -5`

- [ ] **Step 6: Commit**

```bash
git add cowork-army/runner.py cowork-army/llm_providers.py cowork-army/server.py
git commit -m "feat: hook LLM cost tracking into runner and task history into server"
```

---

### Task 5: Add API Endpoints for Usage and History

**Files:**
- Modify: `cowork-army/server.py`

- [ ] **Step 1: Add usage endpoints**

```python
@app.get("/api/usage/summary")
async def usage_summary(period: str = "day"):
    db = get_db()
    return await db.get_usage_summary(period)

@app.get("/api/usage/by-agent/{agent_id}")
async def usage_by_agent(agent_id: str):
    db = get_db()
    return await db.get_usage_by_agent(agent_id)

@app.get("/api/tasks/{task_id}/history")
async def task_history(task_id: str):
    db = get_db()
    return await db.get_task_history(task_id)
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/server.py
git commit -m "feat: add API endpoints for LLM usage summary and task history"
```

---

## Chunk 2: Frontend Dashboard Widgets

### Task 6: Add API Client Functions

**Files:**
- Modify: `cowork-army/frontend/lib/cowork-api.ts`

- [ ] **Step 1: Add types and functions**

```typescript
// Add types:
export interface UsageSummary {
  period: string
  total_input_tokens: number
  total_output_tokens: number
  total_cost_usd: number
  call_count: number
}

export interface TaskHistoryEntry {
  old_status: string | null
  new_status: string
  changed_by: string
  changed_at: string
}

// Add functions:
export async function getUsageSummary(period = "day"): Promise<UsageSummary> {
  return coworkFetch<UsageSummary>(`/usage/summary?period=${period}`)
}

export async function getUsageByAgent(agentId: string) {
  return coworkFetch<Record<string, unknown>[]>(`/usage/by-agent/${agentId}`)
}

export async function getTaskHistory(taskId: string): Promise<TaskHistoryEntry[]> {
  return coworkFetch<TaskHistoryEntry[]>(`/tasks/${taskId}/history`)
}
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/lib/cowork-api.ts
git commit -m "feat: add API client functions for usage summary and task history"
```

---

### Task 7: Create CostDashboard Component

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/CostDashboard.tsx`

- [ ] **Step 1: Create component**

```tsx
// cowork-army/frontend/components/cowork-army/CostDashboard.tsx
"use client"
import { useState, useEffect, memo } from "react"
import { getUsageSummary, type UsageSummary } from "../../lib/cowork-api"

function CostDashboardInner() {
  const [summary, setSummary] = useState<UsageSummary | null>(null)
  const [period, setPeriod] = useState("day")

  useEffect(() => {
    getUsageSummary(period).then(setSummary).catch(() => {})
  }, [period])

  if (!summary) return <div className="text-xs text-slate-500 animate-pulse">Loading costs...</div>

  return (
    <div className="bg-[#0f1219] border border-[#1e293b] rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-amber-400">LLM Costs</h3>
        <div className="flex gap-1">
          {["day", "week", "month"].map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-2 py-0.5 rounded text-[10px] ${period === p ? "bg-amber-500 text-black" : "bg-[#1e293b] text-slate-400"}`}>
              {p}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-[10px] text-slate-500 uppercase">Total Cost</p>
          <p className="text-lg font-bold text-green-400">${summary.total_cost_usd.toFixed(4)}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500 uppercase">API Calls</p>
          <p className="text-lg font-bold text-cyan-400">{summary.call_count}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500 uppercase">Input Tokens</p>
          <p className="text-sm font-mono text-slate-300">{summary.total_input_tokens.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500 uppercase">Output Tokens</p>
          <p className="text-sm font-mono text-slate-300">{summary.total_output_tokens.toLocaleString()}</p>
        </div>
      </div>
    </div>
  )
}

const CostDashboard = memo(CostDashboardInner)
export default CostDashboard
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/CostDashboard.tsx
git commit -m "feat: add CostDashboard component with period toggle"
```

---

### Task 8: Create SystemHealth Component

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/SystemHealth.tsx`

- [ ] **Step 1: Create component**

```tsx
// cowork-army/frontend/components/cowork-army/SystemHealth.tsx
"use client"
import { memo } from "react"
import type { AgentStatus } from "../../lib/cowork-api"

interface SystemHealthProps {
  statuses: Record<string, AgentStatus>
  sseConnected?: boolean
}

function SystemHealthInner({ statuses, sseConnected }: SystemHealthProps) {
  const agents = Object.values(statuses)
  const active = agents.filter(a => a.status === "working" || a.status === "coding" || a.status === "thinking").length
  const idle = agents.filter(a => a.status === "idle" || !a.status).length
  const errors = agents.filter(a => a.status === "error").length

  return (
    <div className="bg-[#0f1219] border border-[#1e293b] rounded-lg p-4">
      <h3 className="text-sm font-bold text-amber-400 mb-3">System Health</h3>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-[10px] text-slate-500 uppercase">Active</p>
          <p className="text-lg font-bold text-green-400">{active}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500 uppercase">Idle</p>
          <p className="text-lg font-bold text-slate-400">{idle}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500 uppercase">Errors</p>
          <p className="text-lg font-bold text-red-400">{errors}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500 uppercase">SSE</p>
          <p className={`text-lg font-bold ${sseConnected ? "text-green-400" : "text-yellow-400"}`}>
            {sseConnected ? "Live" : "Polling"}
          </p>
        </div>
      </div>
    </div>
  )
}

const SystemHealth = memo(SystemHealthInner)
export default SystemHealth
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/SystemHealth.tsx
git commit -m "feat: add SystemHealth dashboard widget"
```

---

### Task 9: Create AgentTooltip for 3D Hover

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/AgentTooltip.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/CoworkOffice3D.tsx`

- [ ] **Step 1: Create tooltip component**

```tsx
// cowork-army/frontend/components/cowork-army/AgentTooltip.tsx
"use client"
import { memo } from "react"
import { Html } from "@react-three/drei"

interface AgentTooltipProps {
  name: string
  status: string
  task?: string
  position: [number, number, number]
  visible: boolean
}

function AgentTooltipInner({ name, status, task, position, visible }: AgentTooltipProps) {
  if (!visible) return null

  return (
    <Html position={[position[0], position[1] + 2.5, position[2]]} center>
      <div className="bg-[#0f1219]/95 border border-[#334155] rounded-lg px-3 py-2 pointer-events-none whitespace-nowrap"
        style={{ transform: "translateY(-100%)" }}>
        <p className="text-xs font-bold text-amber-400">{name}</p>
        <p className="text-[10px] text-slate-400">{status}</p>
        {task && <p className="text-[10px] text-slate-500 max-w-[200px] truncate">{task}</p>}
      </div>
    </Html>
  )
}

const AgentTooltip = memo(AgentTooltipInner)
export default AgentTooltip
```

- [ ] **Step 2: Add hover state to CoworkOffice3D**

In `CoworkOffice3D.tsx`, inside `InnerScene`:

```tsx
const [hoveredAgent, setHoveredAgent] = useState<string | null>(null)

// In AgentNode, add pointer events:
<group
  onPointerOver={() => setHoveredAgent(agent.id)}
  onPointerOut={() => setHoveredAgent(null)}
>
  {/* existing AgentNode content */}
  <AgentTooltip
    name={agent.name}
    status={status?.status || "idle"}
    task={status?.task || undefined}
    position={deskPos}
    visible={hoveredAgent === agent.id}
  />
</group>
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/AgentTooltip.tsx cowork-army/frontend/components/cowork-army/CoworkOffice3D.tsx
git commit -m "feat: add 3D agent hover tooltip with name, status, task"
```

---

### Task 10: Integrate Dashboard Widgets into Page

**Files:**
- Modify: `cowork-army/frontend/app/page.tsx`

- [ ] **Step 1: Import and add widgets to the right panel or agent detail overlay**

```tsx
import CostDashboard from "../components/cowork-army/CostDashboard"
import SystemHealth from "../components/cowork-army/SystemHealth"

// Add below the agent detail overlay or in the EventPanel area:
// Option: Add as collapsible sections in the right panel
// Or: Add as a dashboard overlay toggled by a button

// Simple approach: add below EventPanel in the right column
<div className="flex flex-col gap-3 p-3">
  <SystemHealth statuses={statuses} />
  <CostDashboard />
</div>
```

- [ ] **Step 2: Verify build**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -10`

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/app/page.tsx
git commit -m "feat: integrate CostDashboard and SystemHealth into main page"
```

---

### Task 11: Final Verification

- [ ] **Step 1: Run full backend tests**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short 2>&1 | tail -10`

- [ ] **Step 2: Run frontend build**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -10`

- [ ] **Step 3: Run frontend tests**

Run: `cd cowork-army/frontend && npx vitest run 2>&1 | tail -10`

- [ ] **Step 4: Commit any fixes**

```bash
git commit -m "chore: phase 4 new features complete"
```
