// ============================================================
// BREEDS
// ============================================================
export type Breed = "shamo" | "aseel" | "thai_game" | "silkie" | "ogye" | "betong" | "onagadori" | "malay" | "cochin" | "sumatra" | "meshy_custom";

export type AnimationState =
  | "idle"
  | "walk"
  | "run"
  | "peck"
  | "jump"
  | "attack_claw"
  | "attack_beak"
  | "attack_wing"
  | "defend"
  | "dodge"
  | "hurt"
  | "victory"
  | "defeat"
  | "special"
  | "phoenix_ascend"
  | "crow"
  | "strut";

export type Gender = "male" | "female";

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export type MatchStatus = "pending" | "live" | "finished" | "cancelled";

export type Zone = "village_square" | "bamboo_forest" | "mountain_temple" | "river_valley" | "rice_paddies" | "hot_springs" | "night_market" | "arena";

// ============================================================
// CHARACTER
// ============================================================
export interface RoosterAppearance {
  breed?: Breed;
  bodyColor: string;
  combColor: string;
  tailColor: string;
  beakColor: string;
  legColor: string;
  featherPattern: "solid" | "laced" | "spangled" | "barred" | "mottled";
  combType: "single" | "rose" | "pea" | "walnut";
  tailLength: "short" | "medium" | "long" | "extra_long";
  bodySize: "small" | "medium" | "large";
  eyeColor?: string;
  featherDensity?: number;
  bodyScale?: [number, number, number];
  combStyle?: "pea" | "rose" | "walnut" | "single" | "none";
  tailStyle?: "fan" | "long" | "short" | "flowing" | "plume";
}

export interface RoosterStats {
  strength: number;
  agility: number;
  charm: number;
  wisdom: number;
  vitality: number;
}

export interface RoosterNeeds {
  hunger: number;
  cleanliness: number;
  energy: number;
  happiness: number;
}

export interface CombatStats {
  winCount: number;
  lossCount: number;
  arenaRating: number;
}

export interface RoosterCharacter {
  id: string;
  name: string;
  breed: Breed;
  gender: Gender;
  level: number;
  xp: number;
  generation: number;
  prestige: number;
  stats: RoosterStats;
  needs: RoosterNeeds;
  combat: CombatStats;
  appearance: RoosterAppearance;
  position: [number, number, number];
  zone: string;
  isAlive: boolean;
  isActive: boolean;
  createdAt: string;
}

// ============================================================
// MULTIPLAYER
// ============================================================
export interface PlayerSnapshot {
  id: string;
  name: string;
  breed: Breed;
  appearance: string | RoosterAppearance;
  equippedItems: string[];
  pos: [number, number, number];
  rot: number;
  anim: AnimationState;
  level: number;
  zone: string;
}

export type ClientMessage =
  | { type: "move"; pos: [number, number, number]; rot: number; anim: AnimationState }
  | { type: "emote"; emoteId: string }
  | { type: "chat"; text: string }
  | { type: "zone-enter"; zoneId: Zone }
  | { type: "identify"; name: string; breed: string; level: number; appearance?: RoosterAppearance }
  | { type: "ping" };

export type ServerMessage =
  | { type: "welcome"; clientId: string; zone: string }
  | { type: "world-state"; players: PlayerSnapshot[]; tick: number }
  | { type: "player-join"; player: PlayerSnapshot }
  | { type: "player-leave"; playerId: string }
  | { type: "player-move"; playerId: string; pos: [number, number, number]; rot: number; anim: string }
  | { type: "chat-msg"; senderId: string; name: string; text: string }
  | { type: "emote"; playerId: string; emoteId: string }
  | { type: "pong" };

// ============================================================
// ARENA / BATTLE
// ============================================================
export interface ArenaMatch {
  id: string;
  status: MatchStatus;
  matchType: "ranked" | "friendly" | "tournament";
  entryFee: number;
  winnerPrize: number;
  rooster1: { name: string; breed: string; rating: number };
  rooster2: { name: string; breed: string; rating: number } | null;
  startedAt: string | null;
}

/** GDD move names: Peck (scalp), Wing Strike (swing), Heavy Kick (momentum), Dodge (stop loss), Taunt (manipulation), Fury (YOLO) */
export type CombatMoveId = "peck" | "wing_strike" | "heavy_kick" | "dodge" | "taunt" | "fury" | "counter" | "special" | "rest";

export interface CombatAction {
  round: number;
  attacker: string;
  action: CombatMoveId;
  damage: number;
  critical: boolean;
  description: string;
  staminaCost?: number;
}

export interface BattleState {
  matchId: string;
  round: number;
  maxRounds: number;
  rooster1: { id: string; name: string; hp: number; maxHp: number; breed: string };
  rooster2: { id: string; name: string; hp: number; maxHp: number; breed: string };
  log: CombatAction[];
  status: MatchStatus;
  winnerId: string | null;
}

// ============================================================
// INVENTORY / SHOP
// ============================================================
export interface AccessoryItem {
  itemId: string;
  itemType: "head" | "neck" | "wings" | "body" | "feet" | "special";
  name: string;
  description?: string;
  price: number;
  statBonus: Partial<RoosterStats>;
  combatBonus: { attack?: number; defense?: number };
  requiredLevel: number;
  requiredPlan: string;
  rarity: Rarity;
}

export interface InventoryItem {
  id: string;
  itemId: string;
  equipped: boolean;
  durability: number;
  itemType: string;
  name: string;
  rarity: Rarity;
  statBonus: string;
  combatBonus: string;
}

// ============================================================
// EGGS (basic — see RoosterEggFull below for extended version)
// ============================================================

// ============================================================
// BREED INFO
// ============================================================
export const BREED_INFO: Record<
  Breed,
  {
    name: string;
    origin: string;
    statBonus: Partial<RoosterStats>;
    defaultAppearance: RoosterAppearance;
    description: string;
    combatStyle: string;
  }
> = {
  shamo: {
    name: "Shamo",
    origin: "Japan",
    statBonus: { strength: 3 },
    defaultAppearance: {
      bodyColor: "#8B4513", combColor: "#DC143C", tailColor: "#1a0a00",
      beakColor: "#DAA520", legColor: "#FFD700",
      featherPattern: "solid", combType: "pea", tailLength: "short", bodySize: "large",
    },
    description: "Ancient warrior breed. Tall, upright, muscular.",
    combatStyle: "Power striker — devastating talon kicks",
  },
  aseel: {
    name: "Aseel",
    origin: "India",
    statBonus: { vitality: 3 },
    defaultAppearance: {
      bodyColor: "#8B6914", combColor: "#8B0000", tailColor: "#5C3A1E",
      beakColor: "#BDB76B", legColor: "#DAA520",
      featherPattern: "solid", combType: "pea", tailLength: "short", bodySize: "large",
    },
    description: "Temple guardians bred for endurance. Iron will is legendary.",
    combatStyle: "Defender — absorbs punishment, iron feather armor",
  },
  thai_game: {
    name: "Thai Game",
    origin: "Thailand",
    statBonus: { strength: 1, agility: 1, charm: 1 },
    defaultAppearance: {
      bodyColor: "#FFD700", combColor: "#FF4500", tailColor: "#FFA500",
      beakColor: "#F0E68C", legColor: "#DAA520",
      featherPattern: "solid", combType: "single", tailLength: "medium", bodySize: "medium",
    },
    description: "Born from the Phoenix. The truest balanced warriors.",
    combatStyle: "Balanced — graceful combo heals wounds",
  },
  silkie: {
    name: "Silkie",
    origin: "China",
    statBonus: { charm: 3 },
    defaultAppearance: {
      bodyColor: "#FFFAF0", combColor: "#4A0080", tailColor: "#F5F5DC",
      beakColor: "#2F4F4F", legColor: "#2F4F4F",
      featherPattern: "solid", combType: "walnut", tailLength: "medium", bodySize: "small",
    },
    description: "Cloud roosters with fur-like feathers. Beloved by emperors.",
    combatStyle: "Evasion master — hard to hit, charm-based debuffs",
  },
  ogye: {
    name: "Ogye",
    origin: "Korea",
    statBonus: { wisdom: 3 },
    defaultAppearance: {
      bodyColor: "#1a1a2e", combColor: "#2d1b4e", tailColor: "#0d0d1a",
      beakColor: "#1a1a1a", legColor: "#1a1a1a",
      featherPattern: "solid", combType: "single", tailLength: "medium", bodySize: "medium",
    },
    description: "Mystical all-black breed. Said to see the unseen.",
    combatStyle: "Counter specialist — reads opponent moves",
  },
  betong: {
    name: "Betong",
    origin: "Thailand",
    statBonus: { strength: 1, agility: 1, charm: 1, wisdom: 1 },
    defaultAppearance: {
      bodyColor: "#d4a574", combColor: "#ff3333", tailColor: "#2a1a0a",
      beakColor: "#DAA520", legColor: "#FFD700",
      featherPattern: "solid", combType: "single", tailLength: "medium", bodySize: "medium",
    },
    description: "The balanced diplomat. Jack of all trades.",
    combatStyle: "Adaptable — balanced offense and defense",
  },
  onagadori: {
    name: "Onagadori",
    origin: "Japan",
    statBonus: { charm: 2, agility: 1 },
    defaultAppearance: {
      bodyColor: "#C0392B", combColor: "#E74C3C", tailColor: "#2C3E50",
      beakColor: "#F39C12", legColor: "#F1C40F",
      featherPattern: "laced", combType: "single", tailLength: "extra_long", bodySize: "medium",
    },
    description: "Living art with extremely long tail feathers.",
    combatStyle: "Agile dancer — uses tail feathers for distraction",
  },
  malay: {
    name: "Malay",
    origin: "Southeast Asia",
    statBonus: { strength: 2, vitality: 1 },
    defaultAppearance: {
      bodyColor: "#7D3C12", combColor: "#C0392B", tailColor: "#1B1B1B",
      beakColor: "#BDB76B", legColor: "#DAA520",
      featherPattern: "solid", combType: "pea", tailLength: "short", bodySize: "large",
    },
    description: "Tallest breed. Ancient warriors towering over all.",
    combatStyle: "Tank — high HP, powerful but slow strikes",
  },
  cochin: {
    name: "Cochin",
    origin: "China",
    statBonus: { vitality: 2, charm: 1 },
    defaultAppearance: {
      bodyColor: "#D4A017", combColor: "#FF4500", tailColor: "#8B6914",
      beakColor: "#DAA520", legColor: "#CD853F",
      featherPattern: "spangled", combType: "single", tailLength: "medium", bodySize: "large",
    },
    description: "Massive gentle giants with feathered feet.",
    combatStyle: "Defender — absorbs damage, heals over time",
  },
  sumatra: {
    name: "Sumatra",
    origin: "Indonesia",
    statBonus: { agility: 2, charm: 1 },
    defaultAppearance: {
      bodyColor: "#0D1B0E", combColor: "#1B4D1B", tailColor: "#0A0A0A",
      beakColor: "#2F4F4F", legColor: "#1a1a1a",
      featherPattern: "solid", combType: "pea", tailLength: "long", bodySize: "small",
    },
    description: "Sleek rainforest shadows with triple spurs.",
    combatStyle: "Assassin — fast, critical hit specialist",
  },
  meshy_custom: {
    name: "Meshy Custom",
    origin: "AI Generated",
    statBonus: { strength: 1, agility: 1, charm: 1 },
    defaultAppearance: {
      bodyColor: "#6B4226", combColor: "#FF4444", tailColor: "#3D2B1F",
      beakColor: "#FFD700", legColor: "#CD853F",
      featherPattern: "solid", combType: "single", tailLength: "medium", bodySize: "medium",
    },
    description: "AI-generated custom breed via Meshy 3D pipeline.",
    combatStyle: "Adaptive — balanced stats, unique appearance",
  },
};

// ============================================================
// FOOD
// ============================================================
export interface FoodItem {
  item_id: string;
  name: string;
  description: string;
  hunger_restore: number;
  energy_restore: number;
  happiness_restore: number;
  stat_boost_type: string | null;
  stat_boost_amount: number;
  price_u2coin: number;
  rarity: string;
  origin_zone: string | null;
}

// ============================================================
// NPC
// ============================================================
export interface NPC {
  npc_id: string;
  name: string;
  npc_type: "merchant" | "trainer" | "healer" | "quest_giver";
  zone: string;
  dialogue: Record<string, string>;
  inventory: string[] | null;
  position_x: number;
  position_y: number;
  position_z: number;
}

// ============================================================
// QUEST
// ============================================================
export interface Quest {
  quest_id: string;
  name: string;
  description: string;
  quest_type:
    | "daily_care"
    | "first_battle"
    | "win_streak_3"
    | "explore_3_zones"
    | "breed_first"
    | "reach_level_5";
  requirements: Record<string, number>;
  xp_reward: number;
  coin_reward: number;
  repeatable: boolean;
}

export interface QuestProgress {
  id: string;
  quest_id: string;
  character_id: string;
  status: "active" | "completed" | "expired";
  progress_data: Record<string, number>;
  xp_rewarded: number;
  coin_rewarded: number;
}

// ============================================================
// EGG
// ============================================================
export interface RoosterEgg {
  id: string;
  parent1: string;
  parent2: string;
  rarity: Rarity;
  hatchAt: string;
  hatched: boolean;
  childId: string | null;
  createdAt?: string;
}

// ============================================================
// EQUIPMENT & SKILLS
// ============================================================
export type EquipmentSlot = "spur" | "armor" | "accessory1" | "accessory2" | "accessory3";

export interface SkillSlot {
  skillId: string;
  level: number;
  unlocked: boolean;
}

// ============================================================
// EXTENDED STATS (8-stat system)
// ============================================================
export interface RoosterFullStats {
  str: number;
  def: number;
  agi: number;
  wis: number;
  cha: number;
  crit: number;
  hp: number;
  sta: number;
}

// ============================================================
// EXTENDED CHARACTER
// ============================================================
export interface RoosterCharacterFull {
  id: string;
  name: string;
  breedId: string;
  level: number;
  xp: number;
  generation: number;
  stats: RoosterFullStats;
  skills: SkillSlot[];
  equipment: Record<EquipmentSlot, string | null>;
  gold: number;
  arenaElo: number;
  wins: number;
  losses: number;
  isAlive: boolean;
  appearance: RoosterAppearance;
}
