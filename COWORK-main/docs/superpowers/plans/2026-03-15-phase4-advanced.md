# Phase 4 Advanced Features — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add budget alerts, task timeline with filters, and click-to-detail agent sidebar to COWORK.ARMY.

**Architecture:** Budget check is a pure function fed by a DB query; SSE broadcasts warnings. Task filters added to existing list endpoint. Detail sidebar replaces EventPanel when an agent is selected.

**Tech Stack:** FastAPI, SQLAlchemy, React 19, Three.js/R3F (drei Html), Tailwind

**Spec:** `docs/superpowers/specs/2026-03-15-phase4-advanced-design.md`

---

## Chunk 1: Budget Alert (Backend + Frontend)

### Task 1: Add Budget Status Function + Daily Spend Query

**Files:**
- Modify: `cowork-army/cost_tracking.py`
- Modify: `cowork-army/database/repository.py`
- Test: `cowork-army/tests/test_cost_tracking.py`

- [ ] **Step 1: Add test for get_budget_status**

```python
# Append to cowork-army/tests/test_cost_tracking.py
from cost_tracking import get_budget_status

def test_budget_status_normal():
    result = get_budget_status(daily_spend=3.0, limit=10.0)
    assert result["percent"] == 30.0
    assert not result["warning"]
    assert not result["exceeded"]

def test_budget_status_warning():
    result = get_budget_status(daily_spend=8.5, limit=10.0)
    assert result["warning"]
    assert not result["exceeded"]

def test_budget_status_exceeded():
    result = get_budget_status(daily_spend=12.0, limit=10.0)
    assert result["warning"]
    assert result["exceeded"]

def test_budget_disabled_zero_limit():
    result = get_budget_status(daily_spend=5.0, limit=0.0)
    assert not result["warning"]
    assert not result["exceeded"]

def test_budget_no_spend():
    result = get_budget_status(daily_spend=0.0, limit=10.0)
    assert result["percent"] == 0.0
```

- [ ] **Step 2: Implement get_budget_status**

```python
# Add to cowork-army/cost_tracking.py:
import os

def get_budget_status(daily_spend: float, limit: float | None = None) -> dict:
    """Pure function: compute budget status from spend and limit."""
    if limit is None:
        limit = float(os.environ.get("LLM_BUDGET_LIMIT_USD", "10.0"))
    if limit <= 0:
        return {"total": daily_spend, "limit": 0, "percent": 0, "warning": False, "exceeded": False}
    percent = round((daily_spend / limit) * 100, 1)
    return {
        "total": round(daily_spend, 6),
        "limit": limit,
        "percent": percent,
        "warning": percent >= 80,
        "exceeded": percent >= 100,
    }
```

- [ ] **Step 3: Add get_daily_spend to repository**

```python
# Add to Database class in repository.py:
async def get_daily_spend(self) -> float:
    """Sum today's LLM costs."""
    from sqlalchemy import func
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    async with self._sf() as session:
        result = await session.execute(
            select(func.coalesce(func.sum(LlmUsage.cost_usd), 0)).where(LlmUsage.timestamp >= today_start)
        )
        return float(result.scalar())
```

- [ ] **Step 4: Run tests**

Run: `cd cowork-army && python -m pytest tests/test_cost_tracking.py -v`

- [ ] **Step 5: Commit**

```bash
git add cowork-army/cost_tracking.py cowork-army/database/repository.py cowork-army/tests/test_cost_tracking.py
git commit -m "feat: add budget status function and daily spend query"
```

---

### Task 2: Wire Budget Check into Runner + Add API Endpoint

**Files:**
- Modify: `cowork-army/runner.py`
- Modify: `cowork-army/server.py`

- [ ] **Step 1: Add budget check after cost recording in runner.py**

In `_run()`, after the existing cost recording block, add:

```python
from cost_tracking import get_budget_status
from sse import broadcaster

# After cost recording try/except block:
try:
    daily = _sync_db(db.get_daily_spend())
    budget = get_budget_status(daily)
    if budget["warning"]:
        import asyncio
        loop = get_event_loop()
        asyncio.run_coroutine_threadsafe(
            broadcaster.broadcast("budget_warning", budget), loop
        )
except Exception as e:
    logger.warning("budget_check_failed", error=str(e))
```

- [ ] **Step 2: Add budget endpoint to server.py**

```python
from cost_tracking import get_budget_status

@app.get("/api/usage/budget")
async def usage_budget():
    db = get_db()
    daily = await db.get_daily_spend()
    return get_budget_status(daily)

@app.post("/api/settings/budget")
async def set_budget(request: Request):
    form = await request.form()
    limit = float(form.get("limit", "10.0"))
    if limit < 0:
        raise ValidationError("Budget limit must be >= 0")
    os.environ["LLM_BUDGET_LIMIT_USD"] = str(limit)
    return {"status": "updated", "limit": limit}
```

- [ ] **Step 3: Run tests**

Run: `cd cowork-army && python -m pytest tests/ --tb=short 2>&1 | tail -5`

- [ ] **Step 4: Commit**

```bash
git add cowork-army/runner.py cowork-army/server.py
git commit -m "feat: wire budget check into runner and add budget API endpoints"
```

---

### Task 3: Add Budget Bar to Frontend

**Files:**
- Modify: `cowork-army/frontend/lib/cowork-api.ts`
- Modify: `cowork-army/frontend/app/page.tsx`
- Modify: `cowork-army/frontend/hooks/useSSE.ts`

- [ ] **Step 1: Add budget API types and function**

```typescript
// Add to cowork-api.ts:
export interface BudgetStatus {
  total: number; limit: number; percent: number; warning: boolean; exceeded: boolean
}
export async function getUsageBudget(): Promise<BudgetStatus> {
  return coworkFetch<BudgetStatus>("/usage/budget")
}
```

- [ ] **Step 2: Add budget_warning to useSSE.ts**

In useSSE.ts, add `"budget_warning"` to the event listener array.

- [ ] **Step 3: Add budget bar to page.tsx header**

Read page.tsx. Add budget state and display:

```tsx
import { getUsageBudget, type BudgetStatus } from "../lib/cowork-api"

const [budget, setBudget] = useState<BudgetStatus | null>(null)

// In fetchAll, add: getUsageBudget().then(setBudget).catch(() => {})
// In SSE handler, add: if (event.event === "budget_warning") { setBudget(event.data as BudgetStatus) }

// In header JSX, add budget bar:
{budget && budget.limit > 0 && (
  <div className="flex items-center gap-2 text-xs">
    <span className="text-slate-500">Budget:</span>
    <div className="w-24 h-2 bg-[#1e293b] rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all ${budget.percent >= 80 ? "bg-red-500" : budget.percent >= 50 ? "bg-yellow-500" : "bg-green-500"}`}
        style={{ width: `${Math.min(budget.percent, 100)}%` }} />
    </div>
    <span className={budget.warning ? "text-red-400" : "text-slate-400"}>
      ${budget.total.toFixed(2)}/${budget.limit}
    </span>
  </div>
)}
```

- [ ] **Step 4: Build verify**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -10`

- [ ] **Step 5: Commit**

```bash
git add cowork-army/frontend/lib/cowork-api.ts cowork-army/frontend/app/page.tsx cowork-army/frontend/hooks/useSSE.ts
git commit -m "feat: add budget bar to frontend header with SSE warning support"
```

---

## Chunk 2: Task Timeline + Filters

### Task 4: Add Task Filter Support to Backend

**Files:**
- Modify: `cowork-army/database/repository.py`
- Modify: `cowork-army/server.py`

- [ ] **Step 1: Update list_tasks with filters in repository.py**

```python
async def list_tasks(self, limit: int = 100, agent: str | None = None,
                     status: str | None = None, date_from: str | None = None,
                     date_to: str | None = None) -> list[dict]:
    async with self._sf() as session:
        query = select(Task)
        if agent:
            query = query.where(Task.assigned_to == agent)
        if status:
            query = query.where(Task.status == status)
        if date_from:
            try:
                query = query.where(Task.created_at >= datetime.fromisoformat(date_from))
            except ValueError:
                pass
        if date_to:
            try:
                query = query.where(Task.created_at <= datetime.fromisoformat(date_to))
            except ValueError:
                pass
        query = query.order_by(Task.created_at.desc()).limit(limit)
        result = await session.execute(query)
        return [self._task_to_dict(t) for t in result.scalars().all()]
```

- [ ] **Step 2: Update GET /api/tasks endpoint in server.py**

```python
@app.get("/api/tasks")
async def get_tasks(agent: str = "", status: str = "", date_from: str = "", date_to: str = ""):
    db = get_db()
    return await db.list_tasks(
        agent=agent or None, status=status or None,
        date_from=date_from or None, date_to=date_to or None,
    )
```

- [ ] **Step 3: Run tests**

Run: `cd cowork-army && python -m pytest tests/ --tb=short 2>&1 | tail -5`

- [ ] **Step 4: Commit**

```bash
git add cowork-army/database/repository.py cowork-army/server.py
git commit -m "feat: add task filter support (agent, status, date range)"
```

---

### Task 5: Create TaskTimeline + TaskListView Components

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/TaskTimeline.tsx`
- Create: `cowork-army/frontend/components/cowork-army/TaskListView.tsx`
- Modify: `cowork-army/frontend/lib/cowork-api.ts`

- [ ] **Step 1: Add filtered tasks API function**

```typescript
// Add to cowork-api.ts:
export async function getFilteredTasks(params: {agent?: string, status?: string, from?: string, to?: string} = {}) {
  const qs = new URLSearchParams()
  if (params.agent) qs.set("agent", params.agent)
  if (params.status) qs.set("status", params.status)
  if (params.from) qs.set("date_from", params.from)
  if (params.to) qs.set("date_to", params.to)
  return coworkFetch<CoworkTask[]>(`/tasks?${qs.toString()}`)
}
```

- [ ] **Step 2: Create TaskTimeline**

```tsx
// cowork-army/frontend/components/cowork-army/TaskTimeline.tsx
"use client"
import { useState, useEffect, memo } from "react"
import { getTaskHistory, type TaskHistoryEntry } from "../../lib/cowork-api"

const STATUS_COLORS: Record<string, string> = {
  pending: "#64748b", working: "#22c55e", coding: "#3b82f6",
  thinking: "#8b5cf6", error: "#ef4444", done: "#06b6d4",
}

interface TaskTimelineProps { taskId: string }

function TaskTimelineInner({ taskId }: TaskTimelineProps) {
  const [history, setHistory] = useState<TaskHistoryEntry[]>([])
  useEffect(() => { getTaskHistory(taskId).then(setHistory).catch(() => {}) }, [taskId])

  if (!history.length) return <div className="text-[10px] text-slate-500">No history</div>

  return (
    <div className="flex items-center gap-1 py-2 overflow-x-auto">
      {history.map((h, i) => (
        <div key={i} className="flex items-center gap-1">
          <div className="flex flex-col items-center">
            <div className="w-3 h-3 rounded-full" style={{ background: STATUS_COLORS[h.new_status] || "#64748b" }} />
            <span className="text-[8px] text-slate-500 mt-0.5">{h.new_status}</span>
            <span className="text-[7px] text-slate-600">{new Date(h.changed_at).toLocaleTimeString()}</span>
          </div>
          {i < history.length - 1 && <div className="w-6 h-0.5 bg-[#334155]" />}
        </div>
      ))}
    </div>
  )
}

const TaskTimeline = memo(TaskTimelineInner)
export default TaskTimeline
```

- [ ] **Step 3: Create TaskListView**

```tsx
// cowork-army/frontend/components/cowork-army/TaskListView.tsx
"use client"
import { useState, useEffect, memo } from "react"
import type { CoworkAgent, CoworkTask } from "../../lib/cowork-api"
import { getFilteredTasks } from "../../lib/cowork-api"
import TaskTimeline from "./TaskTimeline"

interface TaskListViewProps { agents: CoworkAgent[]; onClose: () => void }

function TaskListViewInner({ agents, onClose }: TaskListViewProps) {
  const [tasks, setTasks] = useState<CoworkTask[]>([])
  const [filterAgent, setFilterAgent] = useState("")
  const [filterStatus, setFilterStatus] = useState("")
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    getFilteredTasks({ agent: filterAgent || undefined, status: filterStatus || undefined })
      .then(setTasks).catch(() => {})
  }, [filterAgent, filterStatus])

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#0f1219] border border-[#1e293b] rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-amber-400">Tasks</h2>
          <button className="text-slate-400 hover:text-white" onClick={onClose}>✕</button>
        </div>

        <div className="flex gap-2 mb-4">
          <select className="bg-[#1e293b] rounded px-3 py-1.5 text-xs" value={filterAgent} onChange={e => setFilterAgent(e.target.value)}>
            <option value="">All agents</option>
            {agents.map(a => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
          </select>
          <select className="bg-[#1e293b] rounded px-3 py-1.5 text-xs" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="">All statuses</option>
            {["pending", "working", "done", "error"].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="space-y-2">
          {tasks.map(t => (
            <div key={t.id} className="bg-[#1e293b]/50 rounded-lg p-3 cursor-pointer hover:bg-[#1e293b]"
              onClick={() => setExpanded(expanded === t.id ? null : t.id)}>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-200">{t.title}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded ${t.status === "done" ? "bg-cyan-500/20 text-cyan-400" : t.status === "error" ? "bg-red-500/20 text-red-400" : "bg-slate-500/20 text-slate-400"}`}>{t.status}</span>
              </div>
              {t.assigned_to && <span className="text-[10px] text-slate-500">→ {t.assigned_to}</span>}
              {expanded === t.id && <TaskTimeline taskId={t.id} />}
            </div>
          ))}
          {tasks.length === 0 && <p className="text-xs text-slate-500 text-center py-4">No tasks found</p>}
        </div>
      </div>
    </div>
  )
}

const TaskListView = memo(TaskListViewInner)
export default TaskListView
```

- [ ] **Step 4: Build verify**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -10`

- [ ] **Step 5: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/TaskTimeline.tsx cowork-army/frontend/components/cowork-army/TaskListView.tsx cowork-army/frontend/lib/cowork-api.ts
git commit -m "feat: add TaskTimeline and TaskListView components with filters"
```

---

## Chunk 3: Click-to-Detail Sidebar + Integration

### Task 6: Create AgentDetailSidebar

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/AgentDetailSidebar.tsx`

- [ ] **Step 1: Create component**

```tsx
// cowork-army/frontend/components/cowork-army/AgentDetailSidebar.tsx
"use client"
import { useState, useEffect, memo } from "react"
import type { CoworkAgent, AgentStatus } from "../../lib/cowork-api"
import { getAgentOutput, getUsageByAgent, getFilteredTasks } from "../../lib/cowork-api"
import { useInterval } from "../../hooks/useInterval"

interface AgentDetailSidebarProps {
  agent: CoworkAgent
  status: AgentStatus | null
  onClose: () => void
}

function AgentDetailSidebarInner({ agent, status, onClose }: AgentDetailSidebarProps) {
  const [output, setOutput] = useState<string[]>([])
  const [costs, setCosts] = useState<Record<string, unknown>[]>([])
  const [tasks, setTasks] = useState<Record<string, unknown>[]>([])

  // Fetch initial data
  useEffect(() => {
    getAgentOutput(agent.id).then(o => setOutput(Array.isArray(o) ? o : [])).catch(() => {})
    getUsageByAgent(agent.id).then(setCosts).catch(() => {})
    getFilteredTasks({ agent: agent.id }).then(t => setTasks(t as Record<string, unknown>[])).catch(() => {})
  }, [agent.id])

  // Auto-refresh output every 3s
  useInterval(() => {
    getAgentOutput(agent.id).then(o => setOutput(Array.isArray(o) ? o : [])).catch(() => {})
  }, 3000)

  const totalCost = costs.reduce((sum, c) => sum + (Number(c.cost_usd) || 0), 0)

  return (
    <div className="w-80 bg-[#0a0e17] border-l border-[#1e293b] flex flex-col flex-shrink-0 overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-[#1e293b] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">{agent.icon}</span>
          <div>
            <p className="text-sm font-bold text-slate-200">{agent.name}</p>
            <p className="text-[10px] text-slate-500">{agent.tier} • {agent.domain}</p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-500 hover:text-white text-lg">✕</button>
      </div>

      {/* Status */}
      <div className="px-3 py-2 border-b border-[#1e293b] flex items-center gap-2">
        <span className={`w-2 h-2 rounded-full ${status?.status === "working" ? "bg-green-400 animate-pulse" : status?.status === "error" ? "bg-red-400" : "bg-slate-500"}`} />
        <span className="text-xs text-slate-300">{status?.status || "idle"}</span>
        <span className="text-[10px] text-slate-500 ml-auto">${totalCost.toFixed(4)} spent</span>
      </div>

      {/* Terminal Output */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-3">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Terminal Output</h4>
          <div className="bg-[#060710] rounded p-2 font-mono text-[10px] text-slate-300 max-h-48 overflow-y-auto">
            {output.length > 0 ? output.slice(-20).map((line, i) => (
              <div key={i} className="whitespace-pre-wrap break-all">{line}</div>
            )) : <span className="text-slate-600">No output yet</span>}
          </div>
        </div>

        {/* Tasks */}
        <div className="p-3 pt-0">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Tasks ({tasks.length})</h4>
          {tasks.slice(0, 5).map((t, i) => (
            <div key={i} className="text-[10px] text-slate-400 mb-1 truncate">
              <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 ${String(t.status) === "done" ? "bg-cyan-400" : String(t.status) === "error" ? "bg-red-400" : "bg-slate-500"}`} />
              {String(t.title)}
            </div>
          ))}
          {tasks.length === 0 && <span className="text-[10px] text-slate-600">No tasks assigned</span>}
        </div>

        {/* Cost Breakdown */}
        <div className="p-3 pt-0">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Recent Costs</h4>
          {costs.slice(0, 5).map((c, i) => (
            <div key={i} className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>{String(c.model).split("-").slice(0, 2).join("-")}</span>
              <span>${Number(c.cost_usd).toFixed(4)}</span>
            </div>
          ))}
          {costs.length === 0 && <span className="text-[10px] text-slate-600">$0.00</span>}
        </div>
      </div>
    </div>
  )
}

const AgentDetailSidebar = memo(AgentDetailSidebarInner)
export default AgentDetailSidebar
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/AgentDetailSidebar.tsx
git commit -m "feat: add AgentDetailSidebar with output, tasks, cost breakdown"
```

---

### Task 7: Integrate Everything into page.tsx

**Files:**
- Modify: `cowork-army/frontend/app/page.tsx`

- [ ] **Step 1: Read current page.tsx**

- [ ] **Step 2: Import new components**

```tsx
import TaskListView from "../components/cowork-army/TaskListView"
import AgentDetailSidebar from "../components/cowork-army/AgentDetailSidebar"
```

- [ ] **Step 3: Add task list modal state**

```tsx
const [showTaskList, setShowTaskList] = useState(false)
const handleOpenTaskList = useCallback(() => setShowTaskList(true), [])
const handleCloseTaskList = useCallback(() => setShowTaskList(false), [])
```

- [ ] **Step 4: Add "Tasks" button to header**

Add alongside existing buttons in the header:
```tsx
<button onClick={handleOpenTaskList} className="px-3 py-1 bg-[#1e293b] rounded text-xs hover:bg-[#334155]">
  Tasks
</button>
```

- [ ] **Step 5: Replace right panel with conditional rendering**

```tsx
{/* Right column — detail sidebar or event panel */}
{selected ? (
  <AgentDetailSidebar
    agent={agents.find(a => a.id === selected)!}
    status={statuses[selected] || null}
    onClose={() => setSelected(null)}
  />
) : (
  <>
    <EventPanel events={events} autoStatus={autoStatus} info={info} onRefresh={fetchAll} onOpenSettings={handleOpenSettings} />
    <div className="flex flex-col gap-3 p-3 border-t border-[#1e293b]">
      <SystemHealth statuses={statuses} />
      <CostDashboard />
    </div>
  </>
)}

{/* Task list modal */}
{showTaskList && <TaskListView agents={agents} onClose={handleCloseTaskList} />}
```

- [ ] **Step 6: Build verify**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -10`

- [ ] **Step 7: Commit**

```bash
git add cowork-army/frontend/app/page.tsx
git commit -m "feat: integrate task list, budget bar, and agent detail sidebar into page"
```

---

### Task 8: Final Verification

- [ ] **Step 1: Run backend tests**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short 2>&1 | tail -5`

- [ ] **Step 2: Run frontend build**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -10`

- [ ] **Step 3: Run frontend tests**

Run: `cd cowork-army/frontend && npx vitest run 2>&1 | tail -10`

- [ ] **Step 4: Commit any fixes**

```bash
git commit -m "chore: phase 4 advanced features complete"
```
