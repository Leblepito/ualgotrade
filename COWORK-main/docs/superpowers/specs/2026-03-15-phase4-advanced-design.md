# Phase 4 Advanced Features — Design Spec

**Date:** 2026-03-15
**Status:** Approved
**Depends on:** Phase 4 MVP (PR #25 merged), Phase 3 SSE (PR #24 merged)

---

## Prerequisites (Already Implemented)

- SSE broadcasting via `sse.py` + `GET /api/events/stream` (Phase 3)
- `GET /api/tasks/:id/history` endpoint (Phase 4 MVP)
- `GET /api/usage/by-agent/:id` endpoint (Phase 4 MVP)
- `llm_usage` and `task_history` DB tables (Phase 4 MVP)
- `cost_tracking.py` with `calculate_cost()` and `PRICING` dict (Phase 4 MVP)

No new DB tables or migrations needed.

---

## Scope

Three deferred features from the original optimization spec:
1. Budget Alert (from spec 4.1)
2. Task Timeline Component + Filters (from spec 4.2)
3. Click-to-Detail Sidebar (from spec 4.5)

Mini-map and department zoom are out of scope (low ROI).

---

## 1. Budget Alert

### Backend
- `LLM_BUDGET_LIMIT_USD` env var (default: 10.0 per day), read via `os.environ` at runtime
- New async function in `database/repository.py`: `get_daily_spend() -> float` — sums today's `llm_usage.cost_usd`
- New sync function in `cost_tracking.py`: `get_budget_status(daily_spend: float) -> dict` — pure function, no DB dependency
  - Returns `{total: float, limit: float, percent: float, warning: bool, exceeded: bool}`
  - `warning` = percent >= 80, `exceeded` = percent >= 100
  - If limit <= 0: returns `{warning: false, exceeded: false}` (disabled)
  - If no data: returns `{total: 0, percent: 0, ...}`
- In `runner.py`, after cost recording: query daily spend, check budget, if `warning` → broadcast SSE `budget_warning` event
- Budget is **advisory only** — LLM calls continue even when exceeded (warn, don't block)
- New endpoint: `GET /api/usage/budget` — returns budget status
- Budget limit stored in-memory (from env var). No `.env` file write — use `POST /api/settings/budget` to update runtime value via `os.environ`

### Frontend
- Budget bar in page.tsx header: thin horizontal bar showing daily spend vs limit
- Colors: green (<50%), yellow (50-80%), red (>80%)
- SSE `budget_warning` event triggers yellow/red flash on budget bar
- Add `budget_warning` to useSSE event listeners

---

## 2. Task Timeline Component + Filters

### Backend
- Modify `GET /api/tasks` to accept optional query params: `?agent=&status=&from=&to=`
- `repository.py`: update `list_tasks()` — filters are AND-combined, empty/null params are ignored
- Date params (`from`, `to`) expect ISO 8601 format; invalid dates are silently ignored (return unfiltered)
- Invalid agent/status values return empty results (not 400)

### Frontend
- `TaskTimeline.tsx` — horizontal timeline for a single task
  - Fetches from existing `GET /api/tasks/:id/history` endpoint
  - Renders: colored dots on a horizontal line with timestamps below
  - Status colors: pending=slate, working=green, error=red, done=cyan
- `TaskListView.tsx` — modal with task list + filters
  - Filter controls: agent dropdown, status dropdown, date range inputs
  - Renders filtered tasks as rows; click row → expand inline TaskTimeline
  - Accessible via "Tasks" button in page.tsx header
- Filter params sent as query string to `GET /api/tasks`

---

## 3. Click-to-Detail Sidebar

### 3D Interaction
- `CoworkOffice3D.tsx` already has `onSelect` prop passed from page.tsx
- 3D agent click already sets `selected` state in page.tsx
- No new 3D code needed — just UI response to selection

### Detail Sidebar Content
- `AgentDetailSidebar.tsx` — replaces right panel when agent selected
  - Agent info header: icon, name, tier, domain, status badge
  - Terminal output: last 20 lines from `GET /api/agents/:id/output`, polls every 3s via `useInterval` (SSE doesn't cover terminal output yet)
  - Agent tasks: filtered from `GET /api/tasks?agent=<id>`
  - Cost breakdown: from existing `GET /api/usage/by-agent/:id`
  - Close button (×) → clears selection, returns to EventPanel

### Integration
- page.tsx: when `selected` is set → render `AgentDetailSidebar` in place of `EventPanel + widgets`
- When `selected` is null → show `EventPanel + SystemHealth + CostDashboard` (current behavior)

---

## Edge Cases

| Scenario | Behavior |
|----------|----------|
| Budget limit = 0 or negative | Budget disabled, no warnings |
| No LLM usage data (day 0) | Budget shows $0.00 / $10.00, 0% |
| Budget exceeded (100%) | Warning broadcast, LLM calls continue (advisory) |
| Invalid date filter params | Silently ignored, return unfiltered |
| Agent detail with no output | Show "No output yet" placeholder |
| Agent detail with no cost data | Show "$0.00" |

---

## Files Modified/Created

### Backend
- Modify: `cowork-army/cost_tracking.py` — add `get_budget_status()` pure function
- Modify: `cowork-army/database/repository.py` — add `get_daily_spend()`, update `list_tasks()` with filters
- Modify: `cowork-army/runner.py` — budget check + SSE broadcast after cost recording
- Modify: `cowork-army/server.py` — `GET /api/usage/budget`, `POST /api/settings/budget`, task filter params

### Frontend
- Create: `frontend/components/cowork-army/TaskTimeline.tsx`
- Create: `frontend/components/cowork-army/TaskListView.tsx`
- Create: `frontend/components/cowork-army/AgentDetailSidebar.tsx`
- Modify: `frontend/app/page.tsx` — budget bar, tasks button, detail sidebar toggle
- Modify: `frontend/lib/cowork-api.ts` — budget API, filtered tasks API, agent output API
- Modify: `frontend/hooks/useSSE.ts` — add `budget_warning` event listener
