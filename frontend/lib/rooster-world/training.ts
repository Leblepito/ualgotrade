// ============================================================
// ROOSTER WORLD — TRAINING MINI-GAME CONFIGS
// 4 training types, each targeting a different stat
// NPC trainers are cross-referenced with npcs.ts
// ============================================================

export type TrainingGameType = "tap_targets" | "dodge" | "timing_bar" | "memory_pattern";

export interface TrainingDifficulty {
  easy: number;
  medium: number;
  hard: number;
}

export interface TrainingDailyLimit {
  free: number;
  pro: number;
}

export interface TrainingConfig {
  id: string;
  stat: string;
  name: string;
  description: string;
  instructions: string;
  npcId: string;
  zone: string;
  duration: number; // seconds
  difficulty: TrainingDifficulty;
  dailyLimit: TrainingDailyLimit;
  xpReward: number;
  gameType: TrainingGameType;
}

// ============================================================
// TRAINING DEFINITIONS
// ============================================================

const STR_TRAINING: TrainingConfig = {
  id: "str_training",
  stat: "str",
  name: "Power Strike",
  description:
    "Sharpen your striking instincts at Sensei Tanaka's Sakura Dojo. Tap glowing targets in rapid succession to build raw power.",
  instructions:
    "Targets appear across the screen. Tap or click each one before it disappears. Miss three in a row and the session ends early. The faster you tap, the higher your score.",
  npcId: "sensei_tanaka",
  zone: "niwatori_village",
  duration: 30,
  difficulty: { easy: 1, medium: 2, hard: 3 },
  dailyLimit: { free: 3, pro: 10 },
  xpReward: 25,
  gameType: "tap_targets",
};

const AGI_TRAINING: TrainingConfig = {
  id: "agi_training",
  stat: "agi",
  name: "Shadow Dodge",
  description:
    "Train your evasion instincts under Sensei Tanaka's watchful eye. Move through a gauntlet of incoming projectiles without getting hit.",
  instructions:
    "Projectiles fly in from the sides. Use arrow keys or swipe to dodge left and right. Your rooster automatically dodges — time your moves to avoid each wave. Perfect dodges give bonus score.",
  npcId: "sensei_tanaka",
  zone: "niwatori_village",
  duration: 30,
  difficulty: { easy: 1, medium: 2, hard: 3 },
  dailyLimit: { free: 3, pro: 10 },
  xpReward: 25,
  gameType: "dodge",
};

const DEF_TRAINING: TrainingConfig = {
  id: "def_training",
  stat: "def",
  name: "Iron Guard",
  description:
    "Master Kang's forge discipline teaches patience and timing. Block incoming blows by pressing at exactly the right moment.",
  instructions:
    "A power bar fills and empties rapidly. Press or click when the bar is in the highlighted zone to execute a perfect guard. A perfect guard gives double stat gain. Miss the zone and you take a penalty. The zone shrinks as difficulty increases.",
  npcId: "master_kang",
  zone: "bamboo_forge",
  duration: 30,
  difficulty: { easy: 1, medium: 2, hard: 3 },
  dailyLimit: { free: 3, pro: 10 },
  xpReward: 25,
  gameType: "timing_bar",
};

const WIS_TRAINING: TrainingConfig = {
  id: "wis_training",
  stat: "wis",
  name: "Mind Pattern",
  description:
    "Sage Ryuu tests your mind at the Shadow Temple. Memorize sequences of symbols and reproduce them under pressure.",
  instructions:
    "A sequence of symbols lights up in order. Watch carefully — then repeat the pattern by selecting the same symbols in the same order. Each successful round adds one more symbol. Fail and you reset. Your longest streak determines your stat gain.",
  npcId: "sage_ryuu",
  zone: "shadow_temple",
  duration: 30,
  difficulty: { easy: 1, medium: 2, hard: 3 },
  dailyLimit: { free: 3, pro: 10 },
  xpReward: 30,
  gameType: "memory_pattern",
};

// ============================================================
// EXPORTS
// ============================================================

export const TRAININGS: TrainingConfig[] = [
  STR_TRAINING,
  AGI_TRAINING,
  DEF_TRAINING,
  WIS_TRAINING,
];

export function getTrainingById(id: string): TrainingConfig | undefined {
  return TRAININGS.find((t) => t.id === id);
}

export function getTrainingsByStat(stat: string): TrainingConfig[] {
  return TRAININGS.filter((t) => t.stat === stat);
}

export function getTrainingsByZone(zone: string): TrainingConfig[] {
  return TRAININGS.filter((t) => t.zone === zone);
}

// -------------------------------------------------------
// Display helpers
// -------------------------------------------------------

export const GAME_TYPE_LABELS: Record<TrainingGameType, string> = {
  tap_targets: "Tap Targets",
  dodge: "Dodge",
  timing_bar: "Timing Bar",
  memory_pattern: "Memory Pattern",
};

export const GAME_TYPE_DESCRIPTIONS: Record<TrainingGameType, string> = {
  tap_targets: "Tap or click targets before they disappear.",
  dodge: "Evade incoming projectiles with precise timing.",
  timing_bar: "Hit the perfect zone on a moving power bar.",
  memory_pattern: "Memorize and reproduce sequences of symbols.",
};

export const STAT_LABELS: Record<string, string> = {
  str: "Strength",
  def: "Defense",
  agi: "Agility",
  wis: "Wisdom",
  cha: "Charm",
  crit: "Critical",
  hp: "Vitality",
  sta: "Stamina",
};
