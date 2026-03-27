/**
 * @file games/lib/rooster/ai.ts
 * AI opponent generation and move selection for Rooster Arena.
 *
 * Circular-dependency note:
 *   This file does NOT import battle.ts.
 *   It only imports from types.ts, moves.ts, and stats.ts.
 */

import type {
  Rooster,
  BattleState,
  BattleFighter,
  MoveType,
  RoosterStyle,
  PatternType,
  SizeType,
  DifficultyType,
} from "./types";
import { generateStats, calcPowerRating, xpForLevel } from "./stats";
import { canUseMove, getUsableMoves } from "./moves";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** 23 trading-themed opponent names. */
const OPPONENT_NAMES: string[] = [
  "Rekt Rooster",
  "Diamond Beak",
  "FUD Feather",
  "Moon Cock",
  "Whale Watcher",
  "Rug Puller",
  "Pump King",
  "Bear Slayer",
  "Bull Runner",
  "Bag Holder",
  "Paper Wings",
  "Iron Claw",
  "Flash Crash",
  "Green Candle",
  "Red Candle",
  "Liquidator",
  "Short Squeeze",
  "Fib Fury",
  "Bollinger Beast",
  "MACD Master",
  "RSI Ranger",
  "VWAP Vulture",
  "Doji Destroyer",
];

/** Elemental counter-pattern table: key pattern counters the value pattern. */
const COUNTER_PATTERN: Record<PatternType, PatternType> = {
  flame: "ice",
  ice: "shadow",
  shadow: "flame",
  solid: "flame",
  striped: "shadow",
  spotted: "ice",
};

const ALL_PATTERNS: PatternType[] = [
  "solid",
  "striped",
  "spotted",
  "flame",
  "ice",
  "shadow",
];
const ALL_SIZES: SizeType[] = ["small", "medium", "large"];

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Returns a random hex colour string in the form "#rrggbb". */
function randomHex(): string {
  const value = Math.floor(Math.random() * 0xffffff);
  return `#${value.toString(16).padStart(6, "0")}`;
}

/** Picks a random element from a non-empty array. */
function pick<T>(arr: readonly T[] | T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ---------------------------------------------------------------------------
// Opponent generation
// ---------------------------------------------------------------------------

/**
 * Generates an AI opponent rooster scaled to the player's level and difficulty.
 *
 * Level scaling:
 *   easy   → max(1, playerLevel − 1)
 *   normal → playerLevel
 *   hard   → playerLevel + 1
 *
 * Style selection:
 *   easy / normal → random pattern, random size
 *   hard          → counter-pattern to playerPattern, size medium or large
 *
 * @param playerLevel   The player rooster's level.
 * @param difficulty    Battle difficulty.
 * @param playerPattern Optional player pattern used for hard-mode counter selection.
 */
export function generateOpponent(
  playerLevel: number,
  difficulty: DifficultyType,
  playerPattern?: PatternType
): Rooster {
  const level =
    difficulty === "easy"
      ? Math.max(1, playerLevel - 1)
      : difficulty === "hard"
      ? playerLevel + 1
      : playerLevel;

  let pattern: PatternType;
  let size: SizeType;

  if (difficulty === "hard" && playerPattern !== undefined) {
    pattern = COUNTER_PATTERN[playerPattern];
    size = pick<SizeType>(["medium", "large"]);
  } else {
    pattern = pick(ALL_PATTERNS);
    size = pick(ALL_SIZES);
  }

  const style: RoosterStyle = {
    bodyColor: randomHex(),
    combColor: randomHex(),
    tailColor: randomHex(),
    eyeColor: randomHex(),
    pattern,
    size,
  };

  const stats = generateStats(level, style);
  const powerRating = calcPowerRating(stats);
  const xpToNext = xpForLevel(level + 1);

  return {
    id: crypto.randomUUID(),
    name: pick(OPPONENT_NAMES),
    level,
    xp: 0,
    xpToNext,
    wins: Math.floor(Math.random() * level * 5),
    losses: Math.floor(Math.random() * level * 2),
    stats,
    style,
    powerRating,
    createdAt: Date.now(),
  };
}

// ---------------------------------------------------------------------------
// AI move selection
// ---------------------------------------------------------------------------

/**
 * Selects the best move for the AI opponent based on battle state and difficulty.
 *
 * EASY:
 *   60% chance → random usable move
 *   40% chance → fall through to normal decision tree
 *
 * NORMAL decision tree:
 *   1. Own HP < 20% and fury available                         → fury
 *   2. Player has "taunted" buff and heavy_kick available      → heavy_kick
 *   3. Own stamina < 15                                        → peck
 *   4. Player HP < 40% and own combo > 0 and wing_strike avail → wing_strike
 *   5. Player not taunted, own stamina > 30, taunt available   → 30% taunt / 70% wing_strike
 *   6. Player combo >= 2 and dodge available                   → dodge
 *   7. Default weighted: peck 25%, wing_strike 45%, heavy_kick 20%, dodge 10%
 *
 * HARD extras (applied before normal tree):
 *   - Player stamina < 20                    → heavy_kick (punish exhaustion)
 *   - Own HP < 30% and own combo > 1         → fury (desperate leverage)
 *
 * Final safety: if selected move fails canUseMove, falls back to first usable.
 *
 * @param state      Current battle state.
 * @param difficulty The battle's difficulty setting.
 */
export function chooseAIMove(
  state: BattleState,
  difficulty: DifficultyType
): MoveType {
  const opponent: BattleFighter = state.opponent;
  const player: BattleFighter = state.player;

  const usable = getUsableMoves(opponent);

  // If no moves are usable the engine will handle auto-rest — return peck as sentinel
  if (usable.length === 0) return "peck";

  /** True if the move is in the usable list and passes canUseMove. */
  const has = (move: MoveType): boolean =>
    usable.includes(move) && canUseMove(opponent, move).usable;

  /** Weighted random selection from available moves. */
  const weightedPick = (
    weights: Partial<Record<MoveType, number>>
  ): MoveType | null => {
    const entries = (Object.entries(weights) as [MoveType, number][]).filter(
      ([m, w]) => has(m) && w > 0
    );
    if (entries.length === 0) return null;
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    let rand = Math.random() * total;
    for (const [m, w] of entries) {
      rand -= w;
      if (rand <= 0) return m;
    }
    return entries[entries.length - 1][0];
  };

  // EASY: 60% random
  if (difficulty === "easy" && Math.random() < 0.6) {
    return pick(usable);
  }

  // HARD extras (evaluated before the normal tree)
  if (difficulty === "hard") {
    if (player.currentStamina < 20 && has("heavy_kick")) {
      return "heavy_kick";
    }
    if (
      opponent.currentHp / opponent.rooster.stats.maxHp < 0.3 &&
      opponent.comboCount > 1 &&
      has("fury")
    ) {
      return "fury";
    }
  }

  // Normal decision tree

  // 1. Own HP critical — fury gamble
  if (
    opponent.currentHp / opponent.rooster.stats.maxHp < 0.2 &&
    has("fury")
  ) {
    return "fury";
  }

  // 2. Player is taunted — exploit with heavy kick
  const playerIsTaunted = player.buffs.some((b) => b.type === "taunted");
  if (playerIsTaunted && has("heavy_kick")) {
    return "heavy_kick";
  }

  // 3. Low stamina — conserve
  if (opponent.currentStamina < 15) {
    return has("peck") ? "peck" : usable[0];
  }

  // 4. Player is low HP and combo is building — press wing strike
  if (
    player.currentHp / player.rooster.stats.maxHp < 0.4 &&
    opponent.comboCount > 0 &&
    has("wing_strike")
  ) {
    return "wing_strike";
  }

  // 5. Taunt opportunity
  if (!playerIsTaunted && opponent.currentStamina > 30 && has("taunt")) {
    return Math.random() < 0.3
      ? "taunt"
      : has("wing_strike")
      ? "wing_strike"
      : "taunt";
  }

  // 6. Dodge when player is on a combo streak
  if (player.comboCount >= 2 && has("dodge")) {
    return "dodge";
  }

  // 7. Default weighted
  const chosen = weightedPick({
    peck: 25,
    wing_strike: 45,
    heavy_kick: 20,
    dodge: 10,
  });

  return chosen ?? usable[0];
}
