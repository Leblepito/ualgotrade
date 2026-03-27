/** All Rooster Arena types — single source of truth */

export type PatternType = "solid" | "striped" | "spotted" | "flame" | "ice" | "shadow";
export type SizeType = "small" | "medium" | "large";
export type MoveType = "peck" | "wing_strike" | "heavy_kick" | "dodge" | "taunt" | "fury";
export type BuffType = "taunted" | "dodging" | "enraged";
export type DifficultyType = "easy" | "normal" | "hard";
export type BattleStatus = "fighting" | "player_won" | "opponent_won";
export type EvolutionStage = "base" | "evolved" | "legendary";

export interface RoosterStats {
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  stamina: number;
  maxStamina: number;
}

export interface RoosterStyle {
  /** Hex string, e.g. "#cc3300" */
  bodyColor: string;
  combColor: string;
  tailColor: string;
  eyeColor: string;
  pattern: PatternType;
  size: SizeType;
}

export interface Rooster {
  id: string;
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  wins: number;
  losses: number;
  stats: RoosterStats;
  style: RoosterStyle;
  powerRating: number;
  createdAt: number;
  meshyTaskId?: string;
  meshyPreviewTaskId?: string;
  thumbnailUrl?: string;
  modelUrl?: string;
  /** Meshy 3-day retention deadline, epoch ms */
  thumbnailExpiry?: number;
}

export interface MoveDefinition {
  type: MoveType;
  label: string;
  /** Educational trading term paired with this move */
  tradingTerm: string;
  /** Attack multiplier — 0 means no damage */
  damage: number;
  staminaCost: number;
  /** Turn-based cooldown (0 = ready next turn) */
  cooldownTurns: number;
  /** 0–1 hit probability */
  accuracy: number;
  description: string;
  /** Emoji icon */
  icon: string;
}

export interface ActiveBuff {
  type: BuffType;
  turnsRemaining: number;
}

export interface BattleFighter {
  rooster: Rooster;
  currentHp: number;
  currentStamina: number;
  buffs: ActiveBuff[];
  /** move → remaining turns until usable (0 = ready) */
  cooldowns: Record<MoveType, number>;
  comboCount: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  criticalHits: number;
  biggestHit: number;
}

export interface BattleEvent {
  turn: number;
  timestamp: number;
  actor: "player" | "opponent";
  type:
    | "attack"
    | "miss"
    | "critical"
    | "dodge_success"
    | "taunt_applied"
    | "buff_expired"
    | "ko"
    | "stamina_depleted"
    | "auto_rest"
    | "combo";
  move?: MoveType;
  damage?: number;
  message: string;
  comboCount?: number;
}

export interface BattleState {
  player: BattleFighter;
  opponent: BattleFighter;
  turn: number;
  events: BattleEvent[];
  status: BattleStatus;
  difficulty: DifficultyType;
  betAmount: number;
}

export interface BattleResult {
  won: boolean;
  xpEarned: number;
  coinsEarned: number;
  turnsPlayed: number;
  /** Full event log for replay / share */
  replayData: BattleEvent[];
  stats: {
    damageDealt: number;
    damageTaken: number;
    criticalHits: number;
    biggestHit: number;
    comboMax: number;
  };
}

export interface RoosterStorage {
  saveRooster(rooster: Rooster): void;
  loadRoosters(): Rooster[];
  deleteRooster(id: string): void;
  getActiveRoosterId(): string | null;
  setActiveRoosterId(id: string): void;
}
