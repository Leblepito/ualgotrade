/**
 * office/supervisor/file-lock.ts
 * Manages exclusive file locks so parallel agents don't collide.
 * All paths are normalized to forward-slash before storage.
 */

import type { FileLock, LockResult } from "./types.js";

/** Stale threshold: 30 minutes */
const STALE_MS = 30 * 60 * 1_000;

function normalizePath(p: string): string {
  return p.replace(/\\/g, "/");
}

export class FileLockManager {
  /** normalized filePath → FileLock */
  private locks = new Map<string, FileLock>();

  acquire(filePath: string, agentId: string, agentName: string): LockResult {
    const key = normalizePath(filePath);
    const existing = this.locks.get(key);

    if (existing && existing.agentId !== agentId) {
      return { acquired: false, heldBy: existing.agentName };
    }

    // Re-acquire (idempotent) or new lock
    this.locks.set(key, {
      filePath: key,
      agentId,
      agentName,
      acquiredAt: Date.now(),
    });

    return { acquired: true };
  }

  release(filePath: string, agentId: string): boolean {
    const key = normalizePath(filePath);
    const existing = this.locks.get(key);
    if (!existing || existing.agentId !== agentId) return false;
    this.locks.delete(key);
    return true;
  }

  releaseAll(agentId: string): number {
    let count = 0;
    for (const [key, lock] of this.locks) {
      if (lock.agentId === agentId) {
        this.locks.delete(key);
        count++;
      }
    }
    return count;
  }

  getLockedFiles(): FileLock[] {
    return [...this.locks.values()];
  }

  isLocked(filePath: string): boolean {
    return this.locks.has(normalizePath(filePath));
  }

  cleanStale(): number {
    const now = Date.now();
    let count = 0;
    for (const [key, lock] of this.locks) {
      if (now - lock.acquiredAt > STALE_MS) {
        this.locks.delete(key);
        count++;
      }
    }
    return count;
  }
}
