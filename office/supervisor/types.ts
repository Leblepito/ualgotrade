/**
 * office/supervisor/types.ts
 * Shared type definitions for the Virtual Office Supervisor system.
 * Minimal seed — extended as new chunks land.
 */

/* ------------------------------------------------------------------ */
/*  Agent Identity                                                     */
/* ------------------------------------------------------------------ */

export type AgentName =
  | "trading-core"
  | "platform-infra"
  | "frontend-ui"
  | "education-games"
  | "marketing-seo";

export interface AgentBlueprint {
  name: AgentName;
  role: string;
  expertise: string[];
  /** Superpowers skills to run BEFORE the task */
  skillsBefore: string[];
  /** Superpowers skills to run AFTER the task */
  skillsAfter: string[];
  rules: string[];
  auditCriteria: string[];
  /** Glob patterns that define this agent's allowed file scope */
  domainPaths: string[];
}

/* ------------------------------------------------------------------ */
/*  Task                                                               */
/* ------------------------------------------------------------------ */

export type TaskStatus =
  | "queued"
  | "assigned"
  | "running"
  | "review"
  | "done"
  | "failed";

export type TaskPriority = "critical" | "high" | "medium" | "low";

export interface Task {
  id: string;
  title: string;
  description: string;
  assignee?: AgentName;
  status: TaskStatus;
  priority: TaskPriority;
  createdAt: string;
  updatedAt: string;
  /** Files the task is expected to touch */
  scopePaths?: string[];
}

/* ------------------------------------------------------------------ */
/*  Audit                                                              */
/* ------------------------------------------------------------------ */

export interface AuditResult {
  agentId: string;
  agentName: AgentName;
  taskId: string;
  passed: string[];
  failed: string[];
  warnings: string[];
  /** 0-100 overall quality score */
  score: number;
  timestamp: string;
}

/* ------------------------------------------------------------------ */
/*  WebSocket Events                                                   */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Sub-agent                                                          */
/* ------------------------------------------------------------------ */

export interface SubAgent {
  id: string;
  parentId: string;
  name: string;
  task: string;
  domain?: string[];
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/*  File Lock                                                          */
/* ------------------------------------------------------------------ */

export interface FileLock {
  filePath: string;
  agentId: string;
  agentName: string;
  acquiredAt: number; // epoch ms
}

export interface LockResult {
  acquired: boolean;
  heldBy?: string;
}

/* ------------------------------------------------------------------ */
/*  Parallel Coordination                                              */
/* ------------------------------------------------------------------ */

export interface ParallelTask {
  agentName: AgentName;
  task: string;
  domain?: string[];
}

export interface RunningTask {
  id: string;
  agentName: AgentName;
  task: string;
  lockedFiles: string[];
  startedAt: number;
}

/* ------------------------------------------------------------------ */
/*  WebSocket Events                                                   */
/* ------------------------------------------------------------------ */

export type WsEventType =
  | "agent:status"
  | "task:update"
  | "audit:result"
  | "supervisor:log";

export interface WsEvent<T = unknown> {
  type: WsEventType;
  payload: T;
  ts: string;
}

/* ------------------------------------------------------------------ */
/*  Virtual Office — Agent & Room Types                               */
/* ------------------------------------------------------------------ */

/** Every agent belongs to exactly one type. */
export type AgentType = "permanent" | "contract" | "temporary";

/** Lifecycle status of an agent inside the office. */
export type AgentStatus =
  | "sleeping"
  | "idle"
  | "working"
  | "reviewing"
  | "paused";

/** Status of a virtual room. */
export type RoomStatus = "empty" | "active" | "archived";

export interface Agent {
  id: string;
  name: string;
  type: AgentType;
  status: AgentStatus;
  domain: string;
  currentRoom: string | null;
  skills: string[];
  promotionScore: number;
  /** ISO-8601 timestamp of last activity */
  lastActive: string;
}

export interface Room {
  id: string;
  name: string;
  status: RoomStatus;
  assignedAgents: string[];
  domain: string;
  /** ISO-8601 creation timestamp */
  createdAt: string;
}

export interface PendingAction {
  id: string;
  type: "create-room" | "assign" | "promote" | "wake" | "dismiss";
  payload: Record<string, unknown>;
  /** ISO-8601 timestamp */
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/*  Virtual Office — WebSocket Protocol                               */
/* ------------------------------------------------------------------ */

export type ServerMessage =
  | { kind: "state"; agents: Agent[]; rooms: Room[]; pending: PendingAction[] }
  | { kind: "agent-update"; agent: Agent }
  | { kind: "room-update"; room: Room }
  | { kind: "log"; text: string; level: "info" | "warn" | "error" };

export type ClientMessage =
  | { kind: "status" }
  | { kind: "create-room"; name: string; domain: string }
  | { kind: "assign"; agentId: string; roomId: string }
  | { kind: "promote"; agentId: string }
  | { kind: "talk"; agentId: string; message: string };

/* ------------------------------------------------------------------ */
/*  Domain configuration                                              */
/* ------------------------------------------------------------------ */

export interface DomainConfig {
  name: string;
  pathPatterns: string[];
  defaultRoom: string;
}
