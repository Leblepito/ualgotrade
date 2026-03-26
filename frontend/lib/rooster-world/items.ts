// ============================================================
// Item Registry — Equipment, food, and accessories
// ============================================================

import type { Rarity } from "./types";

export type ItemCategory = "spur" | "armor" | "food" | "accessory";
export type ItemRarity = Rarity;

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  category: ItemCategory;
  rarity: ItemRarity;
  price: number;
  requiredLevel: number;
  statBonus: Record<string, number>;
  special?: string;
  duration?: number; // for food: number of fights the boost lasts
  lore: string;
}

// -------------------------------------------------------
// Full item catalog — 5 items per category, 20 total
// -------------------------------------------------------

export const ITEMS: ItemDef[] = [
  // ============================================================
  // SPURS (5) — Offensive leg weapons forged at the Bamboo Forge
  // ============================================================
  {
    id: "iron_spur",
    name: "Iron Spur",
    description: "A basic hammered iron spur. Reliable and affordable.",
    category: "spur",
    rarity: "common",
    price: 100,
    requiredLevel: 1,
    statBonus: { strength: 2, attack: 3 },
    lore: "Hammered from pig iron on Master Kang's oldest anvil. Simple and honest — exactly like the forge itself.",
  },
  {
    id: "bamboo_reinforced_spur",
    name: "Bamboo-Reinforced Spur",
    description: "Iron core wrapped with compressed bamboo fiber for extra bite.",
    category: "spur",
    rarity: "uncommon",
    price: 320,
    requiredLevel: 5,
    statBonus: { strength: 3, agility: 2, attack: 5 },
    lore: "Kang discovered that bamboo absorbs vibration from a missed strike, protecting the joint. A stroke of genius from the forest.",
  },
  {
    id: "ember_spur",
    name: "Ember Spur",
    description: "Quenched in volcanic spring water. Leaves a burning trail on impact.",
    category: "spur",
    rarity: "rare",
    price: 750,
    requiredLevel: 12,
    statBonus: { strength: 5, agility: 2, attack: 10 },
    special: "Attacks apply burn: 3 damage per round for 2 rounds",
    lore: "The forge water for this spur was hauled from a geyser near Dragon Peak at great personal risk. It shows.",
  },
  {
    id: "void_spur",
    name: "Void Spur",
    description: "Forged between shadows at the Shadow Temple. Hungers for life force.",
    category: "spur",
    rarity: "epic",
    price: 2500,
    requiredLevel: 22,
    statBonus: { strength: 6, wisdom: 3, attack: 14 },
    special: "Attacks drain 5% of damage dealt as HP",
    lore: "Sage Ryuu will not explain how he forged this. He only says that something was given up in exchange, and that it was worth it.",
  },
  {
    id: "thunderstrike_spur",
    name: "Thunderstrike Spur",
    description: "Master Kang's legendary masterwork. Channels raw lightning on critical hits.",
    category: "spur",
    rarity: "legendary",
    price: 4500,
    requiredLevel: 25,
    statBonus: { strength: 8, agility: 4, attack: 18 },
    special: "Critical hits chain lightning to opponent, dealing bonus damage",
    lore: "Folded seven times during a mountain thunderstorm. Kang was struck by lightning twice during the forging. He considers this a sign of quality.",
  },

  // ============================================================
  // ARMOR (5) — Protective gear from light bamboo to dragon scale
  // ============================================================
  {
    id: "bamboo_armor",
    name: "Bamboo Armor",
    description: "Light woven bamboo strips reinforced with natural resin.",
    category: "armor",
    rarity: "common",
    price: 120,
    requiredLevel: 1,
    statBonus: { vitality: 2, defense: 3 },
    lore: "Generations of valley roosters have worn bamboo armor for its weight-to-protection ratio. Simple and time-tested.",
  },
  {
    id: "harvest_cloak",
    name: "Harvest Cloak",
    description: "A patchwork cloak dyed with rice valley pigments. Surprisingly durable.",
    category: "armor",
    rarity: "uncommon",
    price: 280,
    requiredLevel: 7,
    statBonus: { vitality: 2, agility: 2, defense: 4 },
    lore: "Farmer Park's wife made the first one. Now every valley household has a pattern. The dye itself seems to absorb small impacts.",
  },
  {
    id: "steel_talon_guard",
    name: "Steel Talon Guard",
    description: "Polished steel leg protection. Does not sacrifice speed.",
    category: "armor",
    rarity: "rare",
    price: 800,
    requiredLevel: 10,
    statBonus: { vitality: 4, agility: 2, defense: 8 },
    lore: "Kang developed this after watching arena roosters lose fights because heavy armor slowed their retreats. The solution was obvious in retrospect.",
  },
  {
    id: "shadow_cloak",
    name: "Shadow Cloak",
    description: "Woven from temple shadow-silk. The wearer flickers between realms.",
    category: "armor",
    rarity: "epic",
    price: 2200,
    requiredLevel: 20,
    statBonus: { agility: 5, wisdom: 4, defense: 8 },
    special: "15% chance to dodge attacks completely",
    lore: "Ryuu spent twelve years weaving this cloak by the light of the temple's purple flames. He has never explained what the thread is made of.",
  },
  {
    id: "dragon_scale_armor",
    name: "Dragon Scale Armor",
    description: "Scales shed by the ancient dragon. Nearly impervious to all damage.",
    category: "armor",
    rarity: "legendary",
    price: 5000,
    requiredLevel: 30,
    statBonus: { vitality: 8, strength: 4, defense: 16 },
    special: "Reduces all incoming damage by 10% and fire damage by 25%",
    lore: "The dragon in Shadow Temple sheds scales once a century. Ryuu collects them. He sells them only to those he deems worthy — or those who survive the temple.",
  },

  // ============================================================
  // FOOD (5) — Consumables that restore needs and boost stats
  // ============================================================
  {
    id: "rice_cake",
    name: "Rice Cake",
    description: "A simple pressed rice cake. Restores hunger and a small amount of energy.",
    category: "food",
    rarity: "common",
    price: 20,
    requiredLevel: 1,
    statBonus: { hunger: 25, energy: 10 },
    duration: 1,
    lore: "Farmer Park insists his rice cakes taste different from all others. Visitors are polite enough to agree. In truth, the rice really is exceptional.",
  },
  {
    id: "sesame_grain_mix",
    name: "Sesame Grain Mix",
    description: "A blend of valley grains and toasted sesame. Boosts energy for one fight.",
    category: "food",
    rarity: "common",
    price: 45,
    requiredLevel: 1,
    statBonus: { hunger: 20, energy: 30, agility: 1 },
    duration: 1,
    lore: "Originally a field worker's lunch blend. Roosters showed such enthusiasm for it that Park started selling it at his stall.",
  },
  {
    id: "lotus_tonic",
    name: "Lotus Tonic",
    description: "Hot spring lotus extract. Restores health and removes minor debuffs.",
    category: "food",
    rarity: "uncommon",
    price: 150,
    requiredLevel: 5,
    statBonus: { hp: 50, energy: 20, happiness: 15 },
    special: "Cures poison and minor status effects",
    duration: 1,
    lore: "Nurse Hana developed the recipe after observing that roosters who bathed in the springs recovered faster than expected. The drinking version is more concentrated.",
  },
  {
    id: "valley_feast_box",
    name: "Valley Feast Box",
    description: "A full meal from Farmer Park's harvest. Fully restores all needs.",
    category: "food",
    rarity: "rare",
    price: 400,
    requiredLevel: 10,
    statBonus: { hunger: 100, energy: 100, happiness: 50, strength: 2 },
    duration: 3,
    lore: "Park prepares only five of these per week. The rice, the grain, the sauce, the dried lotus root — every ingredient comes from this valley. Roosters who eat one fight with remarkable fury the next morning.",
  },
  {
    id: "golden_grain",
    name: "Golden Grain",
    description: "Grain blessed by sunlight and dragon's breath. Permanently increases stats.",
    category: "food",
    rarity: "epic",
    price: 1200,
    requiredLevel: 15,
    statBonus: { strength: 2, vitality: 2, hunger: 50 },
    special: "Permanent +2 STR and +2 VIT (one-time use per rooster)",
    duration: -1,
    lore: "The grain grows only at the base of Dragon Peak where meltwater reaches the valley. Each kernel takes a full year to ripen. Farmer Park harvests it with ceremony.",
  },

  // ============================================================
  // ACCESSORIES (5) — Cosmetic and stat-enhancing worn items
  // ============================================================
  {
    id: "silk_scarf",
    name: "Silk Scarf",
    description: "Woven from eastern silk. Catches the light with every strut.",
    category: "accessory",
    rarity: "common",
    price: 80,
    requiredLevel: 1,
    statBonus: { charm: 2 },
    lore: "Madame Mei imports the silk personally. She refuses to name her supplier, calling it a trade secret worth more than the scarves.",
  },
  {
    id: "jade_pendant",
    name: "Jade Pendant",
    description: "Mountain jade carved in a dragon motif. Brings clarity in battle.",
    category: "accessory",
    rarity: "uncommon",
    price: 250,
    requiredLevel: 5,
    statBonus: { wisdom: 3, charm: 1, defense: 2 },
    lore: "The jade is sourced from a single vein in the mountain range north of Dragon Market. Carvers have worked this vein for two hundred years.",
  },
  {
    id: "red_lantern_charm",
    name: "Red Lantern Charm",
    description: "A miniature lantern that never goes out. Said to ward off bad fortune.",
    category: "accessory",
    rarity: "uncommon",
    price: 180,
    requiredLevel: 3,
    statBonus: { vitality: 2, charm: 2, defense: 1 },
    lore: "Made from actual lantern paper from the Dragon Market festival. Mei lights each one personally before sealing the flame inside. The fire is cold to the touch.",
  },
  {
    id: "spectral_pendant",
    name: "Spectral Pendant",
    description: "Pulses with ghostly purple light. Reveals what the eye cannot see.",
    category: "accessory",
    rarity: "rare",
    price: 900,
    requiredLevel: 15,
    statBonus: { wisdom: 5, charm: 2, defense: 3 },
    special: "Reveals hidden enemy weaknesses before each combat round",
    lore: "Ryuu's personal design. He sells them only because he has made too many. The crafting process he describes as 'meditative' — though the results suggest something more unsettling.",
  },
  {
    id: "phoenix_crest",
    name: "Phoenix Crest",
    description: "The ultimate arena trophy. Aura of flame that damages all opponents.",
    category: "accessory",
    rarity: "legendary",
    price: 8000,
    requiredLevel: 40,
    statBonus: { strength: 5, agility: 5, wisdom: 5, charm: 5, vitality: 5, attack: 10, defense: 10 },
    special: "Aura of flame: deals 2 damage per round to any opponent within range",
    lore: "Suriya has only ever awarded three of these. The first went to a rooster who defeated twenty opponents in a single day. The second was destroyed in battle. The third is on display — until someone earns it.",
  },
];

// -------------------------------------------------------
// Lookup helpers
// -------------------------------------------------------

export function getItemById(id: string): ItemDef | undefined {
  return ITEMS.find((i) => i.id === id);
}

export function getItemsByCategory(category: ItemCategory): ItemDef[] {
  return ITEMS.filter((i) => i.category === category);
}

export function getItemsByTier(rarity: ItemRarity): ItemDef[] {
  return ITEMS.filter((i) => i.rarity === rarity);
}

export function getItemsByIds(ids: string[]): ItemDef[] {
  return ITEMS.filter((i) => ids.includes(i.id));
}

// -------------------------------------------------------
// Display helpers
// -------------------------------------------------------

export const RARITY_COLORS: Record<ItemRarity, string> = {
  common: "#94a3b8",
  uncommon: "#00ff88",
  rare: "#00f0ff",
  epic: "#a855f7",
  legendary: "#FFD700",
};

export const RARITY_STARS: Record<ItemRarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
};
