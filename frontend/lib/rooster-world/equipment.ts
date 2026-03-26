// ============================================================
// ROOSTER WORLD — EQUIPMENT SYSTEM + LEVEL PROGRESSION
// Equipment slots, stat bonuses, XP curve, skill point allocation
// ============================================================

import type { ItemDef } from "./items";

export type EquipSlot = "spur" | "armor" | "accessory1" | "accessory2" | "accessory3";

// ============================================================
// EQUIPMENT SLOT REGISTRY
// ============================================================

export const EQUIPMENT_SLOTS: {
  slot: EquipSlot;
  label: string;
  icon: string;
  accepts: string[];
}[] = [
  {
    slot: "spur",
    label: "Spur",
    icon: "Sword",
    accepts: ["spur"],
  },
  {
    slot: "armor",
    label: "Armor",
    icon: "Shield",
    accepts: ["armor"],
  },
  {
    slot: "accessory1",
    label: "Head",
    icon: "Crown",
    accepts: ["accessory"],
  },
  {
    slot: "accessory2",
    label: "Neck",
    icon: "Gem",
    accepts: ["accessory"],
  },
  {
    slot: "accessory3",
    label: "Tail",
    icon: "Feather",
    accepts: ["accessory"],
  },
];

// ============================================================
// XP CURVE — 100 levels, exponential growth
// Level 1: 0 XP required (starting level)
// Level 2: 100 XP
// Level 3: 250 XP
// Growth factor: each level costs ~1.35x more than previous
// Level 100 total XP: ~2.1M
// ============================================================

function buildXpTable(): number[] {
  const table: number[] = [0]; // level 1 requires 0 XP
  let cumulative = 0;
  for (let lvl = 2; lvl <= 100; lvl++) {
    // XP required to reach this level from the previous
    const required = Math.round(100 * Math.pow(lvl - 1, 1.65));
    cumulative += required;
    table.push(cumulative);
  }
  return table;
}

/**
 * XP_PER_LEVEL[i] = total XP required to be AT level (i+1).
 * Index 0 → level 1 = 0 XP
 * Index 1 → level 2 = 100 XP
 * Index 99 → level 100 = ~2.1M XP
 */
export const XP_PER_LEVEL: number[] = buildXpTable();

// ============================================================
// LEVEL CALCULATION
// ============================================================

export interface LevelInfo {
  level: number;
  currentXP: number;
  nextLevelXP: number;
  progress: number; // 0-1 fraction toward next level
}

/**
 * Given total accumulated XP, return the current level info.
 */
export function calculateLevel(xp: number): LevelInfo {
  let level = 1;

  for (let i = 1; i < XP_PER_LEVEL.length; i++) {
    if (xp >= XP_PER_LEVEL[i]) {
      level = i + 1;
    } else {
      break;
    }
  }

  // Cap at level 100
  if (level >= 100) {
    return {
      level: 100,
      currentXP: xp,
      nextLevelXP: XP_PER_LEVEL[99],
      progress: 1,
    };
  }

  const currentLevelXP = XP_PER_LEVEL[level - 1]; // XP at start of this level
  const nextLevelXP = XP_PER_LEVEL[level];          // XP needed for next level
  const xpIntoLevel = xp - currentLevelXP;
  const xpSpan = nextLevelXP - currentLevelXP;
  const progress = xpSpan > 0 ? Math.min(xpIntoLevel / xpSpan, 1) : 1;

  return {
    level,
    currentXP: xpIntoLevel,
    nextLevelXP: xpSpan,
    progress,
  };
}

// ============================================================
// SKILL POINTS
// 1 skill point per 5 levels = 20 total at level 100
// First point at level 5, last at level 100
// ============================================================

/**
 * Returns total skill points earned at a given level.
 * Level 5 → 1, level 10 → 2, ..., level 100 → 20.
 */
export function skillPointsForLevel(level: number): number {
  return Math.floor(level / 5);
}

/**
 * Returns skill points available (total earned minus spent).
 */
export function availableSkillPoints(level: number, spentPoints: number): number {
  return Math.max(0, skillPointsForLevel(level) - spentPoints);
}

// ============================================================
// EQUIPMENT BONUS CALCULATION
// ============================================================

/**
 * Sum all stat bonuses from a list of equipped ItemDef items.
 * Returns a flat Record<stat, total_bonus>.
 */
export function calculateEquipBonus(equippedItems: ItemDef[]): Record<string, number> {
  const bonus: Record<string, number> = {};

  for (const item of equippedItems) {
    for (const [stat, value] of Object.entries(item.statBonus)) {
      bonus[stat] = (bonus[stat] ?? 0) + value;
    }
  }

  return bonus;
}

/**
 * Check if an item can be placed in a given slot.
 */
export function canEquipInSlot(itemCategory: string, slot: EquipSlot): boolean {
  const slotDef = EQUIPMENT_SLOTS.find((s) => s.slot === slot);
  return slotDef?.accepts.includes(itemCategory) ?? false;
}

/**
 * Get slot definition by slot id.
 */
export function getSlotDef(slot: EquipSlot) {
  return EQUIPMENT_SLOTS.find((s) => s.slot === slot);
}

// ============================================================
// DISPLAY HELPERS
// ============================================================

/**
 * Format XP as a short string for display.
 * e.g. 1500000 → "1.5M", 250000 → "250K"
 */
export function formatXP(xp: number): string {
  if (xp >= 1_000_000) return `${(xp / 1_000_000).toFixed(1)}M`;
  if (xp >= 1_000) return `${(xp / 1_000).toFixed(1)}K`;
  return `${xp}`;
}

/**
 * Return a color string for a given level tier.
 * 1-19: common gray, 20-39: uncommon green, 40-59: rare cyan,
 * 60-79: epic purple, 80-99: legendary gold, 100: max red
 */
export function levelColor(level: number): string {
  if (level >= 100) return "#ff3366";
  if (level >= 80) return "#FFD700";
  if (level >= 60) return "#a855f7";
  if (level >= 40) return "#00f0ff";
  if (level >= 20) return "#00ff88";
  return "#94a3b8";
}
