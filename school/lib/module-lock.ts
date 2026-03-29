// Module prerequisite chain and unlock logic.
// Reads from certification.ts progress data.

import {
  getAllProgress,
  MODULE_REGISTRY,
  type ModuleProgress,
} from "./certification";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ModuleStatus = "unlocked" | "locked" | "completed" | "coming-soon";

export interface ModuleLockInfo {
  moduleId: string;
  status: ModuleStatus;
  prerequisiteId: string | null;
  prerequisiteName: string | null;
  quizPassed: boolean;        // quiz score >= 70%
  allLessonsComplete: boolean;
}

// ── Configuration ─────────────────────────────────────────────────────────────

/**
 * Canonical module order — each entry requires the previous module's quiz to
 * be passed (score >= 70%) before it becomes accessible.
 */
export const MODULE_ORDER: string[] = [
  "bot-how-it-works",
  "risk-management",
  "macd-mastery",
  "multi-timeframe",
  "trading-psychology",
  "portfolio-theory",
  "advanced-strategies",
];

/** Planned modules not yet implemented — always shown as coming-soon. */
export const COMING_SOON_MODULES: string[] = [
  "support-resistance",
  "fibonacci-retracements",
  "elliott-wave-essentials",
  "market-structure-smc",
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function progressMap(list: ModuleProgress[]): Map<string, ModuleProgress> {
  return new Map(list.map((p) => [p.moduleId, p]));
}

function isQuizPassed(progress: ModuleProgress | undefined): boolean {
  return !!progress && progress.quizScore >= 70;
}

function isAllLessonsComplete(
  moduleId: string,
  progress: ModuleProgress | undefined,
): boolean {
  if (!progress) return false;
  const meta = MODULE_REGISTRY[moduleId];
  const total = meta?.totalLessons ?? 0;
  return total > 0 && progress.lessonsCompleted >= total;
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Get the lock status and prerequisite info for a specific module. */
export function getModuleLockInfo(moduleId: string): ModuleLockInfo {
  // Coming-soon modules are never accessible
  if (COMING_SOON_MODULES.includes(moduleId)) {
    return {
      moduleId,
      status: "coming-soon",
      prerequisiteId: null,
      prerequisiteName: null,
      quizPassed: false,
      allLessonsComplete: false,
    };
  }

  const allProgress = getAllProgress();
  const pMap = progressMap(allProgress);
  const progress = pMap.get(moduleId);

  const quizPassed = isQuizPassed(progress);
  const allLessonsComplete = isAllLessonsComplete(moduleId, progress);

  const orderIdx = MODULE_ORDER.indexOf(moduleId);

  // Module not in the known order — treat as unlocked (future-proofing)
  if (orderIdx === -1) {
    const status: ModuleStatus =
      quizPassed && allLessonsComplete ? "completed" : "unlocked";
    return {
      moduleId,
      status,
      prerequisiteId: null,
      prerequisiteName: null,
      quizPassed,
      allLessonsComplete,
    };
  }

  // First module has no prerequisite — always unlocked
  if (orderIdx === 0) {
    const status: ModuleStatus =
      quizPassed && allLessonsComplete ? "completed" : "unlocked";
    return {
      moduleId,
      status,
      prerequisiteId: null,
      prerequisiteName: null,
      quizPassed,
      allLessonsComplete,
    };
  }

  // All other modules: require the previous module's quiz to be passed
  const prereqId = MODULE_ORDER[orderIdx - 1];
  const prereqMeta = MODULE_REGISTRY[prereqId];
  const prereqProgress = pMap.get(prereqId);
  const prereqPassed = isQuizPassed(prereqProgress);

  let status: ModuleStatus;
  if (!prereqPassed) {
    status = "locked";
  } else if (quizPassed && allLessonsComplete) {
    status = "completed";
  } else {
    status = "unlocked";
  }

  return {
    moduleId,
    status,
    prerequisiteId: prereqId,
    prerequisiteName: prereqMeta?.name ?? prereqId,
    quizPassed,
    allLessonsComplete,
  };
}

/** Get lock info for every module (ordered modules first, then coming-soon). */
export function getAllModuleLockInfo(): ModuleLockInfo[] {
  const ordered = MODULE_ORDER.map(getModuleLockInfo);
  const comingSoon = COMING_SOON_MODULES.map(getModuleLockInfo);
  return [...ordered, ...comingSoon];
}

/**
 * Returns true if the module can be opened (status is "unlocked" or
 * "completed").
 */
export function canAccessModule(moduleId: string): boolean {
  const info = getModuleLockInfo(moduleId);
  return info.status === "unlocked" || info.status === "completed";
}
