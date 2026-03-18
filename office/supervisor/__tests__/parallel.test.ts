/**
 * office/supervisor/__tests__/parallel.test.ts
 * Tests for FileLockManager, SubagentManager, and ParallelCoordinator.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { FileLockManager } from "../file-lock.js";
import { SubagentManager } from "../subagent-manager.js";
import { ParallelCoordinator } from "../parallel.js";

/* ================================================================== */
/*  FileLockManager                                                    */
/* ================================================================== */

describe("FileLockManager", () => {
  let mgr: FileLockManager;

  beforeEach(() => {
    mgr = new FileLockManager();
  });

  it("acquires and releases a lock", () => {
    const res = mgr.acquire("src/foo.ts", "agent-1", "trading-core");
    expect(res.acquired).toBe(true);
    expect(mgr.isLocked("src/foo.ts")).toBe(true);

    const released = mgr.release("src/foo.ts", "agent-1");
    expect(released).toBe(true);
    expect(mgr.isLocked("src/foo.ts")).toBe(false);
  });

  it("denies lock if held by another agent", () => {
    mgr.acquire("src/bar.ts", "agent-1", "trading-core");
    const res = mgr.acquire("src/bar.ts", "agent-2", "frontend-ui");
    expect(res.acquired).toBe(false);
    expect(res.heldBy).toBe("trading-core");
  });

  it("allows idempotent re-acquire by same agent", () => {
    mgr.acquire("src/baz.ts", "agent-1", "trading-core");
    const res = mgr.acquire("src/baz.ts", "agent-1", "trading-core");
    expect(res.acquired).toBe(true);
  });

  it("normalizes backslash paths", () => {
    mgr.acquire("src\\win\\file.ts", "agent-1", "trading-core");
    expect(mgr.isLocked("src/win/file.ts")).toBe(true);
  });

  it("releaseAll frees all locks for an agent", () => {
    mgr.acquire("a.ts", "agent-1", "a");
    mgr.acquire("b.ts", "agent-1", "a");
    mgr.acquire("c.ts", "agent-2", "b");

    const freed = mgr.releaseAll("agent-1");
    expect(freed).toBe(2);
    expect(mgr.isLocked("a.ts")).toBe(false);
    expect(mgr.isLocked("b.ts")).toBe(false);
    expect(mgr.isLocked("c.ts")).toBe(true);
  });

  it("cleanStale removes old locks", () => {
    mgr.acquire("old.ts", "agent-1", "a");
    // Manually age the lock
    const locks = mgr.getLockedFiles();
    locks[0].acquiredAt = Date.now() - 31 * 60 * 1_000; // 31 min ago

    const cleaned = mgr.cleanStale();
    expect(cleaned).toBe(1);
    expect(mgr.isLocked("old.ts")).toBe(false);
  });

  it("getLockedFiles returns all current locks", () => {
    mgr.acquire("x.ts", "a1", "n1");
    mgr.acquire("y.ts", "a2", "n2");
    expect(mgr.getLockedFiles()).toHaveLength(2);
  });

  it("release fails if agent doesn't own the lock", () => {
    mgr.acquire("z.ts", "agent-1", "a");
    expect(mgr.release("z.ts", "agent-2")).toBe(false);
  });
});

/* ================================================================== */
/*  SubagentManager                                                    */
/* ================================================================== */

describe("SubagentManager", () => {
  let mgr: SubagentManager;

  beforeEach(() => {
    mgr = new SubagentManager();
  });

  it("allows creation up to max 3 sub-agents", () => {
    expect(mgr.canCreateSubagent("team-1")).toBe(true);

    mgr.createSubagent("team-1", "sub-a", "task-a");
    mgr.createSubagent("team-1", "sub-b", "task-b");
    mgr.createSubagent("team-1", "sub-c", "task-c");

    expect(mgr.canCreateSubagent("team-1")).toBe(false);
  });

  it("throws when exceeding max sub-agents", () => {
    mgr.createSubagent("team-1", "a", "t");
    mgr.createSubagent("team-1", "b", "t");
    mgr.createSubagent("team-1", "c", "t");

    expect(() => mgr.createSubagent("team-1", "d", "t")).toThrow(
      /already has 3 active sub-agents/,
    );
  });

  it("creates sub-agent with inherited domain", () => {
    mgr.registerBlueprint("team-1", {
      name: "trading-core",
      role: "Trading",
      expertise: [],
      skillsBefore: [],
      skillsAfter: [],
      rules: [],
      auditCriteria: [],
      domainPaths: ["ai-engine/**"],
    });

    const sub = mgr.createSubagent("team-1", "helper", "fix bug");
    expect(sub.domain).toEqual(["ai-engine/**"]);
    expect(sub.parentId).toBe("team-1");
  });

  it("creates sub-agent with explicit domain", () => {
    const sub = mgr.createSubagent("team-2", "helper", "fix bug", [
      "frontend/**",
    ]);
    expect(sub.domain).toEqual(["frontend/**"]);
  });

  it("completes and destroys a sub-agent", () => {
    const sub = mgr.createSubagent("team-1", "temp", "task");
    expect(mgr.getSubagentsOf("team-1")).toHaveLength(1);

    const ok = mgr.completeSubagent(sub.id);
    expect(ok).toBe(true);
    expect(mgr.getSubagentsOf("team-1")).toHaveLength(0);
    expect(mgr.canCreateSubagent("team-1")).toBe(true);
  });

  it("completeSubagent returns false for unknown id", () => {
    expect(mgr.completeSubagent("nonexistent")).toBe(false);
  });

  it("getSubagentsOf returns empty for unknown parent", () => {
    expect(mgr.getSubagentsOf("nobody")).toEqual([]);
  });

  it("generates prompt with blueprint rules", () => {
    mgr.registerBlueprint("team-1", {
      name: "frontend-ui",
      role: "Frontend",
      expertise: [],
      skillsBefore: [],
      skillsAfter: [],
      rules: ["Use TypeScript strict mode"],
      auditCriteria: [],
      domainPaths: [],
    });

    const prompt = mgr.getSubagentPrompt("team-1", "Build login form");
    expect(prompt).toContain("frontend-ui");
    expect(prompt).toContain("Build login form");
    expect(prompt).toContain("Use TypeScript strict mode");
    expect(prompt).toContain("do not expand scope");
  });

  it("generates prompt without blueprint", () => {
    const prompt = mgr.getSubagentPrompt("unknown", "Do something");
    expect(prompt).toContain("temporary sub-agent");
    expect(prompt).toContain("Do something");
  });
});

/* ================================================================== */
/*  ParallelCoordinator                                                */
/* ================================================================== */

describe("ParallelCoordinator", () => {
  let coord: ParallelCoordinator;
  let lockMgr: FileLockManager;

  beforeEach(() => {
    lockMgr = new FileLockManager();
    coord = new ParallelCoordinator(lockMgr);
  });

  afterEach(() => {
    coord.dispose();
  });

  it("dispatches parallel tasks", () => {
    const tasks = coord.dispatchParallel([
      { agentName: "trading-core", task: "Fix order flow" },
      { agentName: "frontend-ui", task: "Update dashboard" },
    ]);

    expect(tasks).toHaveLength(2);
    expect(coord.getRunningCount()).toBe(2);
  });

  it("file lock integration: grant and deny", () => {
    const [t1, t2] = coord.dispatchParallel([
      { agentName: "trading-core", task: "a" },
      { agentName: "frontend-ui", task: "b" },
    ]);

    const r1 = coord.requestFileLock(t1.id, ["shared.ts", "api.ts"]);
    expect(r1.granted).toEqual(["shared.ts", "api.ts"]);
    expect(r1.denied).toHaveLength(0);

    const r2 = coord.requestFileLock(t2.id, ["shared.ts", "ui.ts"]);
    expect(r2.granted).toEqual(["ui.ts"]);
    expect(r2.denied).toHaveLength(1);
    expect(r2.denied[0].file).toBe("shared.ts");
  });

  it("completeTask releases locks and removes task", () => {
    const [t1] = coord.dispatchParallel([
      { agentName: "trading-core", task: "a" },
    ]);

    coord.requestFileLock(t1.id, ["file1.ts", "file2.ts"]);
    expect(coord.getLockedFiles()).toHaveLength(2);

    coord.completeTask(t1.id);
    expect(coord.getRunningCount()).toBe(0);
    expect(coord.getLockedFiles()).toHaveLength(0);
  });

  it("completeTask returns false for unknown agent", () => {
    expect(coord.completeTask("ghost")).toBe(false);
  });

  it("getLockedFiles delegates to FileLockManager", () => {
    lockMgr.acquire("x.ts", "ext", "external");
    expect(coord.getLockedFiles()).toHaveLength(1);
    expect(coord.getLockedFiles()[0].filePath).toBe("x.ts");
  });
});
