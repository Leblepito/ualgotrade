# COWORK.ARMY — Autonomous AI Agent Platform Design

**Date:** 2026-03-16
**Status:** Approved
**Owner:** AntiGravity Ventures (Utku / Leblepito)

---

## 1. Vision

An autonomous AI agent management platform where agents communicate via LLM, execute real tasks using tools, and are dynamically managed by an HR Agent. The system self-optimizes: underperforming agents get warnings, overloaded departments get new workers, redundant agents get retired.

**Key Properties:**
- Agents think with real LLMs (multi-provider, tier-based model assignment)
- Agents act with tools (web search, API calls, code execution, notifications)
- Agents communicate through a structured message protocol
- HR Agent manages the agent lifecycle autonomously
- 3D visualization in React Three Fiber shows everything in real-time
- Hard budget caps prevent cost explosions

---

## 2. Architecture

```
Frontend (React 19 + R3F + Zustand)
    │ REST API + SignalR (frontend projection only)
    ▼
API Layer (Minimal API endpoints, middleware)
    │
    ▼
Application Layer (AgentOrchestrator, CQRS handlers, LLM coordination)
    │ Domain Events → IDomainEventPublisher
    ▼
Domain Layer (Agent, AgentTask, HR Policies, Tool definitions — pure C#)
    │
    ▼
Infrastructure Layer
    ├── PostgreSQL (EF Core) — all environments
    ├── LLM Providers (ILlmProvider — Anthropic first, others Phase 4)
    ├── Tool Executor (sandboxed)
    ├── Agent Message Bus (Channel<AgentMessage> — in-process)
    └── SignalR Notifier (projects domain events to frontend)
```

### Key Architectural Decisions

1. **PostgreSQL everywhere** — no SQLite. Dev uses Docker Compose PostgreSQL.
2. **Agent-to-agent messaging uses `Channel<AgentMessage>`** (in-process async queue), NOT SignalR. SignalR is exclusively for frontend push.
3. **Domain events are separate from transport events.** `IDomainEventPublisher` handles domain concerns; `IRealtimeNotifier` projects to SignalR.
4. **Single LLM provider (Anthropic) in Phase 1.** `ILlmProvider` interface is defined but only one implementation ships initially. Multi-provider added in Phase 4.
5. **Hard budget caps are mandatory** before any LLM call goes live.

---

## 3. Agent Hierarchy

```
CEO (Tier: CEO) — receives user goals, produces plans, delegates to Directors
├── HR Agent (Tier: DIR, dept: hr) — agent lifecycle, performance, cost
├── Trade Master (Tier: DIR, dept: trade)
│   ├── Chart Eye (WRK) — technical analysis
│   ├── Risk Guard (WRK) — risk management, VETO
│   └── Quant Brain (WRK) — backtest, optimization
├── Clinic Director (Tier: DIR, dept: medical)
│   └── Patient Care (WRK) — patient care
├── Hotel Manager (Tier: DIR, dept: hotel)
│   ├── Travel Planner (WRK) — flights, tours
│   └── Concierge (WRK) — guest services
├── Tech Lead (Tier: DIR, dept: software)
│   ├── Full-Stack (WRK) — frontend+backend dev
│   ├── Data Ops (WRK) — analytics, SEO
│   └── Debugger (SUP) — error tracking
└── Cargo Hub (Tier: SUP, dept: cargo) — inter-department delivery
```

### Agent Tiers and LLM Model Assignment (Static Config)

| Tier | Default Model | Reasoning |
|------|--------------|-----------|
| CEO | claude-sonnet | Strategic decisions, complex delegation |
| DIR | claude-sonnet | Department management, task breakdown |
| WRK | claude-haiku | Repetitive tasks, high throughput, low cost |
| SUP | claude-haiku | Simple routing, monitoring |

Model assignment is static via configuration. Dynamic reassignment deferred to Phase 4.

### Immortal Agents

CEO and HR Agent are `is_immortal = true`. They cannot be retired or modified by the HR Agent. This prevents circular failure modes.

---

## 4. LLM Provider Layer

```csharp
public interface ILlmProvider
{
    string Name { get; }  // "anthropic"
    Task<LlmResponse> SendAsync(LlmRequest request);
    IAsyncEnumerable<string> StreamAsync(LlmRequest request);
    decimal EstimateCost(int inputTokens, int outputTokens, string model);
}

public record LlmRequest(
    string Model,
    string SystemPrompt,
    List<LlmMessage> Messages,
    List<ToolDefinition>? Tools = null,
    int MaxTokens = 2048
);

public record LlmResponse(
    string Content,
    int InputTokens,
    int OutputTokens,
    decimal CostUsd,
    List<ToolCall>? ToolCalls = null
);
```

### Prompt Management

- Agent system prompts stored in `agents.system_prompt` column (existing)
- Conversation context: last N messages + LLM-generated summary when context window exceeds 80%
- Prompt templates for common patterns (task delegation, status report, tool use) stored in `prompt_templates` table

### Budget Caps

| Level | Cap | When Exceeded |
|-------|-----|--------------|
| Per agent per hour | $0.50 | Agent tasks queued, not executed |
| Per department per day | $5.00 | Department tasks queued |
| Global per day | $25.00 | All autonomous operations pause, manual only |

Caps are configurable via `settings` table. HR Agent receives alerts at 80% threshold.

---

## 5. Tool System

```csharp
public interface ITool
{
    string Name { get; }
    string Description { get; }
    ToolPermission Permission { get; }  // Safe, Elevated, Dangerous
    string[] RequiredParams { get; }
    Task<ToolResult> ExecuteAsync(Dictionary<string, string> parameters);
}

public enum ToolPermission { Safe, Elevated, Dangerous }
public record ToolResult(bool Success, string Output, int TokensUsed = 0, string? Error = null);
```

### Initial Tool Set

| Tool | Permission | Description |
|------|-----------|-------------|
| `web_search` | Safe | Web search via API |
| `api_call` | Elevated | External HTTP API calls |
| `file_read` | Safe | Read workspace files |
| `file_write` | Elevated | Write workspace files |
| `code_execute` | Dangerous | Sandboxed Python subprocess, 30s timeout |
| `db_query` | Elevated | Read-only PostgreSQL query |
| `send_notification` | Elevated | Telegram/WhatsApp/Email |
| `schedule_task` | Safe | Create a timed task |
| `agent_message` | Safe | Send message to another agent |

### Tool Execution Safety

- **Safe tools**: execute immediately
- **Elevated tools**: logged, rate-limited (10/min per agent)
- **Dangerous tools**: sandboxed subprocess, 30s timeout, output size limit (10KB), requires agent to have explicit permission in `agents.tools` JSON array

---

## 6. Agent Communication Protocol

### Message Bus

Agent-to-agent communication uses `Channel<AgentMessage>` (System.Threading.Channels), NOT SignalR:

```csharp
public record AgentMessage
{
    public string Id { get; init; } = Guid.NewGuid().ToString("N")[..8];
    public required string FromId { get; init; }
    public required string ToId { get; init; }
    public required MessageType Type { get; init; }
    public required string Content { get; init; }
    public Dictionary<string, System.Text.Json.JsonElement>? Context { get; init; }
    public bool RequiresResponse { get; init; }
    public MessagePriority Priority { get; init; } = MessagePriority.Normal;
    public DateTime Timestamp { get; init; } = DateTime.UtcNow;
}

public enum MessageType { Command, Request, Info, Response }
public enum MessagePriority { Low, Normal, High, Critical }
```

### Hierarchy Enforcement

- `Command` messages: only flow downward (CEO→DIR, DIR→WRK)
- `Response` / `Info` messages: only flow upward (WRK→DIR, DIR→CEO)
- `Request` messages: peer-to-peer within same tier, or upward
- Cargo Hub: can send `Info` to any agent (cross-department delivery)

Violations are rejected by the message validation layer.

### SignalR Projection

Domain events (TaskCompleted, AgentSpawned, MessageSent) are published via `IDomainEventPublisher`. A `SignalRProjector` subscribes to relevant events and pushes them to connected browsers.

---

## 7. HR Agent System

### Responsibilities

1. **Spawn agents** — when CEO requests or when no agent can handle a task
2. **Monitor performance** — track metrics, compute grades
3. **Issue warnings** — for underperformance
4. **Retire agents** — after 3 warnings (auto) or redundancy (proposal→CEO approval)
5. **Cost analysis** — per-agent, per-department token usage and cost
6. **Duplicate detection** — identify agents with overlapping skills doing same work

### HR Decision Rules

| Rule | Type | Trigger | Action |
|------|------|---------|--------|
| No suitable agent | Auto | Task routing fails | Spawn new agent with required skills |
| 5+ consecutive failures | Auto | Performance check | Issue warning (warnings++) |
| 3 warnings | Auto | Warning threshold | Retire agent (is_active = false) |
| 2+ agents, same skills, one idle >3 days | Proposal | Daily HR scan | Propose retire to CEO |
| Department agents all >80% utilization | Proposal | Daily HR scan | Propose new worker to CEO |
| Agent idle >7 days | Proposal | Daily HR scan | Propose review to CEO |
| Agent cost >3x dept average | Auto | Cost check | Cost warning event |

### Agent Spawn Flow

```
1. CEO or HR identifies need → "Need a social media agent"
2. HR Agent uses LLM to design the agent:
   - Generates: name, icon, tier, department, skills, system_prompt, tools
   - Creates README with role description and capabilities
3. HR Agent calls CreateAgent API
4. DB insert → Domain event: AgentSpawned
5. SignalR pushes to frontend → agent appears in 3D scene
6. Performance tracking begins immediately
```

### Performance Metrics (Raw — Phase 2)

Stored in `agent_performance` table:
- `tasks_completed`, `tasks_failed` (counters)
- `avg_response_ms` (rolling average)
- `total_tokens`, `estimated_cost` (cumulative)
- `warnings` (0-3)
- `last_active_at` (timestamp)

Grade computation deferred to Phase 3 when real data is available.

---

## 8. Task State Machine

```
pending ──► running ──► succeeded
                   ├──► failed
                   └──► timed_out
   │
   └──► cancelled
```

### Timeout Values

| Tool Type | Timeout |
|-----------|---------|
| LLM call | 60s |
| web_search | 15s |
| api_call | 30s |
| code_execute | 30s |
| db_query | 10s |
| No tool (pure thinking) | 120s |

When a task times out:
1. Task status → `timed_out`
2. Director notified via AgentMessage
3. Director can reassign or escalate
4. Counts as failure for performance tracking

---

## 9. Agent State Persistence

Agent state is persisted to PostgreSQL, not held in memory. See Section 10 for the `agent_states` table DDL.

On server restart:
1. All agent states loaded from DB
2. `running` tasks → marked as `failed` with reason "server_restart"
3. Agents set to `idle`
4. Autonomous loop resumes

---

## 10. Database Schema Changes

All DDL is valid PostgreSQL. JSON columns use `JSONB`, booleans use `BOOLEAN`, timestamps use `TIMESTAMPTZ`.

### New Tables

```sql
-- Agent state persistence
CREATE TABLE IF NOT EXISTS agent_states (
    agent_id        TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE CASCADE,
    status          TEXT NOT NULL DEFAULT 'idle',
    current_task_id TEXT,
    context_summary TEXT NOT NULL DEFAULT '',
    last_messages   JSONB NOT NULL DEFAULT '[]',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance tracking (grade column added but defaults to 'B' until Phase 3 calibration)
CREATE TABLE IF NOT EXISTS agent_performance (
    agent_id        TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE CASCADE,
    tasks_completed INTEGER NOT NULL DEFAULT 0,
    tasks_failed    INTEGER NOT NULL DEFAULT 0,
    avg_response_ms REAL NOT NULL DEFAULT 0,
    total_tokens    INTEGER NOT NULL DEFAULT 0,
    estimated_cost  REAL NOT NULL DEFAULT 0,
    warnings        INTEGER NOT NULL DEFAULT 0,
    grade           TEXT NOT NULL DEFAULT 'B' CHECK (grade IN ('A','B','C','D','F')),
    last_active_at  TIMESTAMPTZ
);

-- LLM usage tracking
CREATE TABLE IF NOT EXISTS llm_usage (
    id              SERIAL PRIMARY KEY,
    agent_id        TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    provider        TEXT NOT NULL,
    model           TEXT NOT NULL,
    input_tokens    INTEGER NOT NULL,
    output_tokens   INTEGER NOT NULL,
    cost_usd        REAL NOT NULL,
    task_id         TEXT,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_agent ON llm_usage(agent_id);
CREATE INDEX IF NOT EXISTS idx_usage_timestamp ON llm_usage(timestamp);

-- Agent message log
CREATE TABLE IF NOT EXISTS agent_messages (
    id              SERIAL PRIMARY KEY,
    from_id         TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    to_id           TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    type            TEXT NOT NULL CHECK (type IN ('command','request','info','response')),
    content         TEXT NOT NULL,
    priority        TEXT NOT NULL DEFAULT 'normal',
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prompt templates
CREATE TABLE IF NOT EXISTS prompt_templates (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    template        TEXT NOT NULL,
    variables       JSONB NOT NULL DEFAULT '[]',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Application settings (budget caps, LLM config, etc.)
CREATE TABLE IF NOT EXISTS settings (
    key             TEXT PRIMARY KEY,
    value           TEXT NOT NULL DEFAULT '',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO settings (key, value) VALUES
('llm_provider', 'anthropic'),
('autonomous_enabled', 'true'),
('command_chain_interval_sec', '18'),
('budget_cap_agent_hour_usd', '0.50'),
('budget_cap_dept_day_usd', '5.00'),
('budget_cap_global_day_usd', '25.00')
ON CONFLICT (key) DO NOTHING;
```

### Modified Tables

```sql
-- agents table additions
ALTER TABLE agents ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE agents ADD COLUMN is_immortal BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE agents ADD COLUMN tools JSONB NOT NULL DEFAULT '[]';
ALTER TABLE agents ADD COLUMN created_by TEXT NOT NULL DEFAULT 'system';
ALTER TABLE agents ADD COLUMN retired_at TIMESTAMPTZ;
ALTER TABLE agents ADD COLUMN model_override TEXT;  -- NULL = use tier default

-- agent_tasks additions
ALTER TABLE agent_tasks ADD COLUMN timeout_ms INTEGER NOT NULL DEFAULT 60000;
ALTER TABLE agent_tasks ADD COLUMN tokens_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE agent_tasks ADD COLUMN cost_usd REAL NOT NULL DEFAULT 0;
```

---

## 11. Frontend Architecture

### Tech Stack Change

```
Current: three.js raw (useEffect) + manual state
Target:  @react-three/fiber + drei + zustand
```

### New Dependencies

| Package | Purpose |
|---------|---------|
| `@react-three/fiber` | Declarative Three.js in React |
| `@react-three/drei` | OrbitControls, Html, Billboard, helpers |
| `zustand` | Global state (agents, statuses, messages) — better perf than Context |
| `@types/three` | TypeScript types |

Post-processing packages deferred to Phase 4.

### Component Structure

```
src/components/
├── Scene3D/
│   ├── CoworkScene.tsx          ← R3F Canvas + orchestration
│   ├── Environment.tsx          ← Lights, fog, grid, floor
│   ├── Buildings/
│   │   ├── DepartmentBuilding.tsx
│   │   ├── CeoPlatform.tsx
│   │   └── CargoHub.tsx
│   ├── Characters/
│   │   ├── AgentCharacter.tsx    ← Dynamic: mount/unmount with agent lifecycle
│   │   ├── CharacterBody.tsx
│   │   ├── CharacterHat.tsx
│   │   └── StatusOrb.tsx
│   ├── Effects/
│   │   ├── BeamEffect.tsx
│   │   └── SelectionRing.tsx
│   └── UI/
│       ├── SpeechBubble.tsx      ← drei Html
│       └── AgentLabel.tsx
│
├── Panels/
│   ├── Sidebar.tsx               ← Updated for dynamic agents
│   ├── EventLog.tsx              ← Updated for real LLM events
│   ├── DetailPanel.tsx           ← Existing
│   ├── ChatPanel.tsx             ← NEW: real agent conversation
│   ├── HRDashboard.tsx           ← NEW: HR metrics + actions
│   └── CostDashboard.tsx         ← NEW: cost tracking
│
├── stores/
│   └── useCoworkStore.ts         ← Zustand: agents, statuses, messages, budgets
│
└── hooks/
    ├── useAgents.ts              ← Updated
    ├── useSignalR.ts             ← Updated with new events
    ├── useChat.ts                ← NEW: agent chat
    └── useAutoPosition.ts        ← NEW: auto-position for spawned agents
```

### Dynamic Agent Rendering

```tsx
// Agents from API, dynamically rendered
{agents.filter(a => a.isActive).map(agent => (
  <AgentCharacter key={agent.id} agent={agent} status={statuses[agent.id]} />
))}
```

When HR Agent spawns a new agent → SignalR `AgentSpawned` → Zustand store updates → new `<AgentCharacter />` mounts in scene.

When HR Agent retires an agent → SignalR `AgentRetired` → store updates → component unmounts.

### New SignalR Events

| Event | Payload | Trigger |
|-------|---------|---------|
| `AgentSpawned` | `{agent, spawnedBy}` | HR Agent creates agent |
| `AgentRetired` | `{agentId, reason, retiredBy}` | HR Agent retires agent |
| `AgentMessage` | `{from, to, type, content}` | Any agent-to-agent message |
| `BudgetWarning` | `{level, current, cap}` | 80% budget threshold |
| `BudgetExceeded` | `{level, cap}` | Hard cap hit |
| `PerformanceWarning` | `{agentId, warnings, reason}` | HR issues warning |

---

## 12. Phase Plan

### Security Note
No JWT auth until Phase 4. Mitigation: backend binds to `localhost` only in dev. Railway deploy uses internal networking. Dangerous tools (code_execute) require explicit `agents.tools` permission.

### Testing Note
Backend unit tests start in Phase 2 (alongside tool system). Integration tests in Phase 4. Frontend tests deferred to Phase 4.

### Phase 1: Infrastructure
**Goal:** Agents render in R3F, CEO talks via LLM, basic real-time communication

| Task | Layer |
|------|-------|
| ILlmProvider interface + Anthropic implementation | Backend |
| Budget cap system (settings table + enforcement) | Backend |
| Agent state persistence (agent_states table + rehydration) | Backend |
| R3F Canvas + Environment + Buildings (port from current Scene3D) | Frontend |
| AgentCharacter R3F component (dynamic render from API) | Frontend |
| Zustand store + updated SignalR hooks | Frontend |
| CEO agent LLM integration (first real conversation) | Backend |
| ChatPanel UI (send message to agent, see response) | Frontend |
| Docker Compose with PostgreSQL for dev | DevOps |
| Frontend config fixes (tailwind, @types/three, tsconfig) | Frontend |

### Phase 2: Agent Brain
**Goal:** Agents think with LLM, use tools, communicate with each other

| Task | Layer |
|------|-------|
| Tool registry + initial 5 tools (web_search, file_read/write, agent_message, code_execute) | Backend |
| Agent message bus (Channel\<AgentMessage\>) | Backend |
| Message hierarchy enforcement (command down, response up) | Backend |
| Director agents LLM — receive command, break into tasks | Backend |
| Worker agents LLM — execute task with tools | Backend |
| Full CEO → Director → Worker command chain via LLM | Backend |
| Task state machine (pending/running/succeeded/failed/timed_out) | Backend |
| llm_usage table + cost tracking per request | Backend |
| SpeechBubble + BeamEffect in R3F | Frontend |
| EventLog update (real LLM conversations) | Frontend |
| CostDashboard UI | Frontend |
| Raw performance metric logging | Backend |

### Phase 3: HR Agent + Dynamic Lifecycle
**Goal:** HR Agent spawns/retires agents, monitors performance

| Task | Layer |
|------|-------|
| agent_performance table + domain entity | Backend |
| HR Agent domain policies (auto rules + proposals) | Backend |
| HR Agent LLM integration — agent design, skill assignment | Backend |
| Dynamic agent spawn API (creates agent + state + performance row) | Backend |
| Dynamic agent retire API (is_active=false, retired_at) | Backend |
| agents table extensions (is_active, is_immortal, tools, created_by) | Backend |
| useAutoPosition hook (find empty slot near department building) | Frontend |
| AgentSpawned/AgentRetired SignalR events + Zustand handling | Frontend |
| HRDashboard UI (metrics, warnings, spawn/retire actions) | Frontend |
| Performance grade computation (calibrated on real data) | Backend |
| Warning system (auto-warn, 3-strike retire) | Backend |
| Duplicate detection (overlapping skills scan) | Backend |

### Phase 4: Polish + Scale
**Goal:** Production-ready, optimized, visually polished

| Task | Layer |
|------|-------|
| Gemini + OpenAI provider implementations | Backend |
| Tier-based dynamic model reassignment (HR-driven) | Backend |
| Post-processing effects (Bloom, Sparkles) | Frontend |
| Spawn/retire animations | Frontend |
| MiniMap component | Frontend |
| Dynamic department creation (new building in scene) | Both |
| JWT authentication system | Both |
| Railway deploy optimization + health monitoring | DevOps |
| Backend unit + integration tests | Backend |
| Leva debug panel (dev mode only) | Frontend |
| send_notification + db_query + schedule_task tools | Backend |

---

## 13. REST API Endpoints

### Existing (from current codebase)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/api/info` | System info (version, agent count, autonomous status) |
| GET | `/api/agents` | List all agents |
| GET | `/api/agents/{id}` | Get agent by ID |
| POST | `/api/agents` | Create agent |
| DELETE | `/api/agents/{id}` | Delete agent (non-base only) |
| GET | `/api/agents/{id}/status` | Agent status |
| GET | `/api/agents/{id}/output` | Agent terminal output |
| POST | `/api/agents/{id}/spawn` | Spawn agent (start working) |
| POST | `/api/agents/{id}/kill` | Kill agent (stop) |
| GET | `/api/tasks` | List tasks |
| POST | `/api/tasks` | Create task (auto-route) |
| POST | `/api/commander/delegate` | CEO command delegation |
| GET | `/api/statuses` | All agent statuses |
| GET | `/api/events` | Event log |
| GET/POST | `/api/autonomous/*` | Start/stop/status autonomous loop |
| GET/POST | `/api/settings/*` | LLM provider, API key status |

### New Endpoints (by Phase)

**Phase 1:**

| Method | Path | Request | Response |
|--------|------|---------|----------|
| POST | `/api/chat/{agentId}` | `{message: string}` | `{response: string, tokens: int, cost: decimal}` |
| GET | `/api/budget/status` | — | `{agent: {}, dept: {}, global: {current, cap, percent}}` |

**Phase 2:**

| Method | Path | Request | Response |
|--------|------|---------|----------|
| GET | `/api/tools` | — | `Tool[]` |
| GET | `/api/agents/{id}/messages` | `?limit=50` | `AgentMessage[]` |
| GET | `/api/cost/summary` | `?from=&to=` | `{byAgent: {}, byDept: {}, total: decimal}` |
| GET | `/api/cost/usage` | `?agentId=&limit=50` | `LlmUsage[]` |

**Phase 3:**

| Method | Path | Request | Response |
|--------|------|---------|----------|
| GET | `/api/hr/performance` | — | `AgentPerformance[]` |
| POST | `/api/hr/spawn` | `{reason: string, department: string}` | `{agent: Agent, designedBy: "hr"}` |
| POST | `/api/hr/retire/{agentId}` | `{reason: string}` | `{retired: true}` |
| POST | `/api/hr/warn/{agentId}` | `{reason: string}` | `{warnings: int}` |
| GET | `/api/hr/proposals` | — | `HRProposal[]` (pending CEO approval) |
| POST | `/api/hr/proposals/{id}/approve` | — | `{executed: true}` |

**Phase 4:**

| Method | Path | Request | Response |
|--------|------|---------|----------|
| POST | `/api/auth/login` | `{email, password}` | `{token: string}` |
| GET | `/api/departments` | — | `Department[]` |
| POST | `/api/departments` | `{name, color, icon}` | `Department` |

---

## 14. Error Handling & Resilience

### LLM Call Failures

| Error | Strategy |
|-------|----------|
| Rate limit (429) | Exponential backoff: 1s, 2s, 4s, max 3 retries |
| Server error (500/503) | Retry once after 2s, then mark task as `failed` |
| Timeout (no response) | Task → `timed_out`, Director notified |
| Invalid response (unparseable) | Log raw response, retry once, then fail |
| Budget exceeded | Task queued (not executed), `BudgetExceeded` event |

### Tool Execution Failures

| Error | Strategy |
|-------|----------|
| Timeout | Kill subprocess, return `ToolResult(false, "timeout")` |
| Output too large | Truncate to 10KB, warn in result |
| Permission denied | Return error, do not retry |
| External API failure | Retry once, then return error to agent |

### System-Level

- **DB connection lost**: queue operations in memory (max 100), reconnect with backoff
- **SignalR disconnected**: frontend auto-reconnect (built-in), missed events replayed on reconnect via event log
- **Server crash**: agent_states persisted to DB, rehydration on restart (Section 9)

### Observability

- Structured logging via `ILogger<T>` with correlation IDs per command chain
- Each CEO command chain gets a `chainId` propagated to all child tasks and messages
- Logged: LLM calls (model, tokens, cost, duration), tool executions, agent state transitions

---

## 15. Project Context

### This is a greenfield C# / .NET 8 project

The COWORK.ARMY platform is built from scratch in .NET 8 with DDD architecture. The existing `cowork-army-project/cowork-army/` directory contains the codebase with Domain, Application, Infrastructure, and API layers already scaffolded.

The project is NOT a migration from Python. The parent repository (`Med-UI-Tra`) contains other projects (ThaiTurk medical tourism — Python/FastAPI), but COWORK.ARMY is an independent .NET project.

### Seed Data

The 15 base agents (+ HR Agent) are seeded via `AgentRegistrySeeder.CreateAll()` in `Infrastructure/Services/CoreServices.cs`. This runs on startup via `SeedDatabaseAsync()` in `DependencyInjection.cs`. No manual SQL needed.

### Cargo Hub Clarification

Cargo Hub (SUP tier) is the **inter-department message relay**. When a Worker in the Trade department needs data from a Worker in the Software department, Cargo Hub:
1. Receives the cross-department `Request` message
2. Routes it to the correct department's Director
3. Director assigns the data retrieval to a Worker
4. Result flows back through Cargo Hub to the original requester

This prevents direct cross-department Worker communication, maintaining hierarchy.

---

## 16. Non-Goals (Explicitly Out of Scope)

- Mobile app
- Multi-tenant / multi-user
- Real trading execution (agents analyze but don't trade)
- Heavy visual effects (SSAO, real-time reflections, physics engine)
- Kubernetes / microservices architecture
- Agent-to-agent voice communication
