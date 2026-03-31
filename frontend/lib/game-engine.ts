/* ------------------------------------------------------------------ */
/*  U2Algo Game Engine — XP System + Daily Limits + localStorage       */
/* ------------------------------------------------------------------ */

export type GameId =
  | "candle_quiz"
  | "entry_sniper"
  | "order_block_hunt"
  | "wave_counter"
  | "risk_roulette"
  | "market_pacman"
  | "bollinger_storm"
  | "block_master"
  | "shinobi_temple"
  | "rooster_world"
  | "phaser_candle_quiz"
  | "phaser_market_pacman"
  | "phaser_bollinger_storm";

export type PlanCode = "free" | "pro" | "premium";

/* ------------------------------------------------------------------ */
/*  XP Table                                                            */
/* ------------------------------------------------------------------ */

export const XP_TABLE: Record<string, number> = {
  candle_quiz_correct: 10,
  candle_quiz_streak_5: 25,
  entry_sniper_perfect: 20,
  entry_sniper_good: 10,
  order_block_hunt_correct: 30,
  wave_counter_correct: 15,
  risk_roulette_correct: 25,
  // Arcade games
  pacman_dot: 1,
  pacman_order_block: 5,
  pacman_whale_eaten: 20,
  pacman_level_clear: 50,
  bollinger_correct_guess: 30,
  bollinger_wrong_guess: 0,
  block_master_correct: 50,
  block_master_wrong: 0,
  // Shinobi Temple (isometric 3D co-op)
  shinobi_level_clear: 100,
  shinobi_fibonacci_token: 5,
  shinobi_golden_gem: 25,
  shinobi_chakra_orb: 10,
  shinobi_all_tokens_bonus: 50,
  // Rooster World (3D MMORPG)
  rooster_world_explore_zone: 10,
  rooster_world_daily_login: 25,
  rooster_world_quest_complete: 50,
  rooster_world_rare_discovery: 30,
  rooster_world_feed: 5,
  rooster_world_bathe: 5,
  rooster_world_breed_success: 100,
  // Phaser game engine ports
  phaser_candle_quiz_correct: 10,
  phaser_candle_quiz_streak_5: 25,
  phaser_market_pacman_dot: 1,
  phaser_market_pacman_level_clear: 50,
  phaser_bollinger_correct: 30,
  phaser_bollinger_wrong: 0,
};

/* ------------------------------------------------------------------ */
/*  Level definitions                                                   */
/* ------------------------------------------------------------------ */

export const LEVELS = [
  { level: 1, title: "Guest", min: 0, max: 500 },
  { level: 2, title: "Apprentice", min: 500, max: 1500 },
  { level: 3, title: "Trader", min: 1500, max: 3500 },
  { level: 4, title: "Expert", min: 3500, max: 7000 },
  { level: 5, title: "Master", min: 7000, max: Infinity },
];

export function getLevelInfo(xp: number) {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].min) return LEVELS[i];
  }
  return LEVELS[0];
}

export function getLevelProgress(xp: number): number {
  const lvl = getLevelInfo(xp);
  if (lvl.max === Infinity) return 100;
  return Math.round(((xp - lvl.min) / (lvl.max - lvl.min)) * 100);
}

/* ------------------------------------------------------------------ */
/*  Access control                                                      */
/* ------------------------------------------------------------------ */

export const GAME_ACCESS: Record<GameId, PlanCode[]> = {
  candle_quiz: ["free", "pro", "premium"],
  entry_sniper: ["free", "pro", "premium"],   // free = 5 rounds/day
  order_block_hunt: ["pro", "premium"],
  wave_counter: ["pro", "premium"],
  risk_roulette: ["premium"],
  // Arcade games — free for everyone
  market_pacman: ["free", "pro", "premium"],
  bollinger_storm: ["free", "pro", "premium"],
  block_master: ["free", "pro", "premium"],
  shinobi_temple: ["free", "pro", "premium"],
  rooster_world: ["free", "pro", "premium"],  // free = explore only, pro = full, premium = breeding
  // Phaser ports — same access as originals
  phaser_candle_quiz: ["free", "pro", "premium"],
  phaser_market_pacman: ["free", "pro", "premium"],
  phaser_bollinger_storm: ["free", "pro", "premium"],
};

/** Check if a game ID is a Phaser-based game */
export function isPhaserGame(gameId: string): boolean {
  return gameId.startsWith("phaser_");
}

export const DAILY_LIMITS: Partial<Record<GameId, Record<PlanCode, number>>> = {
  entry_sniper: { free: 5, pro: Infinity, premium: Infinity },
};

export function canPlayGame(gameId: GameId, plan: PlanCode): boolean {
  const access = GAME_ACCESS[gameId];
  if (!access) return true; // unknown games default to accessible
  return access.includes(plan);
}

export function getRemainingRounds(gameId: GameId, plan: PlanCode): number {
  const limits = DAILY_LIMITS[gameId];
  if (!limits) return Infinity;
  const limit = limits[plan] ?? 0;
  if (limit === Infinity) return Infinity;

  if (typeof window === "undefined") return limit;

  const key = `u2algo_daily_${gameId}_${getTodayKey()}`;
  const used = parseInt(localStorage.getItem(key) || "0", 10);
  return Math.max(0, limit - used);
}

export function recordRound(gameId: GameId): void {
  if (typeof window === "undefined") return;
  const key = `u2algo_daily_${gameId}_${getTodayKey()}`;
  const used = parseInt(localStorage.getItem(key) || "0", 10);
  localStorage.setItem(key, String(used + 1));
}

function getTodayKey(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/* ------------------------------------------------------------------ */
/*  XP storage                                                          */
/* ------------------------------------------------------------------ */

const XP_KEY = "u2algo_xp";
const STREAK_KEY = "u2algo_streak";
const MAX_XP_PER_ACTION = 500;

export function getXP(): number {
  if (typeof window === "undefined") return 0;
  return parseInt(localStorage.getItem(XP_KEY) || "0", 10);
}

/**
 * Add XP locally and attempt server sync.
 * Amount is clamped to MAX_XP_PER_ACTION to prevent manipulation.
 */
export function addXP(amount: number): number {
  if (typeof window === "undefined") return 0;
  // Clamp to prevent client-side inflation
  const safeAmount = Math.max(0, Math.min(amount, MAX_XP_PER_ACTION));
  const current = getXP();
  const next = current + safeAmount;
  localStorage.setItem(XP_KEY, String(next));

  // Fire-and-forget server sync via education endpoint
  if (typeof fetch !== "undefined") {
    fetch("/api/education/xp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: safeAmount, source: "game_engine" }),
      credentials: "include",
    }).catch(() => { /* offline — localStorage is the fallback */ });
  }

  return next;
}

export function getStreak(gameId: GameId): number {
  if (typeof window === "undefined") return 0;
  return parseInt(localStorage.getItem(`${STREAK_KEY}_${gameId}`) || "0", 10);
}

export function incrementStreak(gameId: GameId): number {
  if (typeof window === "undefined") return 0;
  const current = getStreak(gameId);
  const next = current + 1;
  localStorage.setItem(`${STREAK_KEY}_${gameId}`, String(next));
  return next;
}

export function resetStreak(gameId: GameId): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${STREAK_KEY}_${gameId}`, "0");
}
