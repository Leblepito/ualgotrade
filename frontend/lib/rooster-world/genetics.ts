// ============================================================
// ROOSTER WORLD — GENETICS ENGINE
// Breeding, rare traits, hatch timing, success calculation
// ============================================================

import type { RoosterFullStats, RoosterAppearance } from "./types";

export interface GeneticProfile {
  stats: RoosterFullStats;
  appearance: {
    bodyColor: string;
    combColor: string;
    tailColor: string;
    combStyle: "pea" | "rose" | "walnut" | "single" | "none";
    tailStyle: "fan" | "long" | "short" | "flowing" | "plume";
  };
  traits: string[];
  generation: number;
}

export interface ParentProfile {
  stats: RoosterFullStats;
  appearance: RoosterAppearance;
  generation: number;
  breed: string;
  happiness: number;
}

export interface RareTrait {
  name: string;
  description: string;
  chance: number;
  condition: (child: GeneticProfile) => boolean;
  statBonus: Partial<RoosterFullStats>;
  auraColor: string;
}

// ============================================================
// RARE TRAITS
// ============================================================

export const RARE_TRAITS: RareTrait[] = [
  {
    name: "Golden Phoenix Gene",
    description: "Blessed by the Phoenix. Grants golden aura and +5 to all stats.",
    chance: 0.02,
    condition: (child) => {
      const total = child.stats.str + child.stats.def + child.stats.agi + child.stats.wis +
        child.stats.cha + child.stats.crit + child.stats.hp / 10 + child.stats.sta / 10;
      return total > 90 && child.generation >= 3;
    },
    statBonus: { str: 5, def: 5, agi: 5, wis: 5, cha: 5, crit: 5 },
    auraColor: "#FFD700",
  },
  {
    name: "Shadow Dragon Gene",
    description: "Dark power flows through veins. Devastating critical strikes.",
    chance: 0.01,
    condition: (child) => child.stats.str > 20 && child.stats.crit > 15,
    statBonus: { str: 3, crit: 8 },
    auraColor: "#4A0080",
  },
  {
    name: "Silk Blessing",
    description: "Mystical silk aura. Enhanced charm and wisdom.",
    chance: 0.03,
    condition: (child) => child.stats.wis > 18 && child.stats.cha > 16,
    statBonus: { wis: 4, cha: 6 },
    auraColor: "#E8D5F5",
  },
  {
    name: "Iron Blood",
    description: "Unbreakable constitution. Near-immortal vitality.",
    chance: 0.02,
    condition: (child) => child.stats.def > 20 && child.stats.hp > 130,
    statBonus: { def: 5, hp: 30 },
    auraColor: "#8B4513",
  },
];

// ============================================================
// COLOR UTILITIES
// ============================================================

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.substring(0, 2), 16),
    parseInt(h.substring(2, 4), 16),
    parseInt(h.substring(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("");
}

function blendColors(c1: string, c2: string, ratio: number): string {
  const [r1, g1, b1] = hexToRgb(c1);
  const [r2, g2, b2] = hexToRgb(c2);
  return rgbToHex(
    r1 * ratio + r2 * (1 - ratio),
    g1 * ratio + g2 * (1 - ratio),
    b1 * ratio + b2 * (1 - ratio)
  );
}

function randomColor(): string {
  return rgbToHex(
    Math.floor(Math.random() * 200 + 30),
    Math.floor(Math.random() * 200 + 30),
    Math.floor(Math.random() * 200 + 30)
  );
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ============================================================
// CORE BREEDING FUNCTIONS
// ============================================================

export function breedRoosters(parent1: ParentProfile, parent2: ParentProfile): GeneticProfile {
  // Stat inheritance: 40% p1 + 40% p2 + random(-3, +8)
  const statKeys: (keyof RoosterFullStats)[] = ["str", "def", "agi", "wis", "cha", "crit", "hp", "sta"];
  const childStats: Record<string, number> = {};

  for (const key of statKeys) {
    const p1Val = parent1.stats[key];
    const p2Val = parent2.stats[key];
    const base = Math.floor(p1Val * 0.4 + p2Val * 0.4);
    const variation = randomInt(-3, 8);
    const min = 5;
    const maxVal = Math.floor(Math.max(p1Val, p2Val) * 2.5);
    childStats[key] = Math.max(min, Math.min(maxVal, base + variation));
  }

  // Appearance inheritance
  const roll = Math.random();
  let bodyColor: string;
  if (roll < 0.40) {
    bodyColor = parent1.appearance.bodyColor;
  } else if (roll < 0.80) {
    bodyColor = parent2.appearance.bodyColor;
  } else if (roll < 0.95) {
    bodyColor = blendColors(parent1.appearance.bodyColor, parent2.appearance.bodyColor, 0.5);
  } else {
    bodyColor = randomColor(); // 5% mutation
  }

  const combRoll = Math.random();
  let combColor: string;
  if (combRoll < 0.40) combColor = parent1.appearance.combColor;
  else if (combRoll < 0.80) combColor = parent2.appearance.combColor;
  else if (combRoll < 0.95) combColor = blendColors(parent1.appearance.combColor, parent2.appearance.combColor, 0.5);
  else combColor = randomColor();

  const tailRoll = Math.random();
  let tailColor: string;
  if (tailRoll < 0.40) tailColor = parent1.appearance.tailColor;
  else if (tailRoll < 0.80) tailColor = parent2.appearance.tailColor;
  else if (tailRoll < 0.95) tailColor = blendColors(parent1.appearance.tailColor, parent2.appearance.tailColor, 0.5);
  else tailColor = randomColor();

  // Style inheritance: 50/50
  const p1Style = parent1.appearance.combStyle ?? "single";
  const p2Style = parent2.appearance.combStyle ?? "single";
  const combStyle = Math.random() < 0.5 ? p1Style : p2Style;

  const p1Tail = parent1.appearance.tailStyle ?? "fan";
  const p2Tail = parent2.appearance.tailStyle ?? "fan";
  const tailStyle = Math.random() < 0.5 ? p1Tail : p2Tail;

  const generation = Math.max(parent1.generation, parent2.generation) + 1;

  const child: GeneticProfile = {
    stats: childStats as unknown as RoosterFullStats,
    appearance: {
      bodyColor,
      combColor,
      tailColor,
      combStyle: combStyle as GeneticProfile["appearance"]["combStyle"],
      tailStyle: tailStyle as GeneticProfile["appearance"]["tailStyle"],
    },
    traits: [],
    generation,
  };

  // Check for rare traits
  child.traits = checkRareTraits(child);

  return child;
}

export function checkRareTraits(child: GeneticProfile): string[] {
  const traits: string[] = [];

  for (const trait of RARE_TRAITS) {
    if (trait.condition(child) && Math.random() < trait.chance) {
      traits.push(trait.name);

      // Apply stat bonuses
      for (const [key, bonus] of Object.entries(trait.statBonus)) {
        if (bonus !== undefined) {
          const statsMap = child.stats as unknown as Record<string, number>;
          statsMap[key] = (statsMap[key] || 0) + bonus;
        }
      }
    }
  }

  return traits;
}

export function calculateBreedingSuccess(p1: ParentProfile, p2: ParentProfile): number {
  let rate = 0.70; // base

  // Happiness bonus: (p1.happiness + p2.happiness) / 200 * 0.10
  rate += ((p1.happiness + p2.happiness) / 200) * 0.10;

  // Charm bonus: (p1.cha + p2.cha) / 60 * 0.15
  rate += ((p1.stats.cha + p2.stats.cha) / 60) * 0.15;

  // Breed synergy: different breeds = +0.05
  if (p1.breed !== p2.breed) rate += 0.05;

  return Math.min(0.95, rate);
}

export function calculateHatchTime(generation: number, hasRareTrait: boolean): number {
  let hours: number;
  if (generation <= 1) hours = 4;
  else if (generation === 2) hours = 8;
  else if (generation === 3) hours = 12;
  else hours = 24;

  if (hasRareTrait) hours += 12;

  return hours;
}

// Get estimated stat range for preview (min/max)
export function getStatRange(p1: ParentProfile, p2: ParentProfile): Record<keyof RoosterFullStats, [number, number]> {
  const statKeys: (keyof RoosterFullStats)[] = ["str", "def", "agi", "wis", "cha", "crit", "hp", "sta"];
  const ranges: Record<string, [number, number]> = {};

  for (const key of statKeys) {
    const base = Math.floor(p1.stats[key] * 0.4 + p2.stats[key] * 0.4);
    const min = Math.max(5, base - 3);
    const max = Math.min(Math.floor(Math.max(p1.stats[key], p2.stats[key]) * 2.5), base + 8);
    ranges[key] = [min, max];
  }

  return ranges as Record<keyof RoosterFullStats, [number, number]>;
}

// Get rare trait chances for a potential pairing
export function getRareTraitChances(p1: ParentProfile, p2: ParentProfile): Array<{ name: string; chance: number; auraColor: string }> {
  // Simulate average child to check conditions
  const avgChild: GeneticProfile = {
    stats: {
      str: Math.floor(p1.stats.str * 0.4 + p2.stats.str * 0.4 + 3),
      def: Math.floor(p1.stats.def * 0.4 + p2.stats.def * 0.4 + 3),
      agi: Math.floor(p1.stats.agi * 0.4 + p2.stats.agi * 0.4 + 3),
      wis: Math.floor(p1.stats.wis * 0.4 + p2.stats.wis * 0.4 + 3),
      cha: Math.floor(p1.stats.cha * 0.4 + p2.stats.cha * 0.4 + 3),
      crit: Math.floor(p1.stats.crit * 0.4 + p2.stats.crit * 0.4 + 3),
      hp: Math.floor(p1.stats.hp * 0.4 + p2.stats.hp * 0.4 + 3),
      sta: Math.floor(p1.stats.sta * 0.4 + p2.stats.sta * 0.4 + 3),
    },
    appearance: { bodyColor: "#000", combColor: "#000", tailColor: "#000", combStyle: "single", tailStyle: "fan" },
    traits: [],
    generation: Math.max(p1.generation, p2.generation) + 1,
  };

  return RARE_TRAITS
    .filter((t) => t.condition(avgChild))
    .map((t) => ({ name: t.name, chance: t.chance, auraColor: t.auraColor }));
}
