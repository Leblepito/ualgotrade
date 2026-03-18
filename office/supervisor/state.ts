/* ------------------------------------------------------------------ */
/*  Virtual Office Supervisor — State Store                          */
/* ------------------------------------------------------------------ */

import fs from "node:fs";
import type { Agent, Room, PendingAction } from "./types.js";

interface Snapshot {
  agents: Agent[];
  rooms: Room[];
  pending: PendingAction[];
}

/**
 * In-memory state store with optional JSON file persistence.
 * All mutations are synchronous; call `save()` to persist to disk.
 */
export class OfficeState {
  private agents = new Map<string, Agent>();
  private rooms = new Map<string, Room>();
  private pending = new Map<string, PendingAction>();

  constructor(private readonly filePath: string) {}

  /* ---------------------------------------------------------------- */
  /*  Agent CRUD                                                      */
  /* ---------------------------------------------------------------- */

  addAgent(agent: Agent): void {
    this.agents.set(agent.id, agent);
  }

  getAgent(id: string): Agent | undefined {
    return this.agents.get(id);
  }

  updateAgent(id: string, patch: Partial<Agent>): void {
    const existing = this.agents.get(id);
    if (existing) {
      this.agents.set(id, { ...existing, ...patch });
    }
  }

  removeAgent(id: string): void {
    this.agents.delete(id);
  }

  getAllAgents(): Agent[] {
    return [...this.agents.values()];
  }

  /* ---------------------------------------------------------------- */
  /*  Room CRUD                                                       */
  /* ---------------------------------------------------------------- */

  addRoom(room: Room): void {
    this.rooms.set(room.id, room);
  }

  getRoom(id: string): Room | undefined {
    return this.rooms.get(id);
  }

  updateRoom(id: string, patch: Partial<Room>): void {
    const existing = this.rooms.get(id);
    if (existing) {
      this.rooms.set(id, { ...existing, ...patch });
    }
  }

  removeRoom(id: string): void {
    this.rooms.delete(id);
  }

  getAllRooms(): Room[] {
    return [...this.rooms.values()];
  }

  /* ---------------------------------------------------------------- */
  /*  Pending Actions                                                 */
  /* ---------------------------------------------------------------- */

  addPendingAction(action: PendingAction): void {
    this.pending.set(action.id, action);
  }

  removePendingAction(id: string): void {
    this.pending.delete(id);
  }

  getPendingActions(): PendingAction[] {
    return [...this.pending.values()];
  }

  /* ---------------------------------------------------------------- */
  /*  Snapshot / Persistence                                          */
  /* ---------------------------------------------------------------- */

  /** Return a plain-object snapshot suitable for JSON serialisation. */
  snapshot(): Snapshot {
    return {
      agents: this.getAllAgents(),
      rooms: this.getAllRooms(),
      pending: this.getPendingActions(),
    };
  }

  /** Persist current state to disk (synchronous). */
  save(): void {
    fs.writeFileSync(this.filePath, JSON.stringify(this.snapshot(), null, 2));
  }

  /** Load state from disk, replacing in-memory maps. */
  load(): void {
    if (!fs.existsSync(this.filePath)) return;
    const raw = fs.readFileSync(this.filePath, "utf-8");
    const data: Snapshot = JSON.parse(raw);

    this.agents.clear();
    for (const a of data.agents) this.agents.set(a.id, a);

    this.rooms.clear();
    for (const r of data.rooms) this.rooms.set(r.id, r);

    this.pending.clear();
    for (const p of data.pending) this.pending.set(p.id, p);
  }
}
