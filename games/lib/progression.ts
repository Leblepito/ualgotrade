/**
 * Cross-Game Progression System
 * Tracks total XP, level, per-game stats, and titles across all 6 games.
 * localStorage primary, server sync when authenticated.
 * u2Coin = sanal para (virtual currency) — NOT real money.
 */

import { getLevelInfo, getXPState } from "@/lib/xp";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GameStats {
  played: number;
  completed: number;
  highScore: number;
  lastPlayed: string | null; // ISO date
  totalScore: number;
}

export interface PlayerProgression {
  totalXP: number;
  level: number;
  title: string;
  gamesStats: Record<GameId, GameStats>;
  dailyStreak: number;
  lastLoginDate: string | null;
  longestStreak: number;
  totalGamesPlayed: number;
  joinedDate: string;
}

export type GameId =
  | "block_master"
  | "bollinger_storm"
  | "market_pacman"
  | "trading_arena"
  | "rooster_arena"
  | "bot_bet"
  | "swing_tycoon"
  | "fibonacci_tower";

export const GAME_IDS: GameId[] = [
  "block_master",
  "bollinger_storm",
  "market_pacman",
  "trading_arena",
  "rooster_arena",
  "bot_bet",
  "swing_tycoon",
  "fibonacci_tower",
];

export const GAME_LABELS: Record<GameId, string> = {
  block_master: "Block Master",
  bollinger_storm: "Bollinger Storm",
  market_pacman: "Market Pacman",
  trading_arena: "Trading Arena",
  rooster_arena: "Rooster Arena",
  bot_bet: "Bot Bet",
  swing_tycoon: "Swing Tycoon",
  fibonacci_tower: "Fibonacci Tower",
};

// ---------------------------------------------------------------------------
// Level Titles
// ---------------------------------------------------------------------------

export type LevelTitle = "Novice" | "Trader" | "Analyst" | "Strategist" | "Master";

export function getLevelTitle(level: number): LevelTitle {
  if (level <= 10) return "Novice";
  if (level <= 25) return "Trader";
  if (level <= 50) return "Analyst";
  if (level <= 75) return "Strategist";
  return "Master";
}

export const TITLE_COLORS: Record<LevelTitle, string> = {
  Novice: "text-slate-400",
  Trader: "text-cyan-400",
  Analyst: "text-yellow-400",
  Strategist: "text-purple-400",
  Master: "text-orange-400",
};

export const TITLE_GRADIENTS: Record<LevelTitle, string> = {
  Novice: "from-slate-400 to-slate-500",
  Trader: "from-cyan-400 to-blue-500",
  Analyst: "from-yellow-400 to-orange-500",
  Strategist: "from-purple-400 to-pink-500",
  Master: "from-orange-400 to-red-500",
};

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const PROGRESSION_KEY = "u2algo_games_progression";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultGameStats(): GameStats {
  return { played: 0, completed: 0, highScore: 0, lastPlayed: null, totalScore: 0 };
}

function defaultProgression(): PlayerProgression {
  const gamesStats: Record<string, GameStats> = {};
  for (const id of GAME_IDS) gamesStats[id] = defaultGameStats();
  return {
    totalXP: 0,
    level: 1,
    title: "Novice",
    gamesStats: gamesStats as Record<GameId, GameStats>,
    dailyStreak: 0,
    lastLoginDate: null,
    longestStreak: 0,
    totalGamesPlayed: 0,
    joinedDate: today(),
  };
}

function loadProgression(): PlayerProgression {
  if (typeof window === "undefined") return defaultProgression();
  try {
    const raw = localStorage.getItem(PROGRESSION_KEY);
    if (!raw) return defaultProgression();
    const data = JSON.parse(raw) as PlayerProgression;
    // Ensure all game IDs exist (forward compat)
    for (const id of GAME_IDS) {
      if (!data.gamesStats[id]) data.gamesStats[id] = defaultGameStats();
    }
    return data;
  } catch {
    return defaultProgression();
  }
}

function saveProgression(prog: PlayerProgression): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PROGRESSION_KEY, JSON.stringify(prog));
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Get full player progression state, synced with XP system (returns a copy) */
export function getProgression(): PlayerProgression {
  const prog = loadProgression();
  // Sync XP from the authoritative xp.ts — return copy to avoid mutation leaks
  const xpState = getXPState();
  const level = Math.min(getLevelInfo(xpState.total).level, 100);
  return {
    ...prog,
    totalXP: xpState.total,
    level,
    title: getLevelTitle(level),
  };
}

/** Record a game play (call at game start) */
export function recordGamePlay(gameId: GameId): void {
  const prog = loadProgression();
  prog.gamesStats[gameId].played++;
  prog.gamesStats[gameId].lastPlayed = today();
  prog.totalGamesPlayed++;
  saveProgression(prog);
}

/** Record a game completion with score */
export function recordGameComplete(gameId: GameId, score: number): void {
  const prog = loadProgression();
  const stats = prog.gamesStats[gameId];
  stats.completed++;
  stats.totalScore += score;
  if (score > stats.highScore) stats.highScore = score;
  stats.lastPlayed = today();
  saveProgression(prog);
}

/** Update daily streak (call on app load) */
export function updateDailyStreak(): { streak: number; isNewDay: boolean } {
  const prog = loadProgression();
  const t = today();

  if (prog.lastLoginDate === t) {
    return { streak: prog.dailyStreak, isNewDay: false };
  }

  // Check if yesterday
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  if (prog.lastLoginDate === yesterdayStr) {
    prog.dailyStreak++;
  } else {
    prog.dailyStreak = 1;
  }

  if (prog.dailyStreak > prog.longestStreak) {
    prog.longestStreak = prog.dailyStreak;
  }

  prog.lastLoginDate = t;
  saveProgression(prog);
  return { streak: prog.dailyStreak, isNewDay: true };
}

/** Get count of unique games played */
export function getUniqueGamesPlayed(): number {
  const prog = loadProgression();
  return GAME_IDS.filter((id) => prog.gamesStats[id].played > 0).length;
}

/** Get count of unique games where player has won/completed */
export function getUniqueGamesCompleted(): number {
  const prog = loadProgression();
  return GAME_IDS.filter((id) => prog.gamesStats[id].completed > 0).length;
}

/** Get total score across all games */
export function getTotalScore(): number {
  const prog = loadProgression();
  return GAME_IDS.reduce((sum, id) => sum + prog.gamesStats[id].totalScore, 0);
}
