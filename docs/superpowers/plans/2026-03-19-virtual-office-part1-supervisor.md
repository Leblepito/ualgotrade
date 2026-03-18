# Virtual Office Part 1: Supervisor Agent — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.
> **CRITICAL:** Use superpowers skills at START and END of every task. Start: brainstorming/TDD. End: verification-before-completion/simplify.

**Goal:** Build a persistent supervisor process that monitors the project, manages agent lifecycle (permanent/contract/temporary), and exposes a WebSocket API for TUI and 3D clients.

**Architecture:** Node.js daemon started via Claude Code SessionStart hook. Uses chokidar for file watching, WebSocket for client communication, and a simple in-memory state store with JSON persistence. Agent orchestrator handles create/wake/sleep/promote lifecycle.

**Tech Stack:** Node.js 20, TypeScript, chokidar, ws (WebSocket), ink (for later TUI)

**Spec:** `docs/superpowers/specs/2026-03-19-virtual-office-supervisor-design.md`

---

## File Structure

```
office/
├── package.json              — workspace root, scripts: dev, build, start
├── tsconfig.json             — TypeScript config (ES2022, NodeNext)
├── supervisor/
│   ├── index.ts              — entry point, daemon mode, graceful shutdown
│   ├── config.ts             — ports, permanent agents, thresholds
│   ├── types.ts              — Room, Agent, PendingAction, Message types
│   ├── blueprints.ts         — agent expertise, skills, rules, audit criteria
│   ├── state.ts              — in-memory state + JSON file persistence
│   ├── orchestrator.ts       — agent lifecycle: create/wake/sleep/promote/destroy
│   ├── auditor.ts            — supervisor reviews agent output against blueprint rules
│   ├── watcher.ts            — file watcher + git poller + CI checker
│   ├── ws-server.ts          — WebSocket server, message routing
│   └── __tests__/
│       ├── state.test.ts     — state CRUD + persistence tests
│       ├── orchestrator.test.ts — lifecycle + promotion tests
│       └── watcher.test.ts   — event emission tests
```

---

## Chunk 1: Foundation (types, config, state)

### Task 1: Project Setup

**Files:**
- Create: `office/package.json`
- Create: `office/tsconfig.json`

- [ ] **Step 1: Create office directory**

```bash
mkdir -p office/supervisor/__tests__
```

- [ ] **Step 2: Create package.json**

```json
{
  "name": "u2algo-office",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch supervisor/index.ts",
    "build": "tsc",
    "start": "node dist/supervisor/index.js --daemon",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "chokidar": "^4.0.0",
    "ws": "^8.18.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/ws": "^8.5.0",
    "tsx": "^4.19.0",
    "typescript": "^5.7.0",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "rootDir": ".",
    "strict": true,
    "esModuleInterop": true,
    "declaration": true,
    "sourceMap": true,
    "skipLibCheck": true
  },
  "include": ["supervisor/**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 4: Install dependencies**

```bash
cd office && npm install
```

- [ ] **Step 5: Commit**

```bash
git add office/package.json office/tsconfig.json office/package-lock.json
git commit -m "chore(office): initialize supervisor project with dependencies"
```

---

### Task 2: Shared Types

**Files:**
- Create: `office/supervisor/types.ts`

- [ ] **Step 1: Write types**

```typescript
// Agent lifecycle types
export type AgentType = "permanent" | "contract" | "temporary";
export type AgentStatus = "working" | "idle" | "sleeping" | "error";
export type RoomStatus = "active" | "idle" | "closed";

export interface Agent {
  id: string;
  name: string;
  type: AgentType;
  status: AgentStatus;
  currentTask?: string;
  progress?: number;
  roomId?: string;
  domain: string[];
  taskCount: number;
  createdAt: number;
  lastActiveAt: number;
}

export interface Room {
  id: string;
  name: string;
  domain: string[];
  agents: string[];
  status: RoomStatus;
  createdAt: number;
}

export interface PendingAction {
  id: string;
  action: string;
  description: string;
  requestedBy: string;
  requestedAt: number;
}

// WebSocket message types
export type ServerMessage =
  | { type: "state"; rooms: Room[]; agents: Agent[]; pending: PendingAction[] }
  | { type: "agent-update"; agentId: string; status: AgentStatus; task?: string; progress?: number }
  | { type: "room-created"; room: Room }
  | { type: "room-closed"; roomId: string }
  | { type: "log"; agentId: string; message: string; level: "info" | "warn" | "error" }
  | { type: "approval-request"; id: string; action: string; description: string }
  | { type: "agent-promoted"; agentId: string; from: AgentType; to: AgentType };

export type ClientMessage =
  | { type: "command"; command: string; args: string[] }
  | { type: "talk"; roomId: string; message: string }
  | { type: "approve"; requestId: string }
  | { type: "reject"; requestId: string };

// Domain mapping for auto-assignment
export interface DomainConfig {
  name: string;
  patterns: string[]; // file glob patterns
  defaultRoom: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add office/supervisor/types.ts
git commit -m "feat(office): add shared types for supervisor, agents, rooms, messages"
```

---

### Task 3: Configuration

**Files:**
- Create: `office/supervisor/config.ts`

- [ ] **Step 1: Write config**

```typescript
import type { DomainConfig } from "./types.js";

export const WS_PORT = 3334;
export const OFFICE_3D_PORT = 3333;
export const STATE_FILE = ".office-state.json";

// How many times a domain must be requested before auto-promoting to permanent
export const PROMOTE_THRESHOLD = 3;
// Days to look back for usage frequency
export const USAGE_WINDOW_DAYS = 7;

export const PERMANENT_AGENTS = [
  { name: "trading-core", domain: ["bot", "signals", "analysis", "backtest", "performance", "indicators"] },
  { name: "platform-infra", domain: ["auth", "admin", "settings", "payments", "marketplace"] },
  { name: "frontend-ui", domain: ["components", "ui", "layout", "css", "responsive"] },
  { name: "education-games", domain: ["education", "school", "kids", "games"] },
] as const;

export const CONTRACT_AGENTS = [
  { name: "marketing-seo", domain: ["blog", "seo", "social", "swarm", "marketing"] },
] as const;

export const DOMAIN_MAP: DomainConfig[] = [
  { name: "trading", patterns: ["app/bot/**", "app/signals/**", "app/analysis/**", "app/backtest/**", "app/performance/**"], defaultRoom: "Trading Room" },
  { name: "education", patterns: ["app/education/**", "components/education/**"], defaultRoom: "Education Room" },
  { name: "platform", patterns: ["app/admin/**", "app/settings/**", "app/auth/**", "app/marketplace/**"], defaultRoom: "Platform Room" },
  { name: "marketing", patterns: ["app/blog/**", "app/blognews/**", "components/marketing/**", "app/swarm/**"], defaultRoom: "Marketing Room" },
  { name: "ui", patterns: ["components/**", "app/globals.css", "lib/design-tokens.ts"], defaultRoom: "Frontend Room" },
];
```

- [ ] **Step 2: Commit**

```bash
git add office/supervisor/config.ts
git commit -m "feat(office): add supervisor configuration with agent and domain definitions"
```

---

### Task 4: State Store (TDD)

**Files:**
- Create: `office/supervisor/state.ts`
- Create: `office/supervisor/__tests__/state.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { OfficeState } from "../state.js";

describe("OfficeState", () => {
  let state: OfficeState;

  beforeEach(() => {
    state = new OfficeState(); // in-memory only, no file persistence in tests
  });

  describe("rooms", () => {
    it("creates a room", () => {
      const room = state.createRoom("Trading Room", ["bot", "signals"]);
      expect(room.name).toBe("Trading Room");
      expect(room.domain).toEqual(["bot", "signals"]);
      expect(room.status).toBe("active");
      expect(state.getRooms()).toHaveLength(1);
    });

    it("closes a room", () => {
      const room = state.createRoom("Temp Room", []);
      state.closeRoom(room.id);
      expect(state.getRoom(room.id)?.status).toBe("closed");
    });

    it("returns undefined for missing room", () => {
      expect(state.getRoom("nonexistent")).toBeUndefined();
    });
  });

  describe("agents", () => {
    it("creates a permanent agent", () => {
      const agent = state.createAgent("trading-core", "permanent", ["bot", "signals"]);
      expect(agent.name).toBe("trading-core");
      expect(agent.type).toBe("permanent");
      expect(agent.status).toBe("idle");
      expect(agent.taskCount).toBe(0);
    });

    it("assigns agent to room", () => {
      const room = state.createRoom("Room A", []);
      const agent = state.createAgent("test-agent", "temporary", []);
      state.assignAgentToRoom(agent.id, room.id);
      expect(state.getAgent(agent.id)?.roomId).toBe(room.id);
      expect(state.getRoom(room.id)?.agents).toContain(agent.id);
    });

    it("updates agent status", () => {
      const agent = state.createAgent("test", "permanent", []);
      state.updateAgent(agent.id, { status: "working", currentTask: "fixing bug" });
      const updated = state.getAgent(agent.id);
      expect(updated?.status).toBe("working");
      expect(updated?.currentTask).toBe("fixing bug");
    });

    it("increments task count", () => {
      const agent = state.createAgent("test", "contract", []);
      state.incrementTaskCount(agent.id);
      state.incrementTaskCount(agent.id);
      expect(state.getAgent(agent.id)?.taskCount).toBe(2);
    });

    it("removes temporary agent", () => {
      const agent = state.createAgent("temp", "temporary", []);
      state.removeAgent(agent.id);
      expect(state.getAgent(agent.id)).toBeUndefined();
    });

    it("refuses to remove permanent agent", () => {
      const agent = state.createAgent("perm", "permanent", []);
      expect(() => state.removeAgent(agent.id)).toThrow();
    });
  });

  describe("pending actions", () => {
    it("adds and retrieves pending action", () => {
      const action = state.addPendingAction("deploy", "Deploy to Railway", "supervisor");
      expect(state.getPendingActions()).toHaveLength(1);
      expect(action.action).toBe("deploy");
    });

    it("resolves pending action", () => {
      const action = state.addPendingAction("deploy", "Deploy", "supervisor");
      state.resolvePendingAction(action.id);
      expect(state.getPendingActions()).toHaveLength(0);
    });
  });

  describe("snapshot", () => {
    it("returns full state snapshot", () => {
      state.createRoom("Room", []);
      state.createAgent("agent", "permanent", []);
      state.addPendingAction("test", "Test", "x");
      const snap = state.snapshot();
      expect(snap.rooms).toHaveLength(1);
      expect(snap.agents).toHaveLength(1);
      expect(snap.pending).toHaveLength(1);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd office && npx vitest run --reporter=verbose
```
Expected: FAIL — `OfficeState` not found.

- [ ] **Step 3: Implement state.ts**

```typescript
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import type { Agent, AgentType, Room, PendingAction } from "./types.js";
import { STATE_FILE } from "./config.js";

export class OfficeState {
  private rooms = new Map<string, Room>();
  private agents = new Map<string, Agent>();
  private pending = new Map<string, PendingAction>();
  private persistPath?: string;

  constructor(persistPath?: string) {
    this.persistPath = persistPath;
    if (persistPath && existsSync(persistPath)) {
      this.load(persistPath);
    }
  }

  // --- Rooms ---
  createRoom(name: string, domain: string[]): Room {
    const room: Room = {
      id: randomUUID(),
      name,
      domain,
      agents: [],
      status: "active",
      createdAt: Date.now(),
    };
    this.rooms.set(room.id, room);
    this.persist();
    return room;
  }

  getRoom(id: string): Room | undefined {
    return this.rooms.get(id);
  }

  getRooms(): Room[] {
    return [...this.rooms.values()];
  }

  closeRoom(id: string): void {
    const room = this.rooms.get(id);
    if (room) {
      room.status = "closed";
      this.persist();
    }
  }

  // --- Agents ---
  createAgent(name: string, type: AgentType, domain: string[]): Agent {
    const agent: Agent = {
      id: randomUUID(),
      name,
      type,
      status: "idle",
      domain,
      taskCount: 0,
      createdAt: Date.now(),
      lastActiveAt: Date.now(),
    };
    this.agents.set(agent.id, agent);
    this.persist();
    return agent;
  }

  getAgent(id: string): Agent | undefined {
    return this.agents.get(id);
  }

  getAgents(): Agent[] {
    return [...this.agents.values()];
  }

  getAgentByName(name: string): Agent | undefined {
    return this.getAgents().find((a) => a.name === name);
  }

  updateAgent(id: string, updates: Partial<Pick<Agent, "status" | "currentTask" | "progress" | "roomId" | "type">>): void {
    const agent = this.agents.get(id);
    if (agent) {
      Object.assign(agent, updates, { lastActiveAt: Date.now() });
      this.persist();
    }
  }

  assignAgentToRoom(agentId: string, roomId: string): void {
    const agent = this.agents.get(agentId);
    const room = this.rooms.get(roomId);
    if (agent && room) {
      // Remove from old room
      if (agent.roomId) {
        const oldRoom = this.rooms.get(agent.roomId);
        if (oldRoom) {
          oldRoom.agents = oldRoom.agents.filter((id) => id !== agentId);
        }
      }
      agent.roomId = roomId;
      if (!room.agents.includes(agentId)) {
        room.agents.push(agentId);
      }
      this.persist();
    }
  }

  incrementTaskCount(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.taskCount++;
      agent.lastActiveAt = Date.now();
      this.persist();
    }
  }

  removeAgent(id: string): void {
    const agent = this.agents.get(id);
    if (!agent) return;
    if (agent.type === "permanent") {
      throw new Error("Cannot remove permanent agent");
    }
    // Remove from room
    if (agent.roomId) {
      const room = this.rooms.get(agent.roomId);
      if (room) {
        room.agents = room.agents.filter((aid) => aid !== id);
      }
    }
    this.agents.delete(id);
    this.persist();
  }

  // --- Pending Actions ---
  addPendingAction(action: string, description: string, requestedBy: string): PendingAction {
    const pa: PendingAction = {
      id: randomUUID(),
      action,
      description,
      requestedBy,
      requestedAt: Date.now(),
    };
    this.pending.set(pa.id, pa);
    this.persist();
    return pa;
  }

  getPendingActions(): PendingAction[] {
    return [...this.pending.values()];
  }

  resolvePendingAction(id: string): void {
    this.pending.delete(id);
    this.persist();
  }

  // --- Snapshot ---
  snapshot() {
    return {
      rooms: this.getRooms(),
      agents: this.getAgents(),
      pending: this.getPendingActions(),
    };
  }

  // --- Persistence ---
  private persist(): void {
    if (!this.persistPath) return;
    const data = {
      rooms: Object.fromEntries(this.rooms),
      agents: Object.fromEntries(this.agents),
      pending: Object.fromEntries(this.pending),
    };
    writeFileSync(this.persistPath, JSON.stringify(data, null, 2));
  }

  private load(path: string): void {
    try {
      const raw = JSON.parse(readFileSync(path, "utf-8"));
      if (raw.rooms) for (const [k, v] of Object.entries(raw.rooms)) this.rooms.set(k, v as Room);
      if (raw.agents) for (const [k, v] of Object.entries(raw.agents)) this.agents.set(k, v as Agent);
      if (raw.pending) for (const [k, v] of Object.entries(raw.pending)) this.pending.set(k, v as PendingAction);
    } catch { /* ignore corrupt state */ }
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd office && npx vitest run --reporter=verbose
```
Expected: All 10 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add office/supervisor/state.ts office/supervisor/__tests__/state.test.ts
git commit -m "feat(office): add OfficeState store with CRUD and persistence (TDD)"
```

---

## Chunk 2: Orchestrator + WebSocket + Entry Point

### Task 5: Agent Orchestrator (TDD)

**Files:**
- Create: `office/supervisor/orchestrator.ts`
- Create: `office/supervisor/__tests__/orchestrator.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { Orchestrator } from "../orchestrator.js";
import { OfficeState } from "../state.js";

describe("Orchestrator", () => {
  let state: OfficeState;
  let orch: Orchestrator;

  beforeEach(() => {
    state = new OfficeState();
    orch = new Orchestrator(state);
  });

  it("initializes permanent agents on boot", () => {
    orch.boot();
    const agents = state.getAgents();
    expect(agents.filter((a) => a.type === "permanent")).toHaveLength(4);
    expect(agents.find((a) => a.name === "trading-core")).toBeDefined();
    expect(agents.find((a) => a.name === "platform-infra")).toBeDefined();
    expect(agents.find((a) => a.name === "frontend-ui")).toBeDefined();
    expect(agents.find((a) => a.name === "education-games")).toBeDefined();
  });

  it("initializes contract agents on boot", () => {
    orch.boot();
    const agents = state.getAgents();
    expect(agents.filter((a) => a.type === "contract")).toHaveLength(1);
    expect(agents.find((a) => a.name === "marketing-seo")).toBeDefined();
  });

  it("creates rooms for each permanent agent on boot", () => {
    orch.boot();
    const rooms = state.getRooms();
    expect(rooms.length).toBeGreaterThanOrEqual(4);
  });

  it("wakes a sleeping contract agent", () => {
    orch.boot();
    const agent = state.getAgentByName("marketing-seo");
    if (agent) {
      state.updateAgent(agent.id, { status: "sleeping" });
      orch.requestAgent("marketing-seo", "SEO audit");
      expect(state.getAgent(agent.id)?.status).toBe("working");
      expect(state.getAgent(agent.id)?.currentTask).toBe("SEO audit");
    }
  });

  it("promotes contract to permanent after threshold", () => {
    orch.boot();
    const agent = state.getAgentByName("marketing-seo");
    if (agent) {
      // Simulate 3 tasks
      state.incrementTaskCount(agent.id);
      state.incrementTaskCount(agent.id);
      state.incrementTaskCount(agent.id);
      const promoted = orch.checkPromotion(agent.id);
      expect(promoted).toBe(true);
      expect(state.getAgent(agent.id)?.type).toBe("permanent");
    }
  });

  it("creates temporary agent for unknown domain", () => {
    orch.boot();
    const agent = orch.requestAgent("unknown-domain", "one-off task");
    expect(agent.type).toBe("temporary");
    expect(agent.currentTask).toBe("one-off task");
  });

  it("finds agent by domain pattern", () => {
    orch.boot();
    const agent = orch.findAgentForDomain("bot");
    expect(agent?.name).toBe("trading-core");
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
cd office && npx vitest run --reporter=verbose
```

- [ ] **Step 3: Implement orchestrator.ts**

```typescript
import type { Agent } from "./types.js";
import { OfficeState } from "./state.js";
import { PERMANENT_AGENTS, CONTRACT_AGENTS, PROMOTE_THRESHOLD, DOMAIN_MAP } from "./config.js";

export class Orchestrator {
  constructor(private state: OfficeState) {}

  boot(): void {
    // Create permanent agents and their rooms
    for (const def of PERMANENT_AGENTS) {
      if (!this.state.getAgentByName(def.name)) {
        const agent = this.state.createAgent(def.name, "permanent", [...def.domain]);
        const room = this.state.createRoom(
          def.name.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) + " Room",
          [...def.domain],
        );
        this.state.assignAgentToRoom(agent.id, room.id);
      }
    }

    // Create contract agents
    for (const def of CONTRACT_AGENTS) {
      if (!this.state.getAgentByName(def.name)) {
        const agent = this.state.createAgent(def.name, "contract", [...def.domain]);
        agent.status = "sleeping";
        this.state.updateAgent(agent.id, { status: "sleeping" });
      }
    }
  }

  requestAgent(nameOrDomain: string, task: string): Agent {
    // Try to find existing agent by name
    let agent = this.state.getAgentByName(nameOrDomain);
    if (!agent) {
      // Try to find by domain
      agent = this.findAgentForDomain(nameOrDomain) ?? undefined;
    }

    if (agent) {
      // Wake if sleeping
      this.state.updateAgent(agent.id, { status: "working", currentTask: task });
      this.state.incrementTaskCount(agent.id);

      // Ensure agent has a room
      if (!agent.roomId) {
        const room = this.state.createRoom(`${agent.name} Room`, agent.domain);
        this.state.assignAgentToRoom(agent.id, room.id);
      }
      return this.state.getAgent(agent.id)!;
    }

    // Create temporary agent
    const tempAgent = this.state.createAgent(nameOrDomain, "temporary", [nameOrDomain]);
    this.state.updateAgent(tempAgent.id, { status: "working", currentTask: task });
    this.state.incrementTaskCount(tempAgent.id);
    const room = this.state.createRoom(`${nameOrDomain} Room`, [nameOrDomain]);
    this.state.assignAgentToRoom(tempAgent.id, room.id);
    return this.state.getAgent(tempAgent.id)!;
  }

  findAgentForDomain(domain: string): Agent | null {
    for (const agent of this.state.getAgents()) {
      if (agent.domain.includes(domain)) return agent;
    }
    return null;
  }

  checkPromotion(agentId: string): boolean {
    const agent = this.state.getAgent(agentId);
    if (!agent || agent.type === "permanent") return false;

    if (agent.taskCount >= PROMOTE_THRESHOLD) {
      this.state.updateAgent(agentId, { type: "permanent" });
      return true;
    }
    return false;
  }

  completeTask(agentId: string): void {
    const agent = this.state.getAgent(agentId);
    if (!agent) return;

    this.state.updateAgent(agentId, { status: "idle", currentTask: undefined, progress: undefined });

    // Check promotion
    this.checkPromotion(agentId);

    // Destroy temporary agents when idle
    if (agent.type === "temporary") {
      this.state.removeAgent(agentId);
    }
  }
}
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
cd office && npx vitest run --reporter=verbose
```

- [ ] **Step 5: Commit**

```bash
git add office/supervisor/orchestrator.ts office/supervisor/__tests__/orchestrator.test.ts
git commit -m "feat(office): add Orchestrator with agent lifecycle and promotion (TDD)"
```

---

### Task 6: WebSocket Server

**Files:**
- Create: `office/supervisor/ws-server.ts`

- [ ] **Step 1: Implement WebSocket server**

```typescript
import { WebSocketServer, WebSocket } from "ws";
import type { ServerMessage, ClientMessage } from "./types.js";
import type { OfficeState } from "./state.js";
import type { Orchestrator } from "./orchestrator.js";
import { WS_PORT } from "./config.js";

export class OfficeWSServer {
  private wss: WebSocketServer;
  private clients = new Set<WebSocket>();

  constructor(
    private state: OfficeState,
    private orchestrator: Orchestrator,
    port = WS_PORT,
  ) {
    this.wss = new WebSocketServer({ port });

    this.wss.on("connection", (ws) => {
      this.clients.add(ws);

      // Send initial state
      this.send(ws, { type: "state", ...this.state.snapshot() });

      ws.on("message", (data) => {
        try {
          const msg: ClientMessage = JSON.parse(data.toString());
          this.handleMessage(ws, msg);
        } catch { /* ignore malformed */ }
      });

      ws.on("close", () => this.clients.delete(ws));
    });
  }

  private handleMessage(_ws: WebSocket, msg: ClientMessage): void {
    switch (msg.type) {
      case "command":
        this.handleCommand(msg.command, msg.args);
        break;
      case "talk":
        this.handleTalk(msg.roomId, msg.message);
        break;
      case "approve":
        this.state.resolvePendingAction(msg.requestId);
        this.broadcastState();
        break;
      case "reject":
        this.state.resolvePendingAction(msg.requestId);
        this.broadcastState();
        break;
    }
  }

  private handleCommand(command: string, args: string[]): void {
    switch (command) {
      case "status":
        this.broadcastState();
        break;
      case "create-room":
        if (args[0]) {
          const room = this.state.createRoom(args[0], args.slice(1));
          this.broadcast({ type: "room-created", room });
        }
        break;
      case "assign":
        if (args[0] && args[1]) {
          const agent = this.state.getAgentByName(args[0]);
          if (agent) this.state.assignAgentToRoom(agent.id, args[1]);
          this.broadcastState();
        }
        break;
      case "promote":
        if (args[0]) {
          const agent = this.state.getAgentByName(args[0]);
          if (agent) {
            this.state.updateAgent(agent.id, { type: "permanent" });
            this.broadcast({ type: "agent-promoted", agentId: agent.id, from: agent.type, to: "permanent" });
          }
        }
        break;
    }
  }

  private handleTalk(roomId: string, message: string): void {
    const room = this.state.getRoom(roomId);
    if (!room) return;
    // Log the message to all room agents
    for (const agentId of room.agents) {
      this.broadcast({ type: "log", agentId, message: `[user] ${message}`, level: "info" });
    }
  }

  broadcast(msg: ServerMessage): void {
    const data = JSON.stringify(msg);
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    }
  }

  broadcastState(): void {
    this.broadcast({ type: "state", ...this.state.snapshot() });
  }

  close(): void {
    this.wss.close();
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add office/supervisor/ws-server.ts
git commit -m "feat(office): add WebSocket server with command routing and broadcast"
```

---

### Task 7: File Watcher

**Files:**
- Create: `office/supervisor/watcher.ts`

- [ ] **Step 1: Implement watcher**

```typescript
import { watch } from "chokidar";
import { execSync } from "node:child_process";
import { DOMAIN_MAP } from "./config.js";
import type { Orchestrator } from "./orchestrator.js";
import type { OfficeWSServer } from "./ws-server.js";

export class ProjectWatcher {
  private fsWatcher?: ReturnType<typeof watch>;

  constructor(
    private projectRoot: string,
    private orchestrator: Orchestrator,
    private wsServer: OfficeWSServer,
  ) {}

  start(): void {
    // Watch frontend directory for changes
    this.fsWatcher = watch(`${this.projectRoot}/frontend`, {
      ignored: ["**/node_modules/**", "**/.next/**", "**/dist/**"],
      persistent: true,
      ignoreInitial: true,
    });

    this.fsWatcher.on("change", (path) => this.onFileChange(path));
    this.fsWatcher.on("add", (path) => this.onFileChange(path));
  }

  private onFileChange(filePath: string): void {
    const relativePath = filePath.replace(this.projectRoot, "").replace(/\\/g, "/");

    // Find which domain this file belongs to
    for (const domain of DOMAIN_MAP) {
      for (const pattern of domain.patterns) {
        const simplePattern = pattern.replace("/**", "");
        if (relativePath.includes(simplePattern)) {
          this.wsServer.broadcast({
            type: "log",
            agentId: "supervisor",
            message: `File changed: ${relativePath} (domain: ${domain.name})`,
            level: "info",
          });
          return;
        }
      }
    }
  }

  getGitStatus(): string {
    try {
      return execSync("git status --short", { cwd: this.projectRoot, encoding: "utf-8" });
    } catch {
      return "";
    }
  }

  getLastCommit(): string {
    try {
      return execSync("git log --oneline -1", { cwd: this.projectRoot, encoding: "utf-8" }).trim();
    } catch {
      return "unknown";
    }
  }

  stop(): void {
    this.fsWatcher?.close();
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add office/supervisor/watcher.ts
git commit -m "feat(office): add file watcher with domain detection"
```

---

### Task 8: Entry Point (Daemon)

**Files:**
- Create: `office/supervisor/index.ts`

- [ ] **Step 1: Implement entry point**

```typescript
import { resolve } from "node:path";
import { OfficeState } from "./state.js";
import { Orchestrator } from "./orchestrator.js";
import { OfficeWSServer } from "./ws-server.js";
import { ProjectWatcher } from "./watcher.js";
import { STATE_FILE, WS_PORT } from "./config.js";

const PROJECT_ROOT = resolve(import.meta.dirname, "../..");
const isDaemon = process.argv.includes("--daemon");

async function main() {
  console.log("🏢 u2Algo Virtual Office — Supervisor starting...");

  // Initialize state with persistence
  const statePath = resolve(PROJECT_ROOT, STATE_FILE);
  const state = new OfficeState(statePath);

  // Initialize orchestrator and boot agents
  const orchestrator = new Orchestrator(state);
  orchestrator.boot();

  const agents = state.getAgents();
  const rooms = state.getRooms();
  console.log(`   Agents: ${agents.length} (${agents.filter((a) => a.type === "permanent").length} permanent)`);
  console.log(`   Rooms: ${rooms.length}`);

  // Start WebSocket server
  const wsServer = new OfficeWSServer(state, orchestrator, WS_PORT);
  console.log(`   WebSocket: ws://localhost:${WS_PORT}`);
  console.log(`   3D Office: http://localhost:3333 (start separately)`);

  // Start file watcher
  const watcher = new ProjectWatcher(PROJECT_ROOT, orchestrator, wsServer);
  watcher.start();
  console.log(`   Watching: ${PROJECT_ROOT}/frontend`);

  console.log("\n✅ Supervisor ready. Waiting for connections...\n");

  // Broadcast state every 5 seconds
  const interval = setInterval(() => {
    wsServer.broadcastState();
  }, 5000);

  // Graceful shutdown
  const shutdown = () => {
    console.log("\n🛑 Supervisor shutting down...");
    clearInterval(interval);
    watcher.stop();
    wsServer.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Keep alive
  if (isDaemon) {
    process.stdin.resume();
  }
}

main().catch((err) => {
  console.error("Supervisor failed to start:", err);
  process.exit(1);
});
```

- [ ] **Step 2: Verify it starts**

```bash
cd office && npx tsx supervisor/index.ts
```
Expected: Prints startup info, shows agents and rooms, WebSocket listening. Ctrl+C to stop.

- [ ] **Step 3: Commit**

```bash
git add office/supervisor/index.ts
git commit -m "feat(office): add supervisor entry point with daemon mode and graceful shutdown"
```

---

### Task 9: Add to .gitignore and Final Verification

- [ ] **Step 1: Add state file to gitignore**

Append to root `.gitignore`:
```
.office-state.json
```

- [ ] **Step 2: Run full test suite**

```bash
cd office && npx vitest run
```
Expected: All tests pass (17+ tests).

- [ ] **Step 3: Run supervisor to verify end-to-end**

```bash
cd office && npx tsx supervisor/index.ts
```
Expected: Boots with 5 agents (4 permanent + 1 contract), 4 rooms, WebSocket on :3334.

- [ ] **Step 4: Final commit**

```bash
git add .gitignore office/
git commit -m "feat(office): complete supervisor agent with state, orchestrator, WS server, watcher"
```

---

## Chunk 3: Agent Blueprints + Auditor

### Task 10: Agent Blueprints

**Files:**
- Create: `office/supervisor/blueprints.ts`

Supervisor her agent tipi icin uzmanlik, kurallar, skills ve denetim kriterleri bilir.
Bu sayede agent olusturulurken dogru prompt, skills ve kurallarla yaratilir.

- [ ] **Step 1: Write blueprints**

```typescript
export interface AgentBlueprint {
  name: string;
  role: string;
  expertise: string[];
  skills: {
    before: string[];  // skills to invoke BEFORE each task
    after: string[];   // skills to invoke AFTER each task
  };
  rules: string[];
  auditCriteria: string[];
  promptPrefix: string;
}

export const BLUEPRINTS: Record<string, AgentBlueprint> = {
  "trading-core": {
    name: "trading-core",
    role: "Trading Core Engineer",
    expertise: [
      "Bot management (start/stop/config/multi-bot)",
      "Signal generation and WebSocket streaming",
      "Technical analysis (EW, SMC, support/resistance)",
      "Backtest engine (single/multi-indicator, compare mode)",
      "Performance analytics (PnL, Sharpe, drawdown)",
      "Indicator marketplace integration",
    ],
    skills: {
      before: ["superpowers:brainstorming", "superpowers:test-driven-development"],
      after: ["superpowers:verification-before-completion", "superpowers:requesting-code-review", "superpowers:simplify"],
    },
    rules: [
      "Never modify trading logic without writing tests first (TDD mandatory)",
      "All API calls must have timeout and retry logic",
      "Bot state changes must be logged to audit trail",
      "WebSocket connections must handle reconnect gracefully",
      "Never expose internal API URLs (railway.internal) to frontend",
      "Use skeleton loading states, never blank screens",
      "Signal confidence must be 0-100 range, validated",
    ],
    auditCriteria: [
      "Tests exist for all new trading logic",
      "No hardcoded API URLs",
      "Error boundaries on all bot/signal components",
      "Retry logic on all AI engine calls",
      "TypeScript strict — no any types",
    ],
    promptPrefix: "You are the Trading Core specialist for u2Algo. You own /bot, /signals, /analysis, /backtest, /performance, /indicators pages and all trading-related backend logic. You follow TDD strictly and use superpowers skills before and after every task.",
  },

  "platform-infra": {
    name: "platform-infra",
    role: "Platform Infrastructure Engineer",
    expertise: [
      "Authentication (JWT, 2FA, session management)",
      "Admin panel (user management, bot control, audit logs)",
      "Payment processing (Stripe, Iyzico, PayTR, crypto)",
      "Settings and user preferences",
      "Marketplace (publish, purchase, review)",
      "i18n and localization",
    ],
    skills: {
      before: ["superpowers:brainstorming", "superpowers:test-driven-development"],
      after: ["superpowers:verification-before-completion", "superpowers:requesting-code-review"],
    },
    rules: [
      "OWASP Top 10 compliance mandatory on all auth/payment code",
      "Never log sensitive data (passwords, tokens, card numbers)",
      "Admin endpoints must check role='admin' server-side",
      "All payment webhooks must be idempotent",
      "CSRF token required on all state-changing requests",
      "Rate limiting on all public endpoints",
      "2FA validation must use constant-time comparison",
    ],
    auditCriteria: [
      "No sensitive data in logs or error messages",
      "Admin guard on all admin pages (both frontend and backend)",
      "Payment flows have idempotency keys",
      "CSRF protection on forms",
      "Input validation on all user-facing endpoints",
    ],
    promptPrefix: "You are the Platform Infrastructure specialist for u2Algo. You own /admin, /settings, /auth, /marketplace, /pricing pages and all auth/payment backend logic. Security is your top priority. Use superpowers skills before and after every task.",
  },

  "frontend-ui": {
    name: "frontend-ui",
    role: "Frontend UI/UX Engineer",
    expertise: [
      "React 19 + Next.js 16 component architecture",
      "Tailwind CSS 4 + design tokens",
      "Responsive design (mobile-first, 375px-1440px)",
      "Accessibility (WCAG 2.1 AA)",
      "Animation and transitions (CSS + Framer Motion)",
      "Core Web Vitals optimization",
      "shadcn/ui component patterns",
    ],
    skills: {
      before: ["superpowers:brainstorming", "frontend-design:frontend-design"],
      after: ["superpowers:verification-before-completion", "superpowers:simplify"],
    },
    rules: [
      "Every page must have: loading skeleton, empty state, error state",
      "All interactive elements min 44px touch target",
      "No horizontal scroll on any viewport",
      "Color contrast ratio minimum 4.5:1",
      "Use design tokens from lib/design-tokens.ts, never hardcoded colors",
      "Images must use next/image with proper sizes",
      "Bundle size: no import >50KB without lazy loading",
    ],
    auditCriteria: [
      "Responsive at 375px, 768px, 1024px, 1440px",
      "Loading/empty/error states present",
      "No layout shift (CLS < 0.1)",
      "Accessible: proper aria labels, keyboard navigation",
      "Design tokens used consistently",
    ],
    promptPrefix: "You are the Frontend UI/UX specialist for u2Algo. You review and improve all visual components, ensure responsive design, accessibility, and performance. You use design tokens and follow the project's design system. Use superpowers skills before and after every task.",
  },

  "education-games": {
    name: "education-games",
    role: "Education & Games Engineer",
    expertise: [
      "Education hub (modules, progress tracking, XP system)",
      "School curriculum (lessons, quizzes, certificates)",
      "Kids mode (age-appropriate UI, simplified interactions)",
      "7 interactive trading games",
      "React Three Fiber / Three.js for 3D games",
      "Gamification (U2Coin rewards, leaderboards, achievements)",
      "Dr. Wave AI tutor integration",
    ],
    skills: {
      before: ["superpowers:brainstorming", "superpowers:test-driven-development"],
      after: ["superpowers:verification-before-completion", "superpowers:requesting-code-review"],
    },
    rules: [
      "Games must run at 60fps minimum",
      "All game state must persist (localStorage + DB sync)",
      "Leaderboard updates must be debounced (max 1 write/5s)",
      "Kids mode: no external links, no payment prompts",
      "XP calculations must match backend (game-engine.ts === SQL)",
      "3D scenes must dispose resources on unmount (memory leak prevention)",
      "Every game must have: tutorial, scoring, leaderboard, reward",
    ],
    auditCriteria: [
      "60fps in game scenes (no jank)",
      "Game state persists across page reload",
      "XP/level thresholds consistent frontend ↔ backend",
      "Three.js resources properly disposed",
      "Kids mode has no inappropriate content paths",
    ],
    promptPrefix: "You are the Education & Games specialist for u2Algo. You own /education, /education/school, /education/kids, /education/games and all 7 game pages. You build engaging, educational experiences with gamification. 3D games use React Three Fiber. Use superpowers skills before and after every task.",
  },

  "marketing-seo": {
    name: "marketing-seo",
    role: "Marketing & SEO Engineer",
    expertise: [
      "Blog CMS and content pipeline",
      "SEO optimization (meta tags, structured data, sitemap)",
      "Social media integration (share buttons, OG images)",
      "Marketing swarm dashboard",
      "Content strategy and copywriting",
      "Analytics and conversion tracking",
    ],
    skills: {
      before: ["superpowers:brainstorming"],
      after: ["superpowers:verification-before-completion", "superpowers:simplify"],
    },
    rules: [
      "All pages must have unique title, description, canonical URL",
      "OG images required for all shareable pages",
      "JSON-LD structured data on relevant pages",
      "Blog content must be XSS-safe (HTML escaped)",
      "External links must have rel='noopener noreferrer'",
      "Sitemap must auto-update when routes change",
      "Lighthouse SEO score must be >90",
    ],
    auditCriteria: [
      "Meta tags present and unique per page",
      "Structured data validates (schema.org)",
      "No XSS vectors in user-generated content",
      "Sitemap includes all public routes",
      "Social share previews render correctly",
    ],
    promptPrefix: "You are the Marketing & SEO specialist for u2Algo. You own /blog, /blognews, the homepage, social components, and SEO infrastructure. You ensure maximum discoverability and conversion. Use superpowers skills before and after every task.",
  },
};

// Get blueprint for an agent, fallback to generic
export function getBlueprint(agentName: string): AgentBlueprint {
  return BLUEPRINTS[agentName] ?? {
    name: agentName,
    role: "General Engineer",
    expertise: [],
    skills: {
      before: ["superpowers:brainstorming"],
      after: ["superpowers:verification-before-completion"],
    },
    rules: [
      "Use superpowers skills before and after every task",
      "Write tests for new logic",
      "No hardcoded values",
    ],
    auditCriteria: ["Tests exist", "No TypeScript errors", "Code reviewed"],
    promptPrefix: `You are a specialist agent for u2Algo. Use superpowers skills before and after every task.`,
  };
}

// Generate full agent creation prompt from blueprint
export function generateAgentPrompt(blueprint: AgentBlueprint, task: string): string {
  return `${blueprint.promptPrefix}

## Your Expertise
${blueprint.expertise.map((e) => `- ${e}`).join("\n")}

## Rules (MUST follow)
${blueprint.rules.map((r) => `- ${r}`).join("\n")}

## Skills Protocol
BEFORE starting: invoke ${blueprint.skills.before.join(", ")}
AFTER completing: invoke ${blueprint.skills.after.join(", ")}

## Current Task
${task}`;
}
```

- [ ] **Step 2: Commit**

```bash
git add office/supervisor/blueprints.ts
git commit -m "feat(office): add agent blueprints with expertise, skills, rules, and audit criteria"
```

---

### Task 11: Auditor (Supervisor Reviews Agent Work)

**Files:**
- Create: `office/supervisor/auditor.ts`

Supervisor agent ciktisini blueprint kurallarina gore denetler.

- [ ] **Step 1: Write auditor**

```typescript
import type { Agent } from "./types.js";
import type { AgentBlueprint } from "./blueprints.js";
import { getBlueprint } from "./blueprints.js";
import type { OfficeState } from "./state.js";
import type { OfficeWSServer } from "./ws-server.js";

export interface AuditResult {
  agentId: string;
  agentName: string;
  passed: string[];
  failed: string[];
  warnings: string[];
  score: number; // 0-100
}

export class Auditor {
  constructor(
    private state: OfficeState,
    private wsServer: OfficeWSServer,
  ) {}

  // Run audit on an agent's completed work
  audit(agentId: string, changedFiles: string[]): AuditResult {
    const agent = this.state.getAgent(agentId);
    if (!agent) {
      return { agentId, agentName: "unknown", passed: [], failed: ["Agent not found"], warnings: [], score: 0 };
    }

    const blueprint = getBlueprint(agent.name);
    const result: AuditResult = {
      agentId,
      agentName: agent.name,
      passed: [],
      failed: [],
      warnings: [],
      score: 100,
    };

    // Check: did agent work within its domain?
    const outOfScope = this.checkDomainScope(agent, blueprint, changedFiles);
    if (outOfScope.length > 0) {
      result.warnings.push(`Files outside domain: ${outOfScope.join(", ")}`);
      result.score -= 10;
    }

    // Check: skills protocol followed?
    // (This would be checked via agent logs in real implementation)
    result.passed.push("Blueprint loaded for agent type");

    // Check each audit criterion
    for (const criterion of blueprint.auditCriteria) {
      // In real implementation, each criterion maps to a concrete check
      // For now, track as pending verification
      result.warnings.push(`Pending verification: ${criterion}`);
    }

    // Broadcast audit result
    this.wsServer.broadcast({
      type: "log",
      agentId: "supervisor",
      message: `Audit for ${agent.name}: score=${result.score}, passed=${result.passed.length}, warnings=${result.warnings.length}, failed=${result.failed.length}`,
      level: result.failed.length > 0 ? "error" : result.warnings.length > 0 ? "warn" : "info",
    });

    return result;
  }

  private checkDomainScope(agent: Agent, blueprint: AgentBlueprint, changedFiles: string[]): string[] {
    const domainPatterns = agent.domain;
    const outOfScope: string[] = [];

    for (const file of changedFiles) {
      const normalized = file.replace(/\\/g, "/");
      const inScope = domainPatterns.some((d) => normalized.includes(d));
      if (!inScope) {
        outOfScope.push(file);
      }
    }

    return outOfScope;
  }

  // Generate audit prompt for supervisor to review agent's work
  generateAuditPrompt(agentName: string, task: string, changedFiles: string[]): string {
    const blueprint = getBlueprint(agentName);
    return `You are the Supervisor auditing work by the "${agentName}" agent.

## Agent's Blueprint
Role: ${blueprint.role}
Expertise: ${blueprint.expertise.join(", ")}

## Rules the agent MUST have followed:
${blueprint.rules.map((r, i) => `${i + 1}. ${r}`).join("\n")}

## Audit Criteria:
${blueprint.auditCriteria.map((c, i) => `${i + 1}. ${c}`).join("\n")}

## Task that was assigned:
${task}

## Files changed:
${changedFiles.map((f) => `- ${f}`).join("\n")}

Review the changes against the rules and audit criteria. Report:
1. PASS: criteria that were met
2. FAIL: criteria that were violated (with explanation)
3. WARN: potential issues to investigate
4. SCORE: 0-100 overall quality`;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add office/supervisor/auditor.ts
git commit -m "feat(office): add Auditor for supervisor to review agent work against blueprints"
```

---

### Task 12: Update Orchestrator to Use Blueprints

**Files:**
- Modify: `office/supervisor/orchestrator.ts`

- [ ] **Step 1: Update orchestrator to inject blueprint into agent creation**

Add to orchestrator.ts — update `requestAgent` method to use `generateAgentPrompt`:

```typescript
// Add import at top
import { getBlueprint, generateAgentPrompt } from "./blueprints.js";

// Add method to Orchestrator class:
  getAgentPrompt(agentName: string, task: string): string {
    const blueprint = getBlueprint(agentName);
    return generateAgentPrompt(blueprint, task);
  }

  getAgentBlueprint(agentName: string) {
    return getBlueprint(agentName);
  }
```

- [ ] **Step 2: Update orchestrator tests**

Add to `office/supervisor/__tests__/orchestrator.test.ts`:

```typescript
  it("generates proper prompt from blueprint", () => {
    orch.boot();
    const prompt = orch.getAgentPrompt("trading-core", "Fix bot timeout");
    expect(prompt).toContain("Trading Core specialist");
    expect(prompt).toContain("superpowers:test-driven-development");
    expect(prompt).toContain("Fix bot timeout");
    expect(prompt).toContain("Never expose internal API URLs");
  });

  it("returns generic blueprint for unknown agent", () => {
    orch.boot();
    const prompt = orch.getAgentPrompt("random-agent", "Do something");
    expect(prompt).toContain("specialist agent");
    expect(prompt).toContain("superpowers:verification-before-completion");
  });
```

- [ ] **Step 3: Run tests**

```bash
cd office && npx vitest run
```
Expected: All tests pass including new ones.

- [ ] **Step 4: Commit**

```bash
git add office/supervisor/orchestrator.ts office/supervisor/__tests__/orchestrator.test.ts
git commit -m "feat(office): integrate blueprints into orchestrator for agent creation prompts"
```

---

## Success Criteria

- [ ] `office/` directory with clean TypeScript project
- [ ] 20+ tests passing (state + orchestrator + blueprint integration)
- [ ] Supervisor boots with 4 permanent + 1 contract agent
- [ ] Each agent has full blueprint: expertise, skills, rules, audit criteria
- [ ] `generateAgentPrompt()` produces complete agent creation prompt with skills protocol
- [ ] `Auditor` can review agent work against blueprint rules
- [ ] Auditor checks domain scope (agent didn't touch files outside its domain)
- [ ] WebSocket server accepts connections on :3334
- [ ] File watcher detects changes in frontend/
- [ ] State persists to .office-state.json
- [ ] Agent promotion works (contract -> permanent after 3 tasks)
- [ ] Graceful shutdown on SIGINT/SIGTERM

- [ ] `office/` directory with clean TypeScript project
- [ ] 17+ tests passing (state + orchestrator)
- [ ] Supervisor boots with 4 permanent + 1 contract agent
- [ ] WebSocket server accepts connections on :3334
- [ ] File watcher detects changes in frontend/
- [ ] State persists to .office-state.json
- [ ] Agent promotion works (contract -> permanent after 3 tasks)
- [ ] Graceful shutdown on SIGINT/SIGTERM
