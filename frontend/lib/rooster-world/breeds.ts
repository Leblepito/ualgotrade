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
  type: "aggressive" | "defensive" | "balanced" | "support" | "assassin" | "legendary";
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

// ============================================================
// EXPORTS
// ============================================================

export const BREEDS: Breed[] = [
  SHAMO,
  ASEEL,
  THAI_GAME,
  SILKIE,
  OGYE,
  ONAGADORI,
];

export const LOCKED_BREEDS: Breed[] = BREEDS.filter((b) => b.locked === true);

export function getBreedById(id: string): Breed | undefined {
  return BREEDS.find((b) => b.id === id);
}

export function getBreedByName(name: string): Breed | undefined {
  return BREEDS.find((b) => b.name.toLowerCase() === name.toLowerCase());
}
