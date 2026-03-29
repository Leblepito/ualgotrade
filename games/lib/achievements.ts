/**
 * Achievement / Badge System
 * 20 achievements across 5 categories.
 * Checks unlock conditions against progression state.
 * u2Coin = sanal para (virtual currency) — NOT real money.
 */

import {
  getProgression,
  getUniqueGamesPlayed,
  getUniqueGamesCompleted,
  type GameId,
  GAME_IDS,
} from "@/lib/progression";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AchievementCategory =
  | "beginner"
  | "master"
  | "streak"
  | "collection"
  | "social";

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: AchievementCategory;
  target: number;
  check: () => number; // returns progress count (>= target = unlocked)
}

export interface AchievementState {
  id: string;
  unlockedAt: string | null;
  progress: number; // 0 to target
}

// ---------------------------------------------------------------------------
// Achievement Definitions (20 total)
// ---------------------------------------------------------------------------

export const ACHIEVEMENTS: AchievementDef[] = [
  // -- Beginner (5) --
  {
    id: "first_game",
    name: "First Steps",
    description: "Play your first game",
    icon: "🎮",
    category: "beginner",
    target: 1,
    check: () => getProgression().totalGamesPlayed,
  },
  {
    id: "first_100xp",
    name: "XP Hunter",
    description: "Earn 100 XP total",
    icon: "⭐",
    category: "beginner",
    target: 100,
    check: () => getProgression().totalXP,
  },
  {
    id: "first_win",
    name: "Winner Winner",
    description: "Complete any game",
    icon: "🏆",
    category: "beginner",
    target: 1,
    check: () => {
      const prog = getProgression();
      return GAME_IDS.reduce((sum, id) => sum + prog.gamesStats[id].completed, 0);
    },
  },
  {
    id: "level_5",
    name: "Getting Started",
    description: "Reach Level 5",
    icon: "📈",
    category: "beginner",
    target: 5,
    check: () => getProgression().level,
  },
  {
    id: "play_3_games",
    name: "Explorer",
    description: "Play 3 different games",
    icon: "🧭",
    category: "beginner",
    target: 3,
    check: getUniqueGamesPlayed,
  },

  // -- Master (5) --
  {
    id: "perfect_block",
    name: "Pattern Master",
    description: "Score 500+ in Block Master",
    icon: "🎯",
    category: "master",
    target: 500,
    check: () => getProgression().gamesStats.block_master.highScore,
  },
  {
    id: "perfect_bollinger",
    name: "Band Expert",
    description: "Score 500+ in Bollinger Storm",
    icon: "📊",
    category: "master",
    target: 500,
    check: () => getProgression().gamesStats.bollinger_storm.highScore,
  },
  {
    id: "pacman_1000",
    name: "Coin Collector",
    description: "Score 1000+ in Market Pacman",
    icon: "👾",
    category: "master",
    target: 1000,
    check: () => getProgression().gamesStats.market_pacman.highScore,
  },
  {
    id: "level_25",
    name: "Trader Rank",
    description: "Reach Level 25",
    icon: "💹",
    category: "master",
    target: 25,
    check: () => getProgression().level,
  },
  {
    id: "level_50",
    name: "Analyst Rank",
    description: "Reach Level 50",
    icon: "🔬",
    category: "master",
    target: 50,
    check: () => getProgression().level,
  },

  // -- Streak (4) --
  {
    id: "streak_3",
    name: "On Fire",
    description: "3-day login streak",
    icon: "🔥",
    category: "streak",
    target: 3,
    check: () => getProgression().dailyStreak,
  },
  {
    id: "streak_7",
    name: "Dedicated",
    description: "7-day login streak",
    icon: "💪",
    category: "streak",
    target: 7,
    check: () => getProgression().dailyStreak,
  },
  {
    id: "streak_30",
    name: "Unstoppable",
    description: "30-day login streak",
    icon: "👑",
    category: "streak",
    target: 30,
    check: () => getProgression().dailyStreak,
  },
  {
    id: "games_10",
    name: "Regular Player",
    description: "Play 10 games total",
    icon: "🎲",
    category: "streak",
    target: 10,
    check: () => getProgression().totalGamesPlayed,
  },

  // -- Collection (3) --
  {
    id: "play_all",
    name: "Completionist",
    description: "Play all 6 games",
    icon: "🗺️",
    category: "collection",
    target: 6,
    check: getUniqueGamesPlayed,
  },
  {
    id: "win_all",
    name: "Champion",
    description: "Win in all 6 games",
    icon: "🏅",
    category: "collection",
    target: 6,
    check: getUniqueGamesCompleted,
  },
  {
    id: "total_50_games",
    name: "Veteran",
    description: "Play 50 games total",
    icon: "🎖️",
    category: "collection",
    target: 50,
    check: () => getProgression().totalGamesPlayed,
  },

  // -- Social (3) --
  {
    id: "level_75",
    name: "Strategist Rank",
    description: "Reach Level 75",
    icon: "🧠",
    category: "social",
    target: 75,
    check: () => getProgression().level,
  },
  {
    id: "level_100",
    name: "Grand Master",
    description: "Reach Level 100",
    icon: "💎",
    category: "social",
    target: 100,
    check: () => getProgression().level,
  },
  {
    id: "xp_10k",
    name: "XP Legend",
    description: "Earn 10,000 XP total",
    icon: "🌟",
    category: "social",
    target: 10000,
    check: () => getProgression().totalXP,
  },
];

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const ACH_KEY = "u2algo_games_achievements";

function loadAchStates(): Record<string, AchievementState> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(ACH_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveAchStates(states: Record<string, AchievementState>): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACH_KEY, JSON.stringify(states));
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface AchievementWithState extends AchievementDef {
  unlocked: boolean;
  unlockedAt: string | null;
  currentProgress: number;
}

/** Check all achievements and return their current state */
export function checkAchievements(): AchievementWithState[] {
  const states = loadAchStates();
  const results: AchievementWithState[] = [];

  for (const def of ACHIEVEMENTS) {
    const progress = def.check();
    const existing = states[def.id];
    const wasUnlocked = !!existing?.unlockedAt;
    const isUnlocked = progress >= def.target;

    // Newly unlocked
    if (isUnlocked && !wasUnlocked) {
      states[def.id] = {
        id: def.id,
        unlockedAt: new Date().toISOString(),
        progress,
      };
    } else if (!wasUnlocked) {
      states[def.id] = {
        id: def.id,
        unlockedAt: null,
        progress,
      };
    }

    results.push({
      ...def,
      unlocked: isUnlocked || wasUnlocked,
      unlockedAt: states[def.id]?.unlockedAt ?? null,
      currentProgress: Math.min(progress, def.target),
    });
  }

  saveAchStates(states);
  return results;
}

/** Get newly unlocked achievements since last check — persists unlock state */
export function getNewUnlocks(): AchievementWithState[] {
  const states = loadAchStates();
  const newOnes: AchievementWithState[] = [];
  let dirty = false;

  for (const def of ACHIEVEMENTS) {
    const progress = def.check();
    const existing = states[def.id];
    const wasUnlocked = !!existing?.unlockedAt;
    const isUnlocked = progress >= def.target;

    if (isUnlocked && !wasUnlocked) {
      const now = new Date().toISOString();
      states[def.id] = { id: def.id, unlockedAt: now, progress };
      dirty = true;
      newOnes.push({
        ...def,
        unlocked: true,
        unlockedAt: now,
        currentProgress: def.target,
      });
    }
  }

  if (dirty) saveAchStates(states);
  return newOnes;
}

/** Get count of unlocked achievements */
export function getUnlockedCount(): number {
  return checkAchievements().filter((a) => a.unlocked).length;
}

/** Get total achievement count */
export function getTotalAchievementCount(): number {
  return ACHIEVEMENTS.length;
}

/** Get achievements by category */
export function getAchievementsByCategory(
  category: AchievementCategory,
): AchievementWithState[] {
  return checkAchievements().filter((a) => a.category === category);
}
