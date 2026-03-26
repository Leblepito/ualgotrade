// ============================================================
// Quest Catalog — Story, Daily, and NPC Chain quests
// ============================================================

// ============================================================
// TYPES
// ============================================================

export type QuestStatus = "locked" | "available" | "active" | "completed" | "failed";

export type QuestCategory = "story" | "daily" | "npc_chain" | "trading" | "side";

export type ObjectiveType =
  | "win_battles"
  | "explore_zone"
  | "talk_to_npc"
  | "buy_item"
  | "train_stat"
  | "reach_level"
  | "care_rooster"
  | "breed_rooster"
  | "complete_quest"
  | "use_skill"
  | "visit_zone"
  | "earn_gold"
  | "spend_gold"
  | "win_streak"
  | "defeat_npc"
  | "collect_item"
  | "craft_item";

export interface QuestObjective {
  id: string;
  description: string;
  type: ObjectiveType;
  targetId?: string;
  targetCount: number;
  currentCount?: number;
}

export interface QuestRewards {
  xp: number;
  gold: number;
  u2coin?: number;
  items?: string[];
  unlocks?: string[];
  badge?: string;
  title?: string;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  category: QuestCategory;
  npcId?: string;
  zone: string;
  requiredLevel: number;
  prerequisites: string[];
  objectives: QuestObjective[];
  rewards: QuestRewards;
  repeatable: boolean;
  timeLimit?: number; // hours; undefined = no limit
  lore?: string;
}

// ============================================================
// STORY QUESTS — "Phoenix's Path" main storyline (20 quests)
// ============================================================

export const STORY_QUESTS: Quest[] = [
  {
    id: "story_01",
    title: "First Steps in Niwatori",
    description:
      "You have arrived in Niwatori Village with a newly hatched rooster. Find Sensei Tanaka and introduce yourself — every journey begins with a single bow.",
    category: "story",
    npcId: "sensei_tanaka",
    zone: "niwatori_village",
    requiredLevel: 1,
    prerequisites: [],
    objectives: [
      {
        id: "story_01_obj1",
        description: "Talk to Sensei Tanaka",
        type: "talk_to_npc",
        targetId: "sensei_tanaka",
        targetCount: 1,
      },
      {
        id: "story_01_obj2",
        description: "Feed your rooster",
        type: "care_rooster",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 100,
      gold: 50,
      items: ["rice_cake"],
      unlocks: ["story_02"],
    },
    repeatable: false,
    lore: "Every rooster warrior's tale begins here, beneath the sakura blossoms of Niwatori Village.",
  },
  {
    id: "story_02",
    title: "The First Spar",
    description:
      "Sensei Tanaka believes words teach only half the lesson. Enter the training yard and win your first battle.",
    category: "story",
    npcId: "sensei_tanaka",
    zone: "niwatori_village",
    requiredLevel: 1,
    prerequisites: ["story_01"],
    objectives: [
      {
        id: "story_02_obj1",
        description: "Win 1 training battle",
        type: "win_battles",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 150,
      gold: 80,
      items: ["basic_footwork_scroll"],
      unlocks: ["story_03"],
    },
    repeatable: false,
    lore: "The training yard behind the dojo has seen a thousand first victories. Yours is next.",
  },
  {
    id: "story_03",
    title: "Hunger of the Champion",
    description:
      "A hungry fighter is a slow fighter. Master Tanaka sends you to Farmer Park's valley to procure proper nutrition for your rooster.",
    category: "story",
    npcId: "farmer_park",
    zone: "rice_valley",
    requiredLevel: 2,
    prerequisites: ["story_02"],
    objectives: [
      {
        id: "story_03_obj1",
        description: "Travel to Rice Valley",
        type: "visit_zone",
        targetId: "rice_valley",
        targetCount: 1,
      },
      {
        id: "story_03_obj2",
        description: "Talk to Farmer Park",
        type: "talk_to_npc",
        targetId: "farmer_park",
        targetCount: 1,
      },
      {
        id: "story_03_obj3",
        description: "Buy food from Farmer Park",
        type: "buy_item",
        targetId: "farmer_park",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 200,
      gold: 120,
      items: ["sesame_grain_mix", "stamina_seed_pouch"],
      unlocks: ["story_04"],
    },
    repeatable: false,
    lore: "The valley elder can read a rooster's potential in its feathers. He will feed those he believes in.",
  },
  {
    id: "story_04",
    title: "Iron Will",
    description:
      "Rumors reach Niwatori Village of a master smith in the Bamboo Forge who crafts spurs that have never broken in battle. Seek him out.",
    category: "story",
    npcId: "master_kang",
    zone: "bamboo_forge",
    requiredLevel: 5,
    prerequisites: ["story_03"],
    objectives: [
      {
        id: "story_04_obj1",
        description: "Travel to Bamboo Forge",
        type: "visit_zone",
        targetId: "bamboo_forge",
        targetCount: 1,
      },
      {
        id: "story_04_obj2",
        description: "Talk to Master Kang",
        type: "talk_to_npc",
        targetId: "master_kang",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 250,
      gold: 0,
      items: ["iron_spur"],
      unlocks: ["story_05"],
    },
    repeatable: false,
    lore: "Kang's forge fire has burned without interruption for forty-three years. He says only a fool lets a good fire go out.",
  },
  {
    id: "story_05",
    title: "Proven at the Forge",
    description:
      "Master Kang will only craft for warriors who have proven themselves. Win three battles wearing the iron spur he gifted you.",
    category: "story",
    npcId: "master_kang",
    zone: "bamboo_forge",
    requiredLevel: 5,
    prerequisites: ["story_04"],
    objectives: [
      {
        id: "story_05_obj1",
        description: "Win 3 battles with iron spur equipped",
        type: "win_battles",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 400,
      gold: 200,
      items: ["tempered_steel_spur"],
      unlocks: ["story_06"],
    },
    repeatable: false,
    lore: "Kang watches every match. He sees things others miss. If you are worthy, you will know it.",
  },
  {
    id: "story_06",
    title: "Wounds and Wisdom",
    description:
      "After a tough string of battles, your rooster needs rest. Nurse Hana at the Lotus Springs has a gift for healing both body and spirit.",
    category: "story",
    npcId: "nurse_hana",
    zone: "lotus_springs",
    requiredLevel: 6,
    prerequisites: ["story_05"],
    objectives: [
      {
        id: "story_06_obj1",
        description: "Travel to Lotus Springs",
        type: "visit_zone",
        targetId: "lotus_springs",
        targetCount: 1,
      },
      {
        id: "story_06_obj2",
        description: "Talk to Nurse Hana",
        type: "talk_to_npc",
        targetId: "nurse_hana",
        targetCount: 1,
      },
      {
        id: "story_06_obj3",
        description: "Use a healing potion on your rooster",
        type: "collect_item",
        targetId: "lotus_potion_small",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 300,
      gold: 150,
      items: ["spring_tonic"],
      unlocks: ["story_07"],
    },
    repeatable: false,
    lore: "The springs know secrets. Hana has tended a thousand roosters. Hers is the most trusted voice in this world.",
  },
  {
    id: "story_07",
    title: "Market Wisdom",
    description:
      "Madame Mei at the Dragon Market has been watching your progress from afar. She summons you — and no one ignores Madame Mei.",
    category: "story",
    npcId: "madame_mei",
    zone: "dragon_market",
    requiredLevel: 7,
    prerequisites: ["story_06"],
    objectives: [
      {
        id: "story_07_obj1",
        description: "Travel to Dragon Market",
        type: "visit_zone",
        targetId: "dragon_market",
        targetCount: 1,
      },
      {
        id: "story_07_obj2",
        description: "Talk to Madame Mei",
        type: "talk_to_npc",
        targetId: "madame_mei",
        targetCount: 1,
      },
      {
        id: "story_07_obj3",
        description: "Buy one accessory from the market",
        type: "buy_item",
        targetId: "madame_mei",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 350,
      gold: 200,
      items: ["jade_pendant"],
      unlocks: ["story_08"],
    },
    repeatable: false,
    lore: "Mei says she can read a rooster's fate in its accessories. She has never been wrong.",
  },
  {
    id: "story_08",
    title: "The Shadow Calls",
    description:
      "Strange purple light pulses from the eastern hills. Farmer Park's workers refuse to go near it. You, however, are not afraid — or perhaps you should be.",
    category: "story",
    npcId: "sage_ryuu",
    zone: "shadow_temple",
    requiredLevel: 10,
    prerequisites: ["story_07"],
    objectives: [
      {
        id: "story_08_obj1",
        description: "Travel to Shadow Temple",
        type: "visit_zone",
        targetId: "shadow_temple",
        targetCount: 1,
      },
      {
        id: "story_08_obj2",
        description: "Speak with Sage Ryuu",
        type: "talk_to_npc",
        targetId: "sage_ryuu",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 500,
      gold: 0,
      items: ["shadow_technique_scroll"],
      unlocks: ["story_09"],
    },
    repeatable: false,
    lore: "The purple seals keeping the ancient dragon bound are cracking. Ryuu needs someone who is not afraid of the dark.",
  },
  {
    id: "story_09",
    title: "Test of Shadows",
    description:
      "Sage Ryuu demands proof before he teaches anything. Win five battles using shadow-style counter techniques.",
    category: "story",
    npcId: "sage_ryuu",
    zone: "shadow_temple",
    requiredLevel: 12,
    prerequisites: ["story_08"],
    objectives: [
      {
        id: "story_09_obj1",
        description: "Win 5 battles using counter actions",
        type: "win_battles",
        targetCount: 5,
      },
      {
        id: "story_09_obj2",
        description: "Use the shadow technique scroll in battle",
        type: "use_skill",
        targetId: "shadow_technique",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 700,
      gold: 300,
      items: ["dark_focus_crystal"],
      unlocks: ["story_10"],
    },
    repeatable: false,
    lore: "Ryuu watches through the shadows themselves. He will know if you cheat.",
  },
  {
    id: "story_10",
    title: "The Phoenix Arena Beckons",
    description:
      "Your reputation has reached the Phoenix Arena. Suriya, the legendary champion, has sent a personal invitation. This is not a request.",
    category: "story",
    npcId: "arena_suriya",
    zone: "phoenix_arena",
    requiredLevel: 15,
    prerequisites: ["story_09"],
    objectives: [
      {
        id: "story_10_obj1",
        description: "Travel to Phoenix Arena",
        type: "visit_zone",
        targetId: "phoenix_arena",
        targetCount: 1,
      },
      {
        id: "story_10_obj2",
        description: "Speak with Suriya",
        type: "talk_to_npc",
        targetId: "arena_suriya",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 600,
      gold: 500,
      items: ["arena_entry_token"],
      unlocks: ["story_11"],
    },
    repeatable: false,
    lore: "The arena has seen ten thousand matches. Only a handful have changed its history.",
  },
  {
    id: "story_11",
    title: "First Blood in the Arena",
    description:
      "Enter the Phoenix Arena and win your first ranked match. The crowd is watching. Suriya is watching. The stone walls remember every match.",
    category: "story",
    npcId: "arena_suriya",
    zone: "phoenix_arena",
    requiredLevel: 15,
    prerequisites: ["story_10"],
    objectives: [
      {
        id: "story_11_obj1",
        description: "Win 1 ranked arena match",
        type: "win_battles",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 800,
      gold: 600,
      items: ["champion_banner"],
      badge: "arena_initiate",
      unlocks: ["story_12"],
    },
    repeatable: false,
    lore: "Your name is not yet on the stone wall. But the chisel is ready.",
  },
  {
    id: "story_12",
    title: "The Winning Streak",
    description:
      "Suriya challenges you to win three ranked matches in a row. No defeats. No excuses. Pure dominance.",
    category: "story",
    npcId: "arena_suriya",
    zone: "phoenix_arena",
    requiredLevel: 18,
    prerequisites: ["story_11"],
    objectives: [
      {
        id: "story_12_obj1",
        description: "Win 3 ranked matches in a row",
        type: "win_streak",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 1000,
      gold: 800,
      items: ["victory_potion"],
      badge: "three_streak",
      unlocks: ["story_13"],
    },
    repeatable: false,
    lore: "Three in a row is when the crowd starts chanting your name. Listen for it.",
  },
  {
    id: "story_13",
    title: "Dragon Kang's Secret",
    description:
      "After your arena streak, Master Kang finally reveals the Dragon's Fang project. He needs one final ingredient: a dragon scale from Dragon Peak.",
    category: "story",
    npcId: "master_kang",
    zone: "bamboo_forge",
    requiredLevel: 20,
    prerequisites: ["story_12"],
    objectives: [
      {
        id: "story_13_obj1",
        description: "Return to Master Kang",
        type: "talk_to_npc",
        targetId: "master_kang",
        targetCount: 1,
      },
      {
        id: "story_13_obj2",
        description: "Reach level 20",
        type: "reach_level",
        targetCount: 20,
      },
    ],
    rewards: {
      xp: 900,
      gold: 400,
      unlocks: ["story_14"],
    },
    repeatable: false,
    lore: "Kang spent three years on this design. His hands tremble slightly when he shows you the sketch.",
  },
  {
    id: "story_14",
    title: "Ascent to Dragon Peak",
    description:
      "Dragon Peak is the highest, most dangerous zone in this world. Only roosters of great power survive the thin air and ice storms. The Elder Longwei awaits at the summit.",
    category: "story",
    npcId: "elder_longwei",
    zone: "dragon_peak",
    requiredLevel: 30,
    prerequisites: ["story_13"],
    objectives: [
      {
        id: "story_14_obj1",
        description: "Reach Dragon Peak",
        type: "visit_zone",
        targetId: "dragon_peak",
        targetCount: 1,
      },
      {
        id: "story_14_obj2",
        description: "Survive 5 battles on Dragon Peak",
        type: "win_battles",
        targetCount: 5,
      },
    ],
    rewards: {
      xp: 2000,
      gold: 1000,
      items: ["dragon_scale"],
      unlocks: ["story_15"],
    },
    repeatable: false,
    lore: "The summit is always in storm. The Elder says the storm tests who deserves to be there.",
  },
  {
    id: "story_15",
    title: "Dragon's Fang Forged",
    description:
      "Return to Master Kang with the dragon scale. Watch him forge the legendary Dragon's Fang spur — the most powerful weapon in the known world.",
    category: "story",
    npcId: "master_kang",
    zone: "bamboo_forge",
    requiredLevel: 30,
    prerequisites: ["story_14"],
    objectives: [
      {
        id: "story_15_obj1",
        description: "Return to Master Kang with dragon scale",
        type: "collect_item",
        targetId: "dragon_scale",
        targetCount: 1,
      },
      {
        id: "story_15_obj2",
        description: "Witness the Dragon's Fang forging",
        type: "talk_to_npc",
        targetId: "master_kang",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 2500,
      gold: 0,
      items: ["dragons_fang_spur"],
      badge: "dragon_forged",
      unlocks: ["story_16"],
    },
    repeatable: false,
    lore: "Three days and three nights without sleep. On the final strike of the hammer, the spur hums as if alive.",
  },
  {
    id: "story_16",
    title: "Seal Protector",
    description:
      "Sage Ryuu's seals are fracturing. He needs someone with combat power to defend the temple while he performs the re-binding ritual. Win 10 battles in or near Shadow Temple.",
    category: "story",
    npcId: "sage_ryuu",
    zone: "shadow_temple",
    requiredLevel: 35,
    prerequisites: ["story_15"],
    objectives: [
      {
        id: "story_16_obj1",
        description: "Win 10 battles near Shadow Temple",
        type: "win_battles",
        targetCount: 10,
      },
      {
        id: "story_16_obj2",
        description: "Return to Sage Ryuu after the battles",
        type: "talk_to_npc",
        targetId: "sage_ryuu",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 3000,
      gold: 1500,
      items: ["ryuu_seal_technique"],
      badge: "seal_guardian",
      unlocks: ["story_17"],
    },
    repeatable: false,
    lore: "The dragon inside screams during the ritual. You learn that night what fear truly tastes like.",
  },
  {
    id: "story_17",
    title: "Championship Qualification",
    description:
      "The Phoenix Arena Grand Championship is announced. To qualify, you need a win streak of 5 in ranked battles. Everything you have trained for leads here.",
    category: "story",
    npcId: "arena_suriya",
    zone: "phoenix_arena",
    requiredLevel: 40,
    prerequisites: ["story_16"],
    objectives: [
      {
        id: "story_17_obj1",
        description: "Win 5 ranked matches in a row",
        type: "win_streak",
        targetCount: 5,
      },
      {
        id: "story_17_obj2",
        description: "Speak to Suriya about the championship",
        type: "talk_to_npc",
        targetId: "arena_suriya",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 4000,
      gold: 2000,
      items: ["championship_entry_badge"],
      badge: "championship_qualified",
      unlocks: ["story_18"],
    },
    repeatable: false,
    lore: "Suriya watches the streak from the stands. For the first time, you see him not smiling. He is thinking.",
  },
  {
    id: "story_18",
    title: "The Grand Championship",
    description:
      "The Phoenix Arena Grand Championship. Eight of the greatest roosters in the world. One champion. Face every opponent and reach the final.",
    category: "story",
    npcId: "arena_suriya",
    zone: "phoenix_arena",
    requiredLevel: 45,
    prerequisites: ["story_17"],
    objectives: [
      {
        id: "story_18_obj1",
        description: "Win 7 championship battles",
        type: "win_battles",
        targetCount: 7,
      },
    ],
    rewards: {
      xp: 6000,
      gold: 5000,
      u2coin: 50,
      items: ["grand_champion_armor"],
      badge: "grand_champion",
      title: "Grand Champion",
      unlocks: ["story_19"],
    },
    repeatable: false,
    lore: "Your name is carved into the stone wall. Below the champions of three centuries. You belong there.",
  },
  {
    id: "story_19",
    title: "Suriya's Challenge",
    description:
      "Suriya never fights. Today, he steps into the arena himself. The underground arena. The real test. This is what he has been waiting for.",
    category: "story",
    npcId: "arena_suriya",
    zone: "phoenix_arena",
    requiredLevel: 48,
    prerequisites: ["story_18"],
    objectives: [
      {
        id: "story_19_obj1",
        description: "Defeat Suriya in the underground arena",
        type: "defeat_npc",
        targetId: "arena_suriya",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 8000,
      gold: 3000,
      u2coin: 100,
      items: ["suriya_champion_belt_replica"],
      badge: "suriya_defeated",
      unlocks: ["story_20"],
    },
    repeatable: false,
    lore: "Suriya fights with thirty-two years of victories stored in his muscles. Every move is a memory.",
  },
  {
    id: "story_20",
    title: "Phoenix Ascension",
    description:
      "You have reached Dragon Peak and discovered the ancient Phoenix Altar. The Elder Longwei presides. Your rooster may undergo the Phoenix Rite — the ultimate transformation.",
    category: "story",
    npcId: "elder_longwei",
    zone: "dragon_peak",
    requiredLevel: 50,
    prerequisites: ["story_19"],
    objectives: [
      {
        id: "story_20_obj1",
        description: "Return to Dragon Peak",
        type: "visit_zone",
        targetId: "dragon_peak",
        targetCount: 1,
      },
      {
        id: "story_20_obj2",
        description: "Speak with Elder Longwei",
        type: "talk_to_npc",
        targetId: "elder_longwei",
        targetCount: 1,
      },
      {
        id: "story_20_obj3",
        description: "Complete the Phoenix Rite (win 3 peak battles)",
        type: "win_battles",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 15000,
      gold: 10000,
      u2coin: 250,
      items: ["phoenix_feather_crown", "ascendant_spur"],
      badge: "phoenix_ascendant",
      title: "Phoenix Ascendant",
    },
    repeatable: false,
    lore: "The fire at the peak is not from the earth. It is from something older. When your rooster passes through it, it does not burn. It sings.",
  },
];

// ============================================================
// DAILY QUEST POOL (8 quests) — 3 picked per day by getDailyQuests()
// ============================================================

export const DAILY_QUEST_POOL: Quest[] = [
  {
    id: "daily_morning_training",
    title: "Morning Training",
    description: "Start your day with early morning drills. Train your rooster twice before noon.",
    category: "daily",
    zone: "niwatori_village",
    requiredLevel: 1,
    prerequisites: [],
    objectives: [
      {
        id: "daily_mt_obj1",
        description: "Complete 2 training sessions",
        type: "train_stat",
        targetCount: 2,
      },
    ],
    rewards: {
      xp: 80,
      gold: 40,
      items: ["stamina_seed_pouch"],
    },
    repeatable: true,
    timeLimit: 24,
  },
  {
    id: "daily_feed_rooster",
    title: "Feed Your Rooster",
    description: "A warrior cannot fight on an empty stomach. Feed your rooster three times today.",
    category: "daily",
    zone: "niwatori_village",
    requiredLevel: 1,
    prerequisites: [],
    objectives: [
      {
        id: "daily_fr_obj1",
        description: "Feed your rooster 3 times",
        type: "care_rooster",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 60,
      gold: 30,
    },
    repeatable: true,
    timeLimit: 24,
  },
  {
    id: "daily_arena_practice",
    title: "Arena Practice",
    description: "Head to the Phoenix Arena and sharpen your skills with two quick matches.",
    category: "daily",
    zone: "phoenix_arena",
    requiredLevel: 5,
    prerequisites: [],
    objectives: [
      {
        id: "daily_ap_obj1",
        description: "Win 2 arena matches",
        type: "win_battles",
        targetCount: 2,
      },
    ],
    rewards: {
      xp: 150,
      gold: 100,
    },
    repeatable: true,
    timeLimit: 24,
  },
  {
    id: "daily_social_butterfly",
    title: "Social Butterfly",
    description: "The world is built on relationships. Talk to three different NPCs today.",
    category: "daily",
    zone: "niwatori_village",
    requiredLevel: 1,
    prerequisites: [],
    objectives: [
      {
        id: "daily_sb_obj1",
        description: "Talk to 3 different NPCs",
        type: "talk_to_npc",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 100,
      gold: 60,
    },
    repeatable: true,
    timeLimit: 24,
  },
  {
    id: "daily_explorer",
    title: "Explorer",
    description: "Wander beyond your usual paths. Visit two different zones you have not been to today.",
    category: "daily",
    zone: "niwatori_village",
    requiredLevel: 3,
    prerequisites: [],
    objectives: [
      {
        id: "daily_exp_obj1",
        description: "Visit 2 different zones",
        type: "visit_zone",
        targetCount: 2,
      },
    ],
    rewards: {
      xp: 120,
      gold: 80,
    },
    repeatable: true,
    timeLimit: 24,
  },
  {
    id: "daily_shopkeeper_friend",
    title: "Shopkeeper's Friend",
    description: "Support the local economy. Make a purchase from any vendor today.",
    category: "daily",
    zone: "dragon_market",
    requiredLevel: 1,
    prerequisites: [],
    objectives: [
      {
        id: "daily_sf_obj1",
        description: "Buy 1 item from any NPC",
        type: "buy_item",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 70,
      gold: 50,
      items: ["rice_cake"],
    },
    repeatable: true,
    timeLimit: 24,
  },
  {
    id: "daily_skill_seeker",
    title: "Skill Seeker",
    description: "A rooster who stops learning, stops growing. Use a skill 5 times in battle today.",
    category: "daily",
    zone: "niwatori_village",
    requiredLevel: 3,
    prerequisites: [],
    objectives: [
      {
        id: "daily_ss_obj1",
        description: "Use any skill 5 times in battle",
        type: "use_skill",
        targetCount: 5,
      },
    ],
    rewards: {
      xp: 130,
      gold: 70,
    },
    repeatable: true,
    timeLimit: 24,
  },
  {
    id: "daily_combo_master",
    title: "Combo Master",
    description: "Chain together 3 consecutive wins without losing. Rhythm and momentum are weapons too.",
    category: "daily",
    zone: "phoenix_arena",
    requiredLevel: 8,
    prerequisites: [],
    objectives: [
      {
        id: "daily_cm_obj1",
        description: "Win 3 battles in a row",
        type: "win_streak",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 200,
      gold: 150,
    },
    repeatable: true,
    timeLimit: 24,
  },
];

// ============================================================
// NPC QUEST CHAINS (3 chains × 3 quests each)
// ============================================================

export const NPC_QUEST_CHAINS: Quest[] = [
  // ----------------------------------------------------------
  // SENSEI TANAKA chain: "The Way of the Claw"
  // ----------------------------------------------------------
  {
    id: "tanaka_01",
    title: "The Way of the Claw",
    description:
      "Sensei Tanaka begins your formal instruction. He teaches the Three Claw Principles — but you must prove you understand by winning a sparring match using only claw attacks.",
    category: "npc_chain",
    npcId: "sensei_tanaka",
    zone: "niwatori_village",
    requiredLevel: 3,
    prerequisites: ["story_02"],
    objectives: [
      {
        id: "tanaka_01_obj1",
        description: "Listen to Sensei Tanaka's lesson",
        type: "talk_to_npc",
        targetId: "sensei_tanaka",
        targetCount: 1,
      },
      {
        id: "tanaka_01_obj2",
        description: "Win 3 battles using attack_claw actions",
        type: "use_skill",
        targetId: "attack_claw",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 300,
      gold: 150,
      items: ["basic_footwork_scroll"],
      unlocks: ["tanaka_02"],
    },
    repeatable: false,
    lore: "The claw is the oldest weapon. Tanaka says any rooster with claws is already halfway to mastery.",
  },
  {
    id: "tanaka_02",
    title: "Patience of the Tiger",
    description:
      "Tanaka's second teaching: the greatest warriors wait for their moment. Win 5 battles where you scored a counter-attack. Let the enemy come to you.",
    category: "npc_chain",
    npcId: "sensei_tanaka",
    zone: "niwatori_village",
    requiredLevel: 8,
    prerequisites: ["tanaka_01"],
    objectives: [
      {
        id: "tanaka_02_obj1",
        description: "Win 5 battles using counter attacks",
        type: "use_skill",
        targetId: "counter",
        targetCount: 5,
      },
      {
        id: "tanaka_02_obj2",
        description: "Complete 3 training sessions with Tanaka",
        type: "train_stat",
        targetId: "sensei_tanaka",
        targetCount: 3,
      },
    ],
    rewards: {
      xp: 600,
      gold: 300,
      items: ["strength_drill"],
      badge: "patient_tiger",
      unlocks: ["tanaka_03"],
    },
    repeatable: false,
    lore: "The tiger does not chase. The tiger arrives.",
  },
  {
    id: "tanaka_03",
    title: "Spirit of the Phoenix",
    description:
      "Tanaka's final lesson reveals the Phoenix Form — an ancient combat style passed down from the very first rooster warrior. Win 10 battles and return to him for the graduation ceremony.",
    category: "npc_chain",
    npcId: "sensei_tanaka",
    zone: "niwatori_village",
    requiredLevel: 20,
    prerequisites: ["tanaka_02"],
    objectives: [
      {
        id: "tanaka_03_obj1",
        description: "Win 10 battles with any technique",
        type: "win_battles",
        targetCount: 10,
      },
      {
        id: "tanaka_03_obj2",
        description: "Return to Sensei Tanaka for graduation",
        type: "talk_to_npc",
        targetId: "sensei_tanaka",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 2000,
      gold: 1000,
      u2coin: 20,
      items: ["secret_technique_scroll", "tanaka_badge"],
      badge: "tanaka_graduate",
      title: "Tanaka's Student",
    },
    repeatable: false,
    lore: "Tanaka ties his own training ribbon around your rooster's leg. He says nothing. He does not need to.",
  },

  // ----------------------------------------------------------
  // MASTER KANG chain: "Apprentice Smith"
  // ----------------------------------------------------------
  {
    id: "kang_01",
    title: "Apprentice Smith",
    description:
      "Master Kang has decided to teach you the basics of spur-craft. First lesson: gather materials. Collect iron ore by winning battles near the Bamboo Forge.",
    category: "npc_chain",
    npcId: "master_kang",
    zone: "bamboo_forge",
    requiredLevel: 5,
    prerequisites: ["story_04"],
    objectives: [
      {
        id: "kang_01_obj1",
        description: "Win 3 battles near Bamboo Forge",
        type: "win_battles",
        targetCount: 3,
      },
      {
        id: "kang_01_obj2",
        description: "Talk to Master Kang about spur materials",
        type: "talk_to_npc",
        targetId: "master_kang",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 400,
      gold: 200,
      items: ["bamboo_reinforced_spur"],
      unlocks: ["kang_02"],
    },
    repeatable: false,
    lore: "Kang says collecting materials is half the craft. The other half is patience. And the third half is fire.",
  },
  {
    id: "kang_02",
    title: "Forging Legends",
    description:
      "Kang teaches you that the best spurs are forged under pressure. Win 8 battles with bamboo-reinforced spurs to stress-test the design.",
    category: "npc_chain",
    npcId: "master_kang",
    zone: "bamboo_forge",
    requiredLevel: 12,
    prerequisites: ["kang_01"],
    objectives: [
      {
        id: "kang_02_obj1",
        description: "Win 8 battles with bamboo-reinforced spur equipped",
        type: "win_battles",
        targetCount: 8,
      },
      {
        id: "kang_02_obj2",
        description: "Return to Kang with battle results",
        type: "talk_to_npc",
        targetId: "master_kang",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 1000,
      gold: 500,
      items: ["tempered_steel_spur"],
      badge: "forge_tested",
      unlocks: ["kang_03"],
    },
    repeatable: false,
    lore: "Every spur Kang makes is numbered. Number 1 was forged forty-three years ago. He still has it.",
  },
  {
    id: "kang_03",
    title: "Dragon Steel",
    description:
      "The final lesson from Master Kang. He reveals the Dragon Steel technique — a lost forging method. Earn it by defeating 5 opponents in a single day without losing.",
    category: "npc_chain",
    npcId: "master_kang",
    zone: "bamboo_forge",
    requiredLevel: 25,
    prerequisites: ["kang_02"],
    objectives: [
      {
        id: "kang_03_obj1",
        description: "Win 5 battles in a single day without losing",
        type: "win_streak",
        targetCount: 5,
      },
      {
        id: "kang_03_obj2",
        description: "Return to Kang for the Dragon Steel ceremony",
        type: "talk_to_npc",
        targetId: "master_kang",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 3000,
      gold: 1500,
      u2coin: 30,
      items: ["kang_apprentice_hammer"],
      badge: "dragon_smith",
      title: "Kang's Apprentice",
    },
    repeatable: false,
    lore: "Kang hands you the hammer without ceremony. Then he goes back to work. That is the highest compliment he knows.",
  },

  // ----------------------------------------------------------
  // SAGE RYUU chain: "Scroll of Shadows"
  // ----------------------------------------------------------
  {
    id: "ryuu_01",
    title: "Scroll of Shadows",
    description:
      "Sage Ryuu tests your willingness to enter true darkness. Retrieve the Scroll of First Shadows from the temple's inner chamber by completing a set of riddle battles.",
    category: "npc_chain",
    npcId: "sage_ryuu",
    zone: "shadow_temple",
    requiredLevel: 15,
    prerequisites: ["story_08"],
    objectives: [
      {
        id: "ryuu_01_obj1",
        description: "Win 4 battles inside the Shadow Temple zone",
        type: "win_battles",
        targetCount: 4,
      },
      {
        id: "ryuu_01_obj2",
        description: "Speak to Sage Ryuu about the scroll",
        type: "talk_to_npc",
        targetId: "sage_ryuu",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 800,
      gold: 400,
      items: ["counter_curse_scroll"],
      unlocks: ["ryuu_02"],
    },
    repeatable: false,
    lore: "The scroll has been in the temple longer than anyone alive. Some pages are written in a language even Ryuu cannot read.",
  },
  {
    id: "ryuu_02",
    title: "Third Eye",
    description:
      "Sage Ryuu has opened the scroll and can now teach you the Third Eye technique — the ability to see an opponent's next move. Use dodge and counter skills in 6 victories.",
    category: "npc_chain",
    npcId: "sage_ryuu",
    zone: "shadow_temple",
    requiredLevel: 22,
    prerequisites: ["ryuu_01"],
    objectives: [
      {
        id: "ryuu_02_obj1",
        description: "Win 6 battles using dodge and counter techniques",
        type: "use_skill",
        targetId: "dodge",
        targetCount: 6,
      },
      {
        id: "ryuu_02_obj2",
        description: "Consult Ryuu about the Third Eye",
        type: "talk_to_npc",
        targetId: "sage_ryuu",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 1500,
      gold: 750,
      items: ["dark_focus_crystal"],
      badge: "third_eye",
      unlocks: ["ryuu_03"],
    },
    repeatable: false,
    lore: "Ryuu says the Third Eye does not see the future. It sees the truth of the present moment, which most choose to ignore.",
  },
  {
    id: "ryuu_03",
    title: "Dragon Communion",
    description:
      "The final teaching of Sage Ryuu. The bound dragon in the temple stirs — and Ryuu asks you to commune with it. If it accepts you, the dragon's power becomes yours. This requires winning 15 battles within the shadow zone.",
    category: "npc_chain",
    npcId: "sage_ryuu",
    zone: "shadow_temple",
    requiredLevel: 35,
    prerequisites: ["ryuu_02"],
    objectives: [
      {
        id: "ryuu_03_obj1",
        description: "Win 15 battles in the shadow zone",
        type: "win_battles",
        targetCount: 15,
      },
      {
        id: "ryuu_03_obj2",
        description: "Return to Ryuu for the communion ritual",
        type: "talk_to_npc",
        targetId: "sage_ryuu",
        targetCount: 1,
      },
    ],
    rewards: {
      xp: 5000,
      gold: 2500,
      u2coin: 50,
      items: ["ryuu_seal_technique", "dragon_warden_insignia"],
      badge: "dragon_communed",
      title: "Dragon Warden",
    },
    repeatable: false,
    lore: "The dragon's eye opens. It looks at your rooster for a long time. Then it blinks once, slowly. Ryuu exhales for the first time in what feels like hours.",
  },
];

// ============================================================
// LOOKUP HELPERS
// ============================================================

export function getAllQuests(): Quest[] {
  return [...STORY_QUESTS, ...DAILY_QUEST_POOL, ...NPC_QUEST_CHAINS];
}

export function getQuestById(id: string): Quest | undefined {
  return getAllQuests().find((q) => q.id === id);
}

/**
 * Deterministically picks 3 quests from the daily pool.
 * Uses the current UTC date as seed so all players see the same 3 dailies.
 */
export function getDailyQuests(): Quest[] {
  const today = new Date();
  // Seed: YYYYMMDD as integer
  const seed = today.getUTCFullYear() * 10000 + (today.getUTCMonth() + 1) * 100 + today.getUTCDate();

  // Simple seeded shuffle (Fisher-Yates with LCG)
  const pool = [...DAILY_QUEST_POOL];
  let state = seed;

  function lcg(): number {
    // LCG parameters from Numerical Recipes
    state = (state * 1664525 + 1013904223) & 0x7fffffff;
    return state / 0x7fffffff;
  }

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(lcg() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }

  return pool.slice(0, 3);
}
