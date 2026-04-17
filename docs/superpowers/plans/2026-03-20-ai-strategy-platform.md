# AI Strategy Platform — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add AI-powered strategy generation system where users write prompts, AI generates trading strategy code, users backtest it, preview on charts, and deploy as bots — without breaking any existing /indicators, /bot, /analysis, /signals, /swarm functionality.

**Architecture:** New `/strategies` route group with chat-based strategy builder. FastAPI endpoints for AI code generation + code validation. PostgreSQL tables for strategies + backtest results. All new code — zero modifications to existing trading bot, signals, or chart systems.

**Tech Stack:** Next.js 16 App Router, FastAPI, Claude API (Anthropic SDK already installed), PostgreSQL, lightweight-charts (existing), existing auth system (useUser hook).

**Safety Rule:** NEVER modify existing files under: bot/, signals/, swarm/, analysis/ pages, orchestrator_core.py, order_placer.py, lifecycle.py, or any existing bot service. Only ADD new files and routes.

---

## File Structure

### New Frontend Files
```
frontend/app/(platform)/strategies/
├── page.tsx                    — Strategy list (user's own strategies)
├── StrategiesClient.tsx        — Client component for strategy listing
├── new/
│   └── page.tsx                — Strategy builder (chat UI + AI generation)
│   └── StrategyBuilderClient.tsx
├── [id]/
│   └── page.tsx                — Strategy detail (backtest results + chart preview)
│   └── StrategyDetailClient.tsx
└── [id]/deploy/
    └── page.tsx                — Bot deploy settings (future phase)

frontend/components/strategy/
├── StrategyChat.tsx            — Chat-style prompt input with conversation history
├── StrategyCodePreview.tsx     — Syntax-highlighted code display
├── StrategyParamEditor.tsx     — Parameter tuning sliders/inputs
├── StrategyCard.tsx            — Card for strategy list
├── StrategyStatus.tsx          — Draft/Backtested/Live badge
└── BacktestResultsPanel.tsx    — Equity curve + metrics + trade log

frontend/app/api/strategies/
└── route.ts                    — Next.js API proxy to ai-engine
```

### New Backend Files
```
ai-engine/src/api/endpoints/strategies.py   — FastAPI router for strategy CRUD + generation
ai-engine/src/services/llm_strategy.py      — Claude API strategy code generation
ai-engine/src/services/code_validator.py     — Security validation for generated code
ai-engine/src/services/backtest_engine.py    — Simple backtest execution (no Docker/Celery for MVP)
ai-engine/src/models/strategy.py            — Strategy + BacktestResult dataclasses
```

### New Database Migration
```
database/postgres/046_strategies.sql        — strategies, backtest_results, usage_logs tables
```

---

## Task 1: Database Migration — Strategy Tables

**Files:**
- Create: `database/postgres/046_strategies.sql`

- [ ] **Step 1: Write migration SQL**

```sql
-- 046_strategies.sql — AI Strategy Platform tables

CREATE TABLE IF NOT EXISTS strategies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  name VARCHAR(200) NOT NULL DEFAULT 'Untitled Strategy',
  prompt TEXT NOT NULL,
  generated_python TEXT,
  generated_js TEXT,
  parameters JSONB DEFAULT '{}',
  conversation_history JSONB DEFAULT '[]',
  status VARCHAR(20) DEFAULT 'draft',
  model_used VARCHAR(50),
  version INT DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS backtest_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id UUID NOT NULL REFERENCES strategies(id) ON DELETE CASCADE,
  symbol VARCHAR(20) NOT NULL,
  timeframe VARCHAR(10) NOT NULL,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  total_return DECIMAL(10,4),
  sharpe_ratio DECIMAL(6,3),
  max_drawdown DECIMAL(6,3),
  win_rate DECIMAL(5,2),
  total_trades INT,
  profit_factor DECIMAL(6,3),
  equity_curve JSONB,
  trade_log JSONB,
  execution_time_ms INT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS strategy_usage_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  action VARCHAR(30) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_strategy_usage ON strategy_usage_logs(user_id, action, created_at);
CREATE INDEX IF NOT EXISTS idx_strategies_user ON strategies(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_backtest_strategy ON backtest_results(strategy_id, created_at DESC);
```

- [ ] **Step 2: Apply migration to production DB**

Run via Railway or psql connection.

- [ ] **Step 3: Commit**

---

## Task 2: Backend — Strategy Model + Code Validator

**Files:**
- Create: `ai-engine/src/models/strategy.py`
- Create: `ai-engine/src/services/code_validator.py`
- Create: `ai-engine/tests/test_code_validator.py`

- [ ] **Step 1: Write Strategy model dataclasses**

- [ ] **Step 2: Write code_validator.py with security checks**

Validates AI-generated code: forbidden imports (os, subprocess, socket, requests), forbidden patterns (eval, exec, open, __import__), AST-based import analysis.

- [ ] **Step 3: Write tests for code_validator**

Test: valid code passes, forbidden imports blocked, eval/exec blocked, edge cases.

- [ ] **Step 4: Run tests, verify pass**

- [ ] **Step 5: Commit**

---

## Task 3: Backend — LLM Strategy Generation Service

**Files:**
- Create: `ai-engine/src/services/llm_strategy.py`
- Create: `ai-engine/tests/test_llm_strategy.py`

- [ ] **Step 1: Write llm_strategy.py**

Uses Anthropic SDK (already in ai-engine deps) to generate strategy code from user prompts. System prompt enforces: Python backtest code, parameters with min/max/default, risk notes. Returns structured JSON.

- [ ] **Step 2: Write tests (mock Claude API)**

- [ ] **Step 3: Run tests, verify pass**

- [ ] **Step 4: Commit**

---

## Task 4: Backend — Strategy API Endpoints

**Files:**
- Create: `ai-engine/src/api/endpoints/strategies.py`
- Modify: `ai-engine/src/main.py` (add router include — ONLY add, don't change existing)

- [ ] **Step 1: Write strategy router**

Endpoints:
- POST `/strategies/generate` — prompt → AI code generation
- GET `/strategies` — list user's strategies
- GET `/strategies/{id}` — get strategy detail
- PUT `/strategies/{id}` — update strategy (re-prompt iteration)
- DELETE `/strategies/{id}` — delete strategy

All endpoints require X-Internal-Secret header (existing auth middleware).

- [ ] **Step 2: Register router in main.py**

Add ONE line: `from src.api.endpoints.strategies import router as strategy_router` and `app.include_router(strategy_router, prefix="/strategies", tags=["strategies"])`.

- [ ] **Step 3: Write endpoint tests**

- [ ] **Step 4: Run ALL tests (existing + new), verify no regressions**

- [ ] **Step 5: Commit**

---

## Task 5: Backend — Simple Backtest Engine (MVP)

**Files:**
- Create: `ai-engine/src/services/backtest_engine.py`
- Create: `ai-engine/tests/test_backtest_engine.py`

- [ ] **Step 1: Write backtest_engine.py**

MVP: Takes strategy Python code + OHLCV data, executes in restricted subprocess with timeout (30s), returns equity curve + trade log + metrics. No Docker/Celery for MVP — simple subprocess with RestrictedPython-style sandboxing.

- [ ] **Step 2: Add backtest endpoint to strategy router**

POST `/strategies/{id}/backtest` — run backtest with params.

- [ ] **Step 3: Write tests**

- [ ] **Step 4: Run ALL tests, verify pass**

- [ ] **Step 5: Commit**

---

## Task 6: Frontend — API Proxy Route

**Files:**
- Create: `frontend/app/api/strategies/route.ts`

- [ ] **Step 1: Write API proxy**

Proxies to ai-engine `/strategies/*` endpoints. Uses same pattern as existing `app/api/bot/route.ts`.

- [ ] **Step 2: Verify build passes**

- [ ] **Step 3: Commit**

---

## Task 7: Frontend — Strategy Components

**Files:**
- Create: `frontend/components/strategy/StrategyChat.tsx`
- Create: `frontend/components/strategy/StrategyCodePreview.tsx`
- Create: `frontend/components/strategy/StrategyParamEditor.tsx`
- Create: `frontend/components/strategy/StrategyCard.tsx`
- Create: `frontend/components/strategy/StrategyStatus.tsx`
- Create: `frontend/components/strategy/BacktestResultsPanel.tsx`

- [ ] **Step 1: Write all 6 components**

StrategyChat: Chat UI with message history, prompt input, send button, loading state.
StrategyCodePreview: Syntax highlighted Python/JS code display.
StrategyParamEditor: Dynamic parameter form from strategy.parameters JSON.
StrategyCard: Card showing strategy name, status, last backtest metrics.
StrategyStatus: Badge component (Draft, Backtested, Live).
BacktestResultsPanel: Equity curve (lightweight-charts), metrics grid, trade log table.

- [ ] **Step 2: Verify build passes**

- [ ] **Step 3: Commit**

---

## Task 8: Frontend — Strategy Pages

**Files:**
- Create: `frontend/app/(platform)/strategies/page.tsx`
- Create: `frontend/app/(platform)/strategies/StrategiesClient.tsx`
- Create: `frontend/app/(platform)/strategies/new/page.tsx`
- Create: `frontend/app/(platform)/strategies/new/StrategyBuilderClient.tsx`
- Create: `frontend/app/(platform)/strategies/[id]/page.tsx`
- Create: `frontend/app/(platform)/strategies/[id]/StrategyDetailClient.tsx`

- [ ] **Step 1: Write strategy listing page**

Shows user's strategies as cards. "Create New Strategy" button. Plan-gated (free: 5 strategies max).

- [ ] **Step 2: Write strategy builder page (NEW)**

Chat UI for prompt → AI generation. Shows generated code preview + parameters. "Backtest" button.

- [ ] **Step 3: Write strategy detail page**

Shows backtest results, equity curve, trade log. "Edit Prompt" and "Re-backtest" buttons.

- [ ] **Step 4: Add /strategies link to Navbar**

Add ONE item to Navbar menu — doesn't change existing items.

- [ ] **Step 5: Verify full build passes**

- [ ] **Step 6: Run backend tests — verify no regressions**

- [ ] **Step 7: Commit**

---

## Task 9: Integration + Verification

- [ ] **Step 1: Full backend test suite**
- [ ] **Step 2: Full frontend build**
- [ ] **Step 3: Code review agent**
- [ ] **Step 4: GYA verification**
- [ ] **Step 5: Final commit + push + deploy**

---

## Safety Checklist (verify at EVERY step)

- [ ] Existing /bot page works unchanged
- [ ] Existing /indicators page works unchanged
- [ ] Existing /signals page works unchanged
- [ ] Existing /analysis page works unchanged
- [ ] Existing /swarm page works unchanged
- [ ] No modifications to orchestrator_core.py, order_placer.py, lifecycle.py
- [ ] All 351+ existing tests still pass
- [ ] Frontend build produces 49+ pages
