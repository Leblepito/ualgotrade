/**
 * Re-export supervisor types used by the 3D client.
 * Duplicated here to avoid cross-package import issues at build time.
 */

/* ── Agent ── */

export type AgentType = "permanent" | "contract" | "temporary";

export type AgentStatus =
  | "sleeping"
  | "idle"
  | "working"
  | "reviewing"
  | "paused";

export interface Agent {
  id: string;
  name: string;
  type: AgentType;
  status: AgentStatus;
  domain: string;
  currentRoom: string | null;
  skills: string[];
  promotionScore: number;
  lastActive: string;
}

/* ── Room ── */

export type RoomStatus = "empty" | "active" | "archived";

export interface Room {
  id: string;
  name: string;
  status: RoomStatus;
  assignedAgents: string[];
  domain: string;
  createdAt: string;
}

/* ── Pending Action ── */

export interface PendingAction {
  id: string;
  type: "create-room" | "assign" | "promote" | "wake" | "dismiss";
  payload: Record<string, unknown>;
  createdAt: string;
}

/* ── Log ── */

export interface LogEntry {
  text: string;
  level: "info" | "warn" | "error";
  ts: number;
}

/* ── WebSocket Protocol ── */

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

/* ── Office state (hook return) ── */

export interface OfficeState {
  rooms: Room[];
  agents: Agent[];
  pending: PendingAction[];
  logs: LogEntry[];
  connected: boolean;
  send: (msg: ClientMessage) => void;
}
