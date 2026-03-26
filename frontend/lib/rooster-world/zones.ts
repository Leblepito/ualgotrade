export interface ZoneStructure {
  type: string;
  position: [number, number, number];
  rotation: number;
  scale: number;
}

export interface ZoneVegetation {
  type: string;
  count: number;
  spread: number;
}

export interface Zone {
  id: string;
  name: string;
  theme: string;
  position: [number, number];
  radius: number;
  ambientColor: string;
  fogColor: string;
  fogDensity: number;
  groundColor: string;
  accentColor: string;
  npcs: string[];
  spawnPoint: [number, number, number];
  requiredLevel: number;
  music: string;
  structures: ZoneStructure[];
  vegetation: ZoneVegetation[];
}

export const ZONES: Zone[] = [
  {
    id: "niwatori_village",
    name: "Niwatori Village",
    theme: "Japanese sakura village — cherry blossoms, wooden houses, stone lanterns",
    position: [0, 0],
    radius: 40,
    ambientColor: "#FFB7C5",
    fogColor: "#FFD6E0",
    fogDensity: 0.015,
    groundColor: "#C8A882",
    accentColor: "#FF69B4",
    npcs: ["sensei_tanaka"],
    spawnPoint: [0, 0.5, 5],
    requiredLevel: 1,
    music: "sakura_breeze",
    structures: [
      { type: "wooden_house", position: [8, 0, 4], rotation: 0, scale: 1.2 },
      { type: "wooden_house", position: [-10, 0, 6], rotation: 0.3, scale: 1.0 },
      { type: "stone_lantern", position: [3, 0, 2], rotation: 0, scale: 0.8 },
      { type: "stone_lantern", position: [-3, 0, 2], rotation: 0, scale: 0.8 },
      { type: "stone_path", position: [0, 0, 0], rotation: 0, scale: 2.0 },
    ],
    vegetation: [
      { type: "sakura_tree", count: 12, spread: 30 },
      { type: "bamboo_bush", count: 6, spread: 20 },
      { type: "flower_patch", count: 20, spread: 35 },
    ],
  },
  {
    id: "dragon_market",
    name: "Dragon Market",
    theme: "Chinese night market — red lanterns, silk curtains, steam from street food",
    position: [-35, 20],
    radius: 35,
    ambientColor: "#FF4444",
    fogColor: "#FF8866",
    fogDensity: 0.02,
    groundColor: "#8B4513",
    accentColor: "#FFD700",
    npcs: ["madame_mei"],
    spawnPoint: [-35, 0.5, 22],
    requiredLevel: 1,
    music: "market_hustle",
    structures: [
      { type: "wood_stall", position: [-33, 0, 18], rotation: 0, scale: 1.0 },
      { type: "wood_stall", position: [-37, 0, 18], rotation: 0.1, scale: 1.0 },
      { type: "wood_stall", position: [-33, 0, 24], rotation: -0.1, scale: 1.0 },
      { type: "silk_curtain", position: [-35, 0, 16], rotation: 0, scale: 1.5 },
      { type: "red_lantern", position: [-35, 3, 20], rotation: 0, scale: 0.6 },
    ],
    vegetation: [
      { type: "potted_bamboo", count: 8, spread: 25 },
      { type: "hanging_vine", count: 5, spread: 20 },
      { type: "steam_vent", count: 4, spread: 15 },
    ],
  },
  {
    id: "bamboo_forge",
    name: "Bamboo Forge",
    theme: "Korean mountain smithy — bamboo forest, iron forge, anvil ringing",
    position: [30, 25],
    radius: 30,
    ambientColor: "#FF8800",
    fogColor: "#CC6600",
    fogDensity: 0.025,
    groundColor: "#6B8E23",
    accentColor: "#FF6600",
    npcs: ["master_kang"],
    spawnPoint: [30, 0.5, 27],
    requiredLevel: 5,
    music: "forge_hammer",
    structures: [
      { type: "forge", position: [30, 0, 22], rotation: 0, scale: 1.4 },
      { type: "anvil", position: [32, 0, 23], rotation: 0.5, scale: 0.9 },
      { type: "bamboo_fence", position: [26, 0, 25], rotation: 0, scale: 2.0 },
      { type: "storage_rack", position: [28, 0, 20], rotation: 0.2, scale: 1.0 },
      { type: "cooling_barrel", position: [34, 0, 22], rotation: 0, scale: 0.7 },
    ],
    vegetation: [
      { type: "bamboo_dense", count: 25, spread: 25 },
      { type: "fern_cluster", count: 10, spread: 20 },
      { type: "moss_patch", count: 8, spread: 15 },
    ],
  },
  {
    id: "lotus_springs",
    name: "Lotus Springs",
    theme: "Japanese onsen — natural hot springs, lotus flowers, misty stone paths",
    position: [0, 40],
    radius: 35,
    ambientColor: "#88CCFF",
    fogColor: "#AADDFF",
    fogDensity: 0.03,
    groundColor: "#7A9E7E",
    accentColor: "#88AAFF",
    npcs: ["nurse_hana"],
    spawnPoint: [0, 0.5, 43],
    requiredLevel: 1,
    music: "spring_serenity",
    structures: [
      { type: "hot_spring_pool", position: [0, -0.2, 38], rotation: 0, scale: 2.5 },
      { type: "changing_screen", position: [-5, 0, 36], rotation: 0.4, scale: 1.0 },
      { type: "stone_path", position: [0, 0, 41], rotation: 0, scale: 1.8 },
      { type: "bamboo_fence", position: [6, 0, 38], rotation: 0, scale: 1.5 },
      { type: "stone_lantern", position: [-4, 0, 40], rotation: 0, scale: 0.7 },
    ],
    vegetation: [
      { type: "lotus_flower", count: 15, spread: 20 },
      { type: "reed_grass", count: 12, spread: 25 },
      { type: "willow_tree", count: 5, spread: 28 },
    ],
  },
  {
    id: "rice_valley",
    name: "Rice Valley",
    theme: "Southeast Asian countryside — terraced rice paddies, water mill, wooden bridge",
    position: [-30, -25],
    radius: 35,
    ambientColor: "#88FF88",
    fogColor: "#AAFFAA",
    fogDensity: 0.01,
    groundColor: "#5A8A4A",
    accentColor: "#44CC44",
    npcs: ["farmer_park"],
    spawnPoint: [-30, 0.5, -22],
    requiredLevel: 10,
    music: "valley_breeze",
    structures: [
      { type: "water_mill", position: [-28, 0, -28], rotation: 0, scale: 1.8 },
      { type: "wooden_bridge", position: [-30, 0, -25], rotation: 1.57, scale: 2.0 },
      { type: "rice_paddy_terrace", position: [-34, -0.3, -22], rotation: 0, scale: 3.0 },
      { type: "farmer_hut", position: [-26, 0, -20], rotation: 0.2, scale: 1.1 },
      { type: "hay_bale", position: [-24, 0, -22], rotation: 0, scale: 0.8 },
    ],
    vegetation: [
      { type: "rice_stalk", count: 40, spread: 30 },
      { type: "grass_tall", count: 20, spread: 32 },
      { type: "banana_tree", count: 6, spread: 28 },
    ],
  },
  {
    id: "shadow_temple",
    name: "Shadow Temple",
    theme: "Ancient cursed shrine — dark stone, dragon statues, purple mist",
    position: [35, -30],
    radius: 30,
    ambientColor: "#8844FF",
    fogColor: "#4422AA",
    fogDensity: 0.05,
    groundColor: "#1A1A2E",
    accentColor: "#CC44FF",
    npcs: ["sage_ryuu"],
    spawnPoint: [35, 0.5, -27],
    requiredLevel: 15,
    music: "shadow_chant",
    structures: [
      { type: "dark_temple", position: [35, 0, -33], rotation: 0, scale: 2.5 },
      { type: "dragon_statue", position: [31, 0, -30], rotation: 0.3, scale: 1.6 },
      { type: "dragon_statue", position: [39, 0, -30], rotation: -0.3, scale: 1.6 },
      { type: "purple_flame_pillar", position: [33, 0, -28], rotation: 0, scale: 1.0 },
      { type: "cracked_stone_floor", position: [35, 0, -30], rotation: 0, scale: 4.0 },
    ],
    vegetation: [
      { type: "dead_tree", count: 8, spread: 25 },
      { type: "dark_mushroom", count: 15, spread: 20 },
      { type: "purple_crystal", count: 6, spread: 22 },
    ],
  },
  {
    id: "phoenix_arena",
    name: "Phoenix Arena",
    theme: "Grand colosseum — sand floor, roaring torches, spectator stands",
    position: [0, -40],
    radius: 35,
    ambientColor: "#FFAA00",
    fogColor: "#CC8800",
    fogDensity: 0.008,
    groundColor: "#C8A050",
    accentColor: "#FF6600",
    npcs: ["arena_suriya"],
    spawnPoint: [0, 0.5, -37],
    requiredLevel: 10,
    music: "arena_drums",
    structures: [
      { type: "arena_stands", position: [0, 0, -40], rotation: 0, scale: 5.0 },
      { type: "sand_floor", position: [0, -0.1, -40], rotation: 0, scale: 4.0 },
      { type: "torch_pillar", position: [8, 0, -40], rotation: 0, scale: 1.2 },
      { type: "torch_pillar", position: [-8, 0, -40], rotation: 0, scale: 1.2 },
      { type: "scoreboard", position: [0, 0, -52], rotation: 0, scale: 2.0 },
    ],
    vegetation: [
      { type: "banner_flag", count: 12, spread: 30 },
      { type: "fire_plant", count: 5, spread: 15 },
      { type: "victory_wreath", count: 4, spread: 10 },
    ],
  },
  {
    id: "dragon_peak",
    name: "Dragon Peak",
    theme: "Sacred mountain summit — eternal snow, dragon skull relic, storm clouds",
    position: [0, 60],
    radius: 25,
    ambientColor: "#FFFFFF",
    fogColor: "#E8EEF8",
    fogDensity: 0.06,
    groundColor: "#DDEEFF",
    accentColor: "#AACCFF",
    npcs: ["elder_longwei"],
    spawnPoint: [0, 0.5, 62],
    requiredLevel: 50,
    music: "peak_silence",
    structures: [
      { type: "dragon_skull", position: [0, 0, 58], rotation: 0, scale: 3.0 },
      { type: "ancient_altar", position: [0, 0, 61], rotation: 0, scale: 1.5 },
      { type: "stone_monolith", position: [-6, 0, 60], rotation: 0.2, scale: 2.0 },
      { type: "stone_monolith", position: [6, 0, 60], rotation: -0.2, scale: 2.0 },
      { type: "cloud_platform", position: [0, 1, 55], rotation: 0, scale: 5.0 },
    ],
    vegetation: [
      { type: "snow_crystal", count: 30, spread: 22 },
      { type: "frozen_tree", count: 4, spread: 18 },
      { type: "cloud_wisp", count: 10, spread: 20 },
    ],
  },
];

export function getZoneById(id: string): Zone | undefined {
  return ZONES.find((z) => z.id === id);
}

export function getZoneByName(name: string): Zone | undefined {
  return ZONES.find((z) => z.name.toLowerCase() === name.toLowerCase());
}
