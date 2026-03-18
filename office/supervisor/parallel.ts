/**
 * office/supervisor/parallel.ts
 * Coordinates parallel task dispatch with file-lock safety.
 */

import { FileLockManager } from "./file-lock.js";
import type { AgentName, LockResult, ParallelTask, RunningTask } from "./types.js";

let nextTaskId = 1;

/** Stale-lock cleanup interval: 5 minutes */
const CLEAN_INTERVAL_MS = 5 * 60 * 1_000;

export class ParallelCoordinator {
  private fileLockManager: FileLockManager;
  private running = new Map<string, RunningTask>();
  private cleanTimer: ReturnType<typeof setInterval> | null = null;

  constructor(fileLockManager?: FileLockManager) {
    this.fileLockManager = fileLockManager ?? new FileLockManager();
    this.startAutoClean();
  }

  /* ---------- lifecycle ---------- */

  private startAutoClean(): void {
    this.cleanTimer = setInterval(() => {
      this.fileLockManager.cleanStale();
    }, CLEAN_INTERVAL_MS);
    // Don't hold the process open
    if (this.cleanTimer && typeof this.cleanTimer === "object" && "unref" in this.cleanTimer) {
      (this.cleanTimer as NodeJS.Timeout).unref();
    }
  }

  dispose(): void {
    if (this.cleanTimer) {
      clearInterval(this.cleanTimer);
      this.cleanTimer = null;
    }
  }

  /* ---------- public API ---------- */

  dispatchParallel(tasks: ParallelTask[]): RunningTask[] {
    const dispatched: RunningTask[] = [];

    for (const pt of tasks) {
      const id = `par-${nextTaskId++}`;
      const rt: RunningTask = {
        id,
        agentName: pt.agentName,
        task: pt.task,
        lockedFiles: [],
        startedAt: Date.now(),
      };
      this.running.set(id, rt);
      dispatched.push(rt);
    }

    return dispatched;
  }

  requestFileLock(
    agentId: string,
    files: string[],
  ): { granted: string[]; denied: Array<{ file: string; heldBy: string }> } {
    const granted: string[] = [];
    const denied: Array<{ file: string; heldBy: string }> = [];

    // Find the running task to record locked files
    const rt = this.findRunningByAgent(agentId);

    for (const f of files) {
      const result: LockResult = this.fileLockManager.acquire(f, agentId, agentId);
      if (result.acquired) {
        granted.push(f);
        if (rt) rt.lockedFiles.push(f);
      } else {
        denied.push({ file: f, heldBy: result.heldBy ?? "unknown" });
      }
    }

    return { granted, denied };
  }

  completeTask(agentId: string, changedFiles?: string[]): boolean {
    const rt = this.findRunningByAgent(agentId);
    if (!rt) return false;

    // Release all file locks held by this agent
    this.fileLockManager.releaseAll(agentId);
    this.running.delete(rt.id);
    return true;
  }

  getRunningCount(): number {
    return this.running.size;
  }

  getLockedFiles() {
    return this.fileLockManager.getLockedFiles();
  }

  /* ---------- internals ---------- */

  private findRunningByAgent(agentId: string): RunningTask | undefined {
    for (const rt of this.running.values()) {
      if (rt.id === agentId || rt.agentName === agentId) {
        return rt;
      }
    }
    return undefined;
  }
}
