import type { RoosterStats, RoosterStyle, PatternType, SizeType, EvolutionStage } from "./types";

const SIZE_CONFIG: Record<SizeType, { hpMult: number; spdMult: number }> = {
  small:  { hpMult: 0.9,  spdMult: 1.1 },
  medium: { hpMult: 1.0,  spdMult: 1.0 },
  large:  { hpMult: 1.15, spdMult: 0.9 },
};

const PATTERN_BONUS: Record<PatternType, { atk: number; def: number; spd: number; sta: number }> = {
  solid:   { atk: 2, def: 2, spd: 2, sta: 0 }, // "Blue Chip"
  striped: { atk: 0, def: 3, spd: 3, sta: 0 }, // "Diversified"
  spotted: { atk: 0, def: 0, spd: 0, sta: 8 }, // "HODL"
  flame:   { atk: 4, def: 0, spd: 2, sta: 0 }, // "FOMO Bull"
  ice:     { atk: 0, def: 4, spd: 0, sta: 5 }, // "Diamond Hands"
  shadow:  { atk: 2, def: 0, spd: 5, sta: 0 }, // "Dark Pool"
};

/**
 * Generate stats for a rooster based on its level and visual style.
 * @param level The rooster's current level (1+).
 * @param style The rooster's style — size and pattern drive the bonuses.
 * @returns A fully populated RoosterStats object.
 */
export function generateStats(level: number, style: RoosterStyle): RoosterStats {
  const size    = SIZE_CONFIG[style.size];
  const bonus   = PATTERN_BONUS[style.pattern];
  const base    = 10 + level * 3;

  const hp      = Math.round((80 + level * 15) * size.hpMult);
  const attack  = base + bonus.atk;
  const defense = Math.round(base * 0.7) + bonus.def;
  const speed   = Math.round(base * 0.8 * size.spdMult) + bonus.spd;
  const stamina = 100 + level * 2 + bonus.sta;

  return { hp, maxHp: hp, attack, defense, speed, stamina, maxStamina: stamina };
}

/**
 * Calculate a single composite power rating for display and matchmaking.
 * @param stats The rooster's stats.
 * @returns Integer power rating.
 */
export function calcPowerRating(stats: RoosterStats): number {
  return Math.round(
    (stats.maxHp * 0.3 +
      stats.attack * 2.5 +
      stats.defense * 2.0 +
      stats.speed * 1.5 +
      stats.maxStamina * 0.5) /
      7
  );
}

/** XP thresholds per level (index 0 = level 1 threshold) */
const XP_TABLE = [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5200] as const;

/**
 * Get the cumulative XP required to reach a specific level.
 * @param level Target level (1-based).
 * @returns Total XP needed.
 */
export function xpForLevel(level: number): number {
  if (level <= 0) return 0;
  if (level <= XP_TABLE.length) return XP_TABLE[level - 1] ?? 0;
  return 5200 + (level - 10) * 1500;
}

/**
 * Calculate a rooster's level info from its total accumulated XP.
 * @param totalXp Total XP earned.
 * @returns `{ level, current, needed, progress }` where `progress` is 0–1.
 */
export function calcLevel(totalXp: number): {
  level: number;
  current: number;
  needed: number;
  progress: number;
} {
  const MAX_LEVEL = 999;
  let level = 1;
  let remaining = Math.max(0, totalXp);

  while (level < MAX_LEVEL) {
    const needed =
      level < XP_TABLE.length - 1
        ? (XP_TABLE[level] ?? 0) - (XP_TABLE[level - 1] ?? 0)
        : 1500;
    if (remaining < needed) {
      return {
        level,
        current: remaining,
        needed,
        progress: needed > 0 ? remaining / needed : 0,
      };
    }
    remaining -= needed;
    level++;
  }

  return { level: MAX_LEVEL, current: remaining, needed: 0, progress: 1 };
}

/**
 * Derive the visual/mechanical evolution stage from a rooster's level.
 * @param level The rooster's level.
 * @returns "base" | "evolved" | "legendary"
 */
export function getEvolutionStage(level: number): EvolutionStage {
  if (level >= 10) return "legendary";
  if (level >= 5)  return "evolved";
  return "base";
}

/** Stamina regenerated per turn at end-of-turn cleanup. */
export const STAMINA_REGEN_PER_TURN = 3;
