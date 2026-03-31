// XP system, levels, streaks, daily login rewards.
// localStorage as cache, server as source of truth via /api/progress.

// ── Types ────────────────────────────────────────────────────────────────────

export interface XPEvent {
  type: "lesson" | "quiz" | "daily_login" | "streak_bonus";
  amount: number;
  timestamp: string; // ISO date
  description: string;
}

export interface PlayerStats {
  totalXP: number;
  level: PlayerLevel;
  currentStreak: number;
  longestStreak: number;
  lastLoginDate: string; // YYYY-MM-DD
  xpHistory: XPEvent[]; // last 100 events
}

export type PlayerLevel = "Student" | "Analyst" | "Trader" | "Expert";

// ── Constants ────────────────────────────────────────────────────────────────

const STORAGE_KEY = "u2algo_school_gamification";
const XP_HISTORY_LIMIT = 100;

export const LEVEL_THRESHOLDS: {
  level: PlayerLevel;
  minXP: number;
  icon: string;
  color: string;
}[] = [
  { level: "Student", minXP: 0,    icon: "📚", color: "slate" },
  { level: "Analyst", minXP: 500,  icon: "📊", color: "cyan" },
  { level: "Trader",  minXP: 2000, icon: "📈", color: "emerald" },
  { level: "Expert",  minXP: 5000, icon: "🏆", color: "amber" },
];

export const XP_REWARDS = {
  LESSON_COMPLETE: 25,
  QUIZ_PASS:       50,  // score >= 70%
  QUIZ_PERFECT:    100, // score = 100%
  DAILY_LOGIN:     10,
};

export const STREAK_MULTIPLIERS: Record<number, number> = {
  3: 1.5,
  5: 2.0,
  7: 3.0,
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function isClient(): boolean {
  return typeof window !== "undefined";
}

function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

function loadStats(): PlayerStats {
  if (!isClient()) return defaultStats();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultStats();
    return JSON.parse(raw) as PlayerStats;
  } catch {
    return defaultStats();
  }
}

function saveStats(stats: PlayerStats): void {
  if (!isClient()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // localStorage full — fail silently
  }
}

function defaultStats(): PlayerStats {
  return {
    totalXP: 0,
    level: "Student",
    currentStreak: 0,
    longestStreak: 0,
    lastLoginDate: "",
    xpHistory: [],
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Get current player stats (or sensible defaults on first visit). */
export function getPlayerStats(): PlayerStats {
  return loadStats();
}

/** Calculate which level corresponds to a given XP total. */
export function calculateLevel(xp: number): PlayerLevel {
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_THRESHOLDS[i].minXP) {
      return LEVEL_THRESHOLDS[i].level;
    }
  }
  return "Student";
}

/**
 * Returns current level, next level (or null at max), XP remaining to next
 * level, and progress as a 0-100 percentage within the current tier.
 */
export function xpToNextLevel(xp: number): {
  current: PlayerLevel;
  next: PlayerLevel | null;
  remaining: number;
  progress: number;
} {
  const currentIdx = [...LEVEL_THRESHOLDS]
    .reverse()
    .findIndex((t) => xp >= t.minXP);
  // findIndex on reversed array → convert back to original index
  const idx = LEVEL_THRESHOLDS.length - 1 - currentIdx;
  const current = LEVEL_THRESHOLDS[idx].level;
  const isMax = idx === LEVEL_THRESHOLDS.length - 1;

  if (isMax) {
    return { current, next: null, remaining: 0, progress: 100 };
  }

  const currentMin = LEVEL_THRESHOLDS[idx].minXP;
  const nextMin = LEVEL_THRESHOLDS[idx + 1].minXP;
  const next = LEVEL_THRESHOLDS[idx + 1].level;
  const remaining = nextMin - xp;
  const progress = Math.min(
    100,
    Math.round(((xp - currentMin) / (nextMin - currentMin)) * 100),
  );

  return { current, next, remaining, progress };
}

/**
 * Record today's login. Returns XP earned (0 if already logged in today).
 * Updates streak and applies streak multiplier.
 */
export function recordDailyLogin(): number {
  const stats = loadStats();
  const today = toDateString(new Date());

  if (stats.lastLoginDate === today) return 0;

  // Determine whether streak continues or resets
  const yesterday = toDateString(new Date(Date.now() - 86_400_000));
  const streakContinues = stats.lastLoginDate === yesterday;
  const newStreak = streakContinues ? stats.currentStreak + 1 : 1;

  const multiplier = getStreakMultiplier(newStreak);
  const baseXP = XP_REWARDS.DAILY_LOGIN;
  const earnedXP = Math.round(baseXP * multiplier);

  const loginEvent: XPEvent = {
    type: "daily_login",
    amount: baseXP,
    timestamp: new Date().toISOString(),
    description: "Daily login reward",
  };
  const events: XPEvent[] = [loginEvent];

  if (multiplier > 1) {
    events.push({
      type: "streak_bonus",
      amount: earnedXP - baseXP,
      timestamp: new Date().toISOString(),
      description: `${newStreak}-day streak bonus (x${multiplier})`,
    });
  }

  const newTotalXP = stats.totalXP + earnedXP;
  const history = [...stats.xpHistory, ...events].slice(-XP_HISTORY_LIMIT);

  const updated: PlayerStats = {
    ...stats,
    totalXP: newTotalXP,
    level: calculateLevel(newTotalXP),
    currentStreak: newStreak,
    longestStreak: Math.max(stats.longestStreak, newStreak),
    lastLoginDate: today,
    xpHistory: history,
  };

  saveStats(updated);
  return earnedXP;
}

/**
 * Add XP for a lesson or quiz event.
 * Streak multiplier is applied to quiz and lesson events.
 * Returns the updated PlayerStats.
 */
export function addXP(
  type: XPEvent["type"],
  amount: number,
  description: string,
  moduleId?: string,
): PlayerStats {
  const stats = loadStats();

  const applyMultiplier = type === "lesson" || type === "quiz";
  const multiplier = applyMultiplier
    ? getStreakMultiplier(stats.currentStreak)
    : 1;
  const earned = Math.round(amount * multiplier);

  const event: XPEvent = {
    type,
    amount: earned,
    timestamp: new Date().toISOString(),
    description,
  };

  const newTotalXP = stats.totalXP + earned;
  const history = [...stats.xpHistory, event].slice(-XP_HISTORY_LIMIT);

  const updated: PlayerStats = {
    ...stats,
    totalXP: newTotalXP,
    level: calculateLevel(newTotalXP),
    xpHistory: history,
  };

  saveStats(updated);

  // Write-through to server (fire-and-forget)
  syncToServer({
    action: "add_xp",
    type,
    amount: earned,
    description,
    moduleId: moduleId ?? null,
    idempotencyKey: `${type}-${moduleId ?? "global"}-${event.timestamp}`,
  });

  return updated;
}

/** Return the highest applicable streak multiplier for a given streak length. */
export function getStreakMultiplier(streak: number): number {
  const thresholds = Object.keys(STREAK_MULTIPLIERS)
    .map(Number)
    .sort((a, b) => b - a); // descending

  for (const t of thresholds) {
    if (streak >= t) return STREAK_MULTIPLIERS[t];
  }
  return 1.0;
}

/**
 * Return daily XP totals for the last N days (oldest → newest).
 * Days with no activity are included with xp: 0.
 */
export function getXPByDay(days: number): { date: string; xp: number }[] {
  const stats = loadStats();
  const totals: Record<string, number> = {};

  for (const event of stats.xpHistory) {
    const day = event.timestamp.slice(0, 10);
    totals[day] = (totals[day] ?? 0) + event.amount;
  }

  const result: { date: string; xp: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = toDateString(new Date(Date.now() - i * 86_400_000));
    result.push({ date, xp: totals[date] ?? 0 });
  }

  return result;
}

/**
 * Weekly goal progress: 2 lessons per week (Mon–Sun).
 * Returns count of lessons completed this week and percentage toward goal.
 */
export function getWeeklyGoalProgress(): {
  lessonsTarget: number;
  lessonsCompleted: number;
  percentage: number;
} {
  const LESSONS_TARGET = 2;
  const stats = loadStats();

  // Find the start of the current ISO week (Monday)
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday
  const diffToMonday = (day === 0 ? -6 : 1 - day);
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const weekStart = toDateString(monday);

  const lessonsCompleted = stats.xpHistory.filter((e) => {
    return e.type === "lesson" && e.timestamp.slice(0, 10) >= weekStart;
  }).length;

  const percentage = Math.min(
    100,
    Math.round((lessonsCompleted / LESSONS_TARGET) * 100),
  );

  return { lessonsTarget: LESSONS_TARGET, lessonsCompleted, percentage };
}

// ── Server sync (write-through) ─────────────────────────────────────────────

/**
 * Fire-and-forget sync to /api/progress.
 * localStorage is the immediate cache; server is source of truth.
 * Failures are silently ignored — next page load will re-sync.
 */
function syncToServer(payload: Record<string, unknown>): void {
  if (!isClient()) return;
  fetch("/api/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  }).catch(() => { /* silent — localStorage is the fallback */ });
}

/**
 * Load initial stats from server and merge with localStorage.
 * Call once on app mount to seed localStorage from DB.
 */
export async function syncFromServer(): Promise<PlayerStats | null> {
  if (!isClient()) return null;
  try {
    const res = await fetch("/api/progress", {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.stats) {
      const serverStats: PlayerStats = {
        totalXP: data.stats.totalXp ?? 0,
        level: data.stats.level ?? "Student",
        currentStreak: data.stats.currentStreak ?? 0,
        longestStreak: data.stats.longestStreak ?? 0,
        lastLoginDate: data.stats.lastLoginDate ?? "",
        xpHistory: [], // server doesn't return full history
      };
      const local = loadStats();
      // Use server as authority if it has higher XP (prevents localStorage inflation)
      if (serverStats.totalXP >= local.totalXP) {
        saveStats({ ...serverStats, xpHistory: local.xpHistory });
        return { ...serverStats, xpHistory: local.xpHistory };
      }
    }
    return loadStats();
  } catch {
    return loadStats();
  }
}
