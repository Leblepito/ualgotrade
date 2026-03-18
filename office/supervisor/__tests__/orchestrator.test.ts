import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Orchestrator } from "../orchestrator.js";
import { OfficeState } from "../state.js";

const TEST_STATE_FILE = path.resolve(
  import.meta.dirname ?? ".",
  ".test-orch-state.json",
);

describe("Orchestrator", () => {
  let state: OfficeState;
  let orch: Orchestrator;

  beforeEach(() => {
    state = new OfficeState(TEST_STATE_FILE);
    orch = new Orchestrator(state);
  });

  afterEach(() => {
    try {
      fs.unlinkSync(TEST_STATE_FILE);
    } catch {
      /* ignore */
    }
  });

  it("should boot all permanent agents", () => {
    orch.boot();
    const agents = state.getAllAgents();
    const permanent = agents.filter((a) => a.type === "permanent");
    expect(permanent).toHaveLength(4);
    permanent.forEach((a) => {
      expect(a.status).toBe("idle");
    });
  });

  it("should boot contract agents as sleeping", () => {
    orch.boot();
    const agents = state.getAllAgents();
    const contracts = agents.filter((a) => a.type === "contract");
    expect(contracts).toHaveLength(1);
    contracts.forEach((a) => {
      expect(a.status).toBe("sleeping");
    });
  });

  it("should wake a sleeping agent", () => {
    orch.boot();
    const sleeping = state
      .getAllAgents()
      .find((a) => a.status === "sleeping");
    expect(sleeping).toBeDefined();
    orch.wakeAgent(sleeping!.id);
    expect(state.getAgent(sleeping!.id)!.status).toBe("idle");
  });

  it("should promote a contract agent when score meets threshold", () => {
    orch.boot();
    const contract = state
      .getAllAgents()
      .find((a) => a.type === "contract");
    expect(contract).toBeDefined();

    // Manually set promotion score to threshold - 1
    state.updateAgent(contract!.id, { promotionScore: 2 });
    const promoted = orch.promote(contract!.id);
    expect(promoted).toBe(true);
    expect(state.getAgent(contract!.id)!.type).toBe("permanent");
  });

  it("should NOT promote when score is below threshold", () => {
    orch.boot();
    const contract = state
      .getAllAgents()
      .find((a) => a.type === "contract");
    expect(contract).toBeDefined();

    state.updateAgent(contract!.id, { promotionScore: 0 });
    const promoted = orch.promote(contract!.id);
    expect(promoted).toBe(false);
    expect(state.getAgent(contract!.id)!.type).toBe("contract");
  });

  it("should find agents by domain", () => {
    orch.boot();
    const frontendAgents = orch.findByDomain("frontend");
    expect(frontendAgents.length).toBeGreaterThanOrEqual(1);
    frontendAgents.forEach((a) => {
      expect(a.domain).toBe("frontend");
    });
  });

  it("should create a temporary agent", () => {
    orch.boot();
    const temp = orch.createTemporary("temp-helper", "frontend", [
      "css",
      "animation",
    ]);
    expect(temp.type).toBe("temporary");
    expect(temp.status).toBe("idle");
    expect(temp.domain).toBe("frontend");
    expect(state.getAgent(temp.id)).toBeDefined();
  });
});
