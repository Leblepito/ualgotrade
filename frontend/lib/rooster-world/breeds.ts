// ============================================================
// ROOSTER WORLD — BREED DATA
// Full breed definitions with stats, appearance, lore, abilities
// ============================================================

export interface BreedAppearance {
  bodyScale: [number, number, number];
  bodyColor: string;
  combColor: string;
  combStyle: "pea" | "rose" | "walnut" | "single" | "none";
  tailStyle: "fan" | "long" | "short" | "flowing" | "plume";
  tailColor: string;
  legColor: string;
  beakColor: string;
  featherDensity: number;
  eyeColor: string;
}

export interface SpecialAbility {
  name: string;
  description: string;
  effect: string;
}

export interface BreedStats {
  str: number;
  def: number;
  agi: number;
  wis: number;
  cha: number;
  crit: number;
  hp: number;
  sta: number;
}

export interface Breed {
  id: string;
  name: string;
  origin: string;
  type: "aggressive" | "defensive" | "balanced" | "support" | "assassin" | "legendary" | "all-rounder" | "tank" | "defender" | "crit-assassin";
  lore: string;
  specialAbility: SpecialAbility;
  baseStats: BreedStats;
  appearance: BreedAppearance;
  locked?: boolean;
  requiredLevel?: number;
  obtainedBy?: string;
}

// ============================================================
// BREED DEFINITIONS
// ============================================================

const SHAMO: Breed = {
  id: "shamo",
  name: "Shamo",
  origin: "Japan",
  type: "aggressive",
  lore: "Descendants of the Dragon Emperor's war birds. Shamo live for combat honor. Their Bushido code demands they never retreat.",
  specialAbility: {
    name: "Bushido Strike",
    description: "Channel dragon spirit for devastating crit",
    effect: "+20% crit chance for 3 attacks",
  },
  baseStats: {
    str: 15,
    def: 8,
    agi: 12,
    wis: 6,
    cha: 5,
    crit: 10,
    hp: 90,
    sta: 80,
  },
  appearance: {
    bodyScale: [1.0, 1.2, 1.0],
    bodyColor: "#8B4513",
    combColor: "#DC143C",
    combStyle: "pea",
    tailStyle: "fan",
    tailColor: "#1a0a00",
    legColor: "#FFD700",
    beakColor: "#DAA520",
    featherDensity: 0.4,
    eyeColor: "#FF4500",
  },
};

const ASEEL: Breed = {
  id: "aseel",
  name: "Aseel",
  origin: "India",
  type: "defensive",
  lore: "Temple guardians bred for endurance. Aseel can absorb punishment that would fell lesser birds. Their iron will is legendary.",
  specialAbility: {
    name: "Iron Feather",
    description: "Harden feathers into armor",
    effect: "15% damage reduction for 5 seconds",
  },
  baseStats: {
    str: 10,
    def: 15,
    agi: 6,
    wis: 8,
    cha: 7,
    crit: 5,
    hp: 120,
    sta: 90,
  },
  appearance: {
    bodyScale: [1.2, 1.0, 1.2],
    bodyColor: "#8B6914",
    combColor: "#8B0000",
    combStyle: "pea",
    tailStyle: "short",
    tailColor: "#5C3A1E",
    legColor: "#DAA520",
    beakColor: "#BDB76B",
    featherDensity: 0.7,
    eyeColor: "#8B4513",
  },
};

const THAI_GAME: Breed = {
  id: "thai_game",
  name: "Thai Game",
  origin: "Thailand",
  type: "balanced",
  lore: "Born from the ashes of the Golden Phoenix. Thai Game roosters carry the balance of all elements. They are the truest warriors.",
  specialAbility: {
    name: "Phoenix Dance",
    description: "Graceful combo heals wounds",
    effect: "Heal 10% HP after 3-hit combo",
  },
  baseStats: {
    str: 10,
    def: 10,
    agi: 10,
    wis: 10,
    cha: 10,
    crit: 8,
    hp: 100,
    sta: 85,
  },
  appearance: {
    bodyScale: [1.0, 1.0, 1.0],
    bodyColor: "#FFD700",
    combColor: "#FF4500",
    combStyle: "single",
    tailStyle: "flowing",
    tailColor: "#FFA500",
    legColor: "#DAA520",
    beakColor: "#F0E68C",
    featherDensity: 0.6,
    eyeColor: "#FFD700",
  },
};

const SILKIE: Breed = {
  id: "silkie",
  name: "Silkie",
  origin: "China",
  type: "support",
  lore: "Keepers of the Jade Scroll. Silkie mystics channel ancient wisdom. Their silk feathers deflect dark energy.",
  specialAbility: {
    name: "Silk Shield",
    description: "Weave protective silk barrier",
    effect: "Absorb next 3 hits (damage shield for 3 seconds)",
  },
  baseStats: {
    str: 5,
    def: 8,
    agi: 7,
    wis: 15,
    cha: 13,
    crit: 4,
    hp: 85,
    sta: 70,
  },
  appearance: {
    bodyScale: [0.85, 0.85, 0.85],
    bodyColor: "#FFFAF0",
    combColor: "#4A0080",
    combStyle: "walnut",
    tailStyle: "plume",
    tailColor: "#F5F5DC",
    legColor: "#2F4F4F",
    beakColor: "#2F4F4F",
    featherDensity: 1.0,
    eyeColor: "#4A0080",
  },
};

const OGYE: Breed = {
  id: "ogye",
  name: "Ogye",
  origin: "Korea",
  type: "assassin",
  lore: "Shadow clan assassins. Ogye are born in darkness and strike without warning. Even their bones are black.",
  specialAbility: {
    name: "Shadow Step",
    description: "Phase through shadows",
    effect: "100% dodge next attack + counter for 150% damage",
  },
  baseStats: {
    str: 8,
    def: 6,
    agi: 15,
    wis: 7,
    cha: 5,
    crit: 13,
    hp: 80,
    sta: 95,
  },
  appearance: {
    bodyScale: [0.9, 1.1, 0.9],
    bodyColor: "#0a0a0a",
    combColor: "#0a0a0a",
    combStyle: "none",
    tailStyle: "short",
    tailColor: "#0a0a0a",
    legColor: "#0a0a0a",
    beakColor: "#0a0a0a",
    featherDensity: 0.5,
    eyeColor: "#FF0000",
  },
};

const ONAGADORI: Breed = {
  id: "onagadori",
  name: "Onagadori",
  origin: "Japan",
  type: "legendary",
  lore: "The Celestial Rooster of Mount Fuji. Onagadori's tail never stops growing, absorbing cosmic energy. Only the most dedicated breeders unlock this form.",
  specialAbility: {
    name: "Tail Whip",
    description: "Cosmic tail sweep",
    effect: "AoE damage to all enemies, 50% of ATK",
  },
  baseStats: {
    str: 7,
    def: 7,
    agi: 10,
    wis: 9,
    cha: 15,
    crit: 8,
    hp: 85,
    sta: 75,
  },
  appearance: {
    bodyScale: [1.0, 1.0, 1.0],
    bodyColor: "#FFFAFA",
    combColor: "#DC143C",
    combStyle: "single",
    tailStyle: "flowing",
    tailColor: "#DC143C",
    legColor: "#F5F5DC",
    beakColor: "#F0E68C",
    featherDensity: 0.8,
    eyeColor: "#FFD700",
  },
  locked: true,
  requiredLevel: 30,
  obtainedBy: "breeding",
};

const BETONG: Breed = {
  id: "betong",
  name: "Betong",
  origin: "Thailand",
  type: "all-rounder",
  lore: "Betong roosters hail from the southern Thai highlands. Adaptable and cunning, they mimic opponents' techniques — the ultimate generalist warrior.",
  specialAbility: {
    name: "Adaptive",
    description: "Copy the last move used against you",
    effect: "Copies the opponent's last move for your next turn",
  },
  baseStats: { str: 11, def: 11, agi: 11, wis: 11, cha: 11, crit: 8, hp: 100, sta: 85 },
  appearance: {
    bodyScale: [1.0, 1.0, 1.0],
    bodyColor: "#A0522D",
    combColor: "#DC143C",
    combStyle: "single",
    tailStyle: "fan",
    tailColor: "#2F1B0E",
    legColor: "#DAA520",
    beakColor: "#BDB76B",
    featherDensity: 0.6,
    eyeColor: "#8B4513",
  },
};

const MALAY: Breed = {
  id: "malay",
  name: "Malay",
  origin: "SE Asia",
  type: "tank",
  lore: "Tallest fighting bird in existence. Malay roosters tower over opponents, intimidating with sheer presence. Their slow, methodical strikes crush defenses.",
  specialAbility: {
    name: "Towering Presence",
    description: "Intimidate the enemy with size",
    effect: "-10% enemy ATK for the duration of battle",
  },
  baseStats: { str: 13, def: 14, agi: 5, wis: 7, cha: 8, crit: 4, hp: 130, sta: 75 },
  appearance: {
    bodyScale: [1.3, 1.4, 1.3],
    bodyColor: "#654321",
    combColor: "#8B0000",
    combStyle: "walnut",
    tailStyle: "short",
    tailColor: "#3B2313",
    legColor: "#FFD700",
    beakColor: "#DAA520",
    featherDensity: 0.3,
    eyeColor: "#FF6347",
  },
};

const COCHIN: Breed = {
  id: "cochin",
  name: "Cochin",
  origin: "China",
  type: "defender",
  lore: "Gentle giants from the Cochin region. Their dense, fluffy plumage absorbs blows like armor. Patient and enduring, they outlast opponents through attrition.",
  specialAbility: {
    name: "Gentle Giant",
    description: "Passive healing aura",
    effect: "Passively heal 2% max HP per turn",
  },
  baseStats: { str: 7, def: 14, agi: 4, wis: 10, cha: 12, crit: 3, hp: 140, sta: 65 },
  appearance: {
    bodyScale: [1.2, 1.1, 1.3],
    bodyColor: "#DEB887",
    combColor: "#CD5C5C",
    combStyle: "single",
    tailStyle: "plume",
    tailColor: "#D2B48C",
    legColor: "#F5DEB3",
    beakColor: "#DAA520",
    featherDensity: 1.0,
    eyeColor: "#8B4513",
  },
};

const SUMATRA: Breed = {
  id: "sumatra",
  name: "Sumatra",
  origin: "Indonesia",
  type: "crit-assassin",
  lore: "Born from the volcanic jungles of Sumatra. Triple-spurred and deadly, these roosters strike with explosive precision. One hit can end a fight.",
  specialAbility: {
    name: "Triple Spur",
    description: "Triple critical damage on next hit",
    effect: "Next critical hit deals 3× multiplier instead of 1.8×",
  },
  baseStats: { str: 12, def: 5, agi: 14, wis: 6, cha: 6, crit: 15, hp: 75, sta: 90 },
  appearance: {
    bodyScale: [0.95, 1.15, 0.95],
    bodyColor: "#1a1a2e",
    combColor: "#8B0000",
    combStyle: "pea",
    tailStyle: "long",
    tailColor: "#0a0a1a",
    legColor: "#2F4F4F",
    beakColor: "#696969",
    featherDensity: 0.45,
    eyeColor: "#FF4500",
  },
};

// ============================================================
// EXPORTS
// ============================================================

export const BREEDS: Breed[] = [
  SHAMO,
  ASEEL,
  THAI_GAME,
  SILKIE,
  OGYE,
  BETONG,
  MALAY,
  COCHIN,
  SUMATRA,
  ONAGADORI,
];

export const LOCKED_BREEDS: Breed[] = BREEDS.filter((b) => b.locked === true);

export function getBreedById(id: string): Breed | undefined {
  return BREEDS.find((b) => b.id === id);
}

export function getBreedByName(name: string): Breed | undefined {
  return BREEDS.find((b) => b.name.toLowerCase() === name.toLowerCase());
}
