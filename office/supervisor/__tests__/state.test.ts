import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { OfficeState } from "../state.js";
import type { Agent, Room, PendingAction } from "../types.js";

const TEST_STATE_FILE = path.resolve(
  import.meta.dirname ?? ".",
  ".test-office-state.json",
);

function makeAgent(overrides: Partial<Agent> = {}): Agent {
  return {
    id: "agent-1",
    name: "test-agent",
    type: "permanent",
    status: "idle",
    domain: "frontend",
    currentRoom: null,
    skills: ["react"],
    promotionScore: 0,
    lastActive: new Date().toISOString(),
    ...overrides,
  };
}

function makeRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: "room-1",
    name: "test-room",
    status: "empty",
    assignedAgents: [],
    domain: "frontend",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("OfficeState", () => {
  let state: OfficeState;

  beforeEach(() => {
    state = new OfficeState(TEST_STATE_FILE);
  });

  afterEach(() => {
    try {
      fs.unlinkSync(TEST_STATE_FILE);
    } catch {
      /* ignore */
    }
  });

  // --- Room CRUD ---

  it("should add and retrieve a room", () => {
    const room = makeRoom();
    state.addRoom(room);
    expect(state.getRoom("room-1")).toEqual(room);
  });

  it("should update a room", () => {
    state.addRoom(makeRoom());
    state.updateRoom("room-1", { status: "active" });
    expect(state.getRoom("room-1")!.status).toBe("active");
  });

  it("should remove a room", () => {
    state.addRoom(makeRoom());
    state.removeRoom("room-1");
    expect(state.getRoom("room-1")).toBeUndefined();
  });

  it("should list all rooms", () => {
    state.addRoom(makeRoom({ id: "r1", name: "Room 1" }));
    state.addRoom(makeRoom({ id: "r2", name: "Room 2" }));
    expect(state.getAllRooms()).toHaveLength(2);
  });

  // --- Agent CRUD ---

  it("should add and retrieve an agent", () => {
    const agent = makeAgent();
    state.addAgent(agent);
    expect(state.getAgent("agent-1")).toEqual(agent);
  });

  it("should update an agent", () => {
    state.addAgent(makeAgent());
    state.updateAgent("agent-1", { status: "working" });
    expect(state.getAgent("agent-1")!.status).toBe("working");
  });

  it("should remove an agent", () => {
    state.addAgent(makeAgent());
    state.removeAgent("agent-1");
    expect(state.getAgent("agent-1")).toBeUndefined();
  });

  it("should list all agents", () => {
    state.addAgent(makeAgent({ id: "a1", name: "Agent 1" }));
    state.addAgent(makeAgent({ id: "a2", name: "Agent 2" }));
    expect(state.getAllAgents()).toHaveLength(2);
  });

  // --- Pending actions ---

  it("should add and list pending actions", () => {
    const action: PendingAction = {
      id: "pa-1",
      type: "create-room",
      payload: { name: "New Room" },
      createdAt: new Date().toISOString(),
    };
    state.addPendingAction(action);
    expect(state.getPendingActions()).toHaveLength(1);
    state.removePendingAction("pa-1");
    expect(state.getPendingActions()).toHaveLength(0);
  });

  // --- Snapshot / persistence ---

  it("should save and restore state from disk", () => {
    state.addAgent(makeAgent());
    state.addRoom(makeRoom());
    state.save();

    const restored = new OfficeState(TEST_STATE_FILE);
    restored.load();
    expect(restored.getAgent("agent-1")).toBeDefined();
    expect(restored.getRoom("room-1")).toBeDefined();
  });
});
