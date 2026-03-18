/* ------------------------------------------------------------------ */
/*  Virtual Office Supervisor — WebSocket Server                     */
/* ------------------------------------------------------------------ */

import { WebSocketServer, type WebSocket } from "ws";
import type { OfficeState } from "./state.js";
import type { Orchestrator } from "./orchestrator.js";
import type { ClientMessage, ServerMessage } from "./types.js";
import { WS_PORT } from "./config.js";

/**
 * Thin WebSocket layer between the supervisor daemon and the 3-D
 * office front-end (or any other client).
 */
export class OfficeWSServer {
  private wss: WebSocketServer | null = null;

  constructor(
    private readonly state: OfficeState,
    private readonly orchestrator: Orchestrator,
    private readonly port = WS_PORT,
  ) {}

  /* ---------------------------------------------------------------- */
  /*  Lifecycle                                                       */
  /* ---------------------------------------------------------------- */

  start(): void {
    this.wss = new WebSocketServer({ port: this.port });

    this.wss.on("connection", (ws) => {
      this.log(`Client connected (total: ${this.wss!.clients.size})`);

      // Send full state snapshot on connect
      this.sendState(ws);

      ws.on("message", (raw) => {
        try {
          const msg: ClientMessage = JSON.parse(raw.toString());
          this.handleMessage(ws, msg);
        } catch (err) {
          this.sendLog(ws, `Invalid message: ${String(err)}`, "error");
        }
      });

      ws.on("close", () => {
        this.log(`Client disconnected (total: ${this.wss!.clients.size})`);
      });
    });

    this.log(`WebSocket server listening on ws://localhost:${this.port}`);
  }

  stop(): void {
    if (this.wss) {
      for (const client of this.wss.clients) {
        client.close();
      }
      this.wss.close();
      this.wss = null;
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Command routing                                                 */
  /* ---------------------------------------------------------------- */

  private handleMessage(ws: WebSocket, msg: ClientMessage): void {
    switch (msg.kind) {
      case "status":
        this.sendState(ws);
        break;

      case "create-room":
        this.handleCreateRoom(ws, msg.name, msg.domain);
        break;

      case "assign":
        this.handleAssign(ws, msg.agentId, msg.roomId);
        break;

      case "promote":
        this.handlePromote(ws, msg.agentId);
        break;

      case "talk":
        this.handleTalk(ws, msg.agentId, msg.message);
        break;

      default:
        this.sendLog(ws, `Unknown command: ${(msg as { kind: string }).kind}`, "warn");
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Handlers                                                        */
  /* ---------------------------------------------------------------- */

  private handleCreateRoom(ws: WebSocket, name: string, domain: string): void {
    const id = `room-${name.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`;
    this.state.addRoom({
      id,
      name,
      status: "empty",
      assignedAgents: [],
      domain,
      createdAt: new Date().toISOString(),
    });

    const room = this.state.getRoom(id)!;
    this.broadcast({ kind: "room-update", room });
    this.sendLog(ws, `Room "${name}" created for domain ${domain}`, "info");
  }

  private handleAssign(ws: WebSocket, agentId: string, roomId: string): void {
    const agent = this.state.getAgent(agentId);
    const room = this.state.getRoom(roomId);

    if (!agent) {
      this.sendLog(ws, `Agent ${agentId} not found`, "error");
      return;
    }
    if (!room) {
      this.sendLog(ws, `Room ${roomId} not found`, "error");
      return;
    }

    // Remove from previous room
    if (agent.currentRoom) {
      const prev = this.state.getRoom(agent.currentRoom);
      if (prev) {
        this.state.updateRoom(prev.id, {
          assignedAgents: prev.assignedAgents.filter((id) => id !== agentId),
          status: prev.assignedAgents.length <= 1 ? "empty" : "active",
        });
      }
    }

    // Assign to new room
    this.state.updateAgent(agentId, {
      currentRoom: roomId,
      lastActive: new Date().toISOString(),
    });
    this.state.updateRoom(roomId, {
      assignedAgents: [...room.assignedAgents, agentId],
      status: "active",
    });

    this.broadcast({ kind: "agent-update", agent: this.state.getAgent(agentId)! });
    this.broadcast({ kind: "room-update", room: this.state.getRoom(roomId)! });
    this.sendLog(ws, `Agent ${agent.name} assigned to room ${room.name}`, "info");
  }

  private handlePromote(ws: WebSocket, agentId: string): void {
    const promoted = this.orchestrator.promote(agentId);
    const agent = this.state.getAgent(agentId);
    if (!agent) {
      this.sendLog(ws, `Agent ${agentId} not found`, "error");
      return;
    }

    if (promoted) {
      this.broadcast({ kind: "agent-update", agent });
      this.sendLog(ws, `Agent ${agent.name} promoted to permanent!`, "info");
    } else {
      this.sendLog(
        ws,
        `Agent ${agent.name} not promoted (score: ${agent.promotionScore})`,
        "warn",
      );
    }
  }

  private handleTalk(ws: WebSocket, agentId: string, message: string): void {
    const agent = this.state.getAgent(agentId);
    if (!agent) {
      this.sendLog(ws, `Agent ${agentId} not found`, "error");
      return;
    }

    // Update activity timestamp
    this.state.updateAgent(agentId, {
      lastActive: new Date().toISOString(),
    });

    // For now, echo back — future: route to LLM
    this.broadcast({
      kind: "log",
      text: `[${agent.name}] received: "${message}"`,
      level: "info",
    });
  }

  /* ---------------------------------------------------------------- */
  /*  Broadcast helpers                                               */
  /* ---------------------------------------------------------------- */

  /** Send a message to a single client. */
  private send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  /** Send a full state snapshot to a single client. */
  private sendState(ws: WebSocket): void {
    this.send(ws, {
      kind: "state",
      agents: this.state.getAllAgents(),
      rooms: this.state.getAllRooms(),
      pending: this.state.getPendingActions(),
    });
  }

  /** Send a log message to a single client. */
  private sendLog(
    ws: WebSocket,
    text: string,
    level: "info" | "warn" | "error",
  ): void {
    this.send(ws, { kind: "log", text, level });
  }

  /** Broadcast a message to ALL connected clients. */
  broadcast(msg: ServerMessage): void {
    if (!this.wss) return;
    const data = JSON.stringify(msg);
    for (const client of this.wss.clients) {
      if (client.readyState === client.OPEN) {
        client.send(data);
      }
    }
  }

  /** Broadcast full state to all connected clients. */
  broadcastState(): void {
    this.broadcast({
      kind: "state",
      agents: this.state.getAllAgents(),
      rooms: this.state.getAllRooms(),
      pending: this.state.getPendingActions(),
    });
  }

  /* ---------------------------------------------------------------- */
  /*  Internal logging                                                */
  /* ---------------------------------------------------------------- */

  private log(text: string): void {
    const ts = new Date().toISOString().slice(11, 19);
    console.log(`[office-ws ${ts}] ${text}`);
  }
}
