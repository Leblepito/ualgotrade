// ============================================================
// ROOSTER WORLD — TURN-BASED PvP COMBAT ENGINE
// Full state machine for arena combat: select → animate → result → gameover
// Distinct from battle-engine.ts (legacy simulation). This drives UI-driven PvP.
// ============================================================

import type { RoosterCharacterFull, RoosterFullStats } from "./types";
import { getSkillById, type Skill } from "./skills";
import type { ItemDef } from "./items";

// ============================================================
// CORE TYPES
// ============================================================

export type ActionType = "attack" | "defend" | "skill" | "dodge";

export interface BattleAction {
  type: ActionType;
  /** Only present when type === "skill". Must be in fighter's unlocked skills. */
  skillId?: string;
}

export interface Buff {
  id: string;
  name: string;
  /** Which stat to affect: "str" | "def" | "agi" | "crit" | etc. */
  stat: string;
  /** Additive value applied to the stat. Can be negative (debuff). */
  value: number;
  turnsLeft: number;
}

export interface StatusEffect {
  id: string;
  name: string;
  type: "burn" | "stun" | "slow" | "poison";
  /** HP lost at the start of the affected fighter's turn. 0 for non-damage effects. */
  damagePerTurn: number;
  turnsLeft: number;
}

export interface BattleLogEntry {
  turn: number;
  actor: "player" | "opponent";
  action: string;
  damage?: number;
  heal?: number;
  message: string;
  isCrit?: boolean;
}

export interface FighterState {
  name: string;
  breed: string;
  level: number;
  // HP
  maxHp: number;
  currentHp: number;
  // Stamina
  maxSta: number;
  currentSta: number;
  // Base combat stats (from character sheet + equipment)
  str: number;
  def: number;
  agi: number;
  wis: number;
  crit: number; // crit chance percent (0–100 scale, e.g. 15 = 15%)
  // State
  buffs: Buff[];
  statusEffects: StatusEffect[];
  lastAction: BattleAction | null;
  consecutiveHits: number;
  // Progression
  skills: string[]; // unlocked skill IDs
  equipment: Record<string, number>; // stat name → bonus value
}

export interface PvpBattleState {
  turn: number;
  phase: "select" | "animate" | "result" | "gameover";
  player: FighterState;
  opponent: FighterState;
  log: BattleLogEntry[];
  /** Countdown timer for action selection (seconds). 0 = no timer. */
  timer: number;
  comboCounter: { player: number; opponent: number };
  winner: "player" | "opponent" | null;
}

// ============================================================
// STAMINA COSTS
// ============================================================

const STA_COST: Record<ActionType, number> = {
  attack: 10,
  defend: 5,
  skill: 20, // base; some skills override
  dodge: 8,
};

const DEFEND_STA_REGEN = 3;

// ============================================================
// DAMAGE RESULT
// ============================================================

export interface DamageResult {
  damage: number;
  isCrit: boolean;
  isDodged: boolean;
  message: string;
}

// ============================================================
// FIGHTER FACTORY
// ============================================================

/**
 * Build a FighterState from a full character sheet + equipped items + unlocked skill IDs.
 * Equipment bonuses are summed into a flat Record<stat, bonus>.
 * HP = 100 + vitality*12 + level*2
 * STA = 80 + wisdom*4 + level
 */
export function createFighterState(
  character: RoosterCharacterFull,
  equippedItems: ItemDef[],
  unlockedSkills: string[]
): FighterState {
  // Flatten equipment stat bonuses
  const equipBonus: Record<string, number> = {};
  for (const item of equippedItems) {
    for (const [stat, val] of Object.entries(item.statBonus)) {
      equipBonus[stat] = (equipBonus[stat] ?? 0) + (val as number);
    }
  }

  const baseStats: RoosterFullStats = character.stats;
  const level = character.level;

  // Derived HP — GDD formula: VIT × 3 + STR + 100
  // baseStats.hp is the breed's VIT pool, baseStats.str is strength
  const maxHp = baseStats.hp * 3 + baseStats.str + 100;
  const maxSta = 80 + baseStats.sta + baseStats.wis * 4 + level;

  // Effective combat stats (base + equipment)
  const str = baseStats.str + (equipBonus["str"] ?? 0);
  const def = baseStats.def + (equipBonus["def"] ?? 0);
  const agi = baseStats.agi + (equipBonus["agi"] ?? 0);
  const wis = baseStats.wis + (equipBonus["wis"] ?? 0);
  const crit = Math.min(60, baseStats.crit + (equipBonus["crit"] ?? 0)); // cap at 60%

  return {
    name: character.name,
    breed: character.breedId,
    level,
    maxHp,
    currentHp: maxHp,
    maxSta,
    currentSta: maxSta,
    str,
    def,
    agi,
    wis,
    crit,
    buffs: [],
    statusEffects: [],
    lastAction: null,
    consecutiveHits: 0,
    skills: unlockedSkills,
    equipment: equipBonus,
  };
}

// ============================================================
// DAMAGE CALCULATION
// ============================================================

/**
 * Compute damage for one action.
 *
 * Formula:
 *   baseDmg = attacker.str * (1 + equip_str_bonus/100) - defender.def * 0.5
 *   After active buff adjustments (str/def buffs).
 *   Crit:  Math.random() < crit/100 → dmg * 1.5
 *   Dodge: Math.random() < agi/(agi + attacker.agi) → 0 damage
 *   Min damage (non-dodged): 1
 */
export function calculateDamage(
  attacker: FighterState,
  defender: FighterState,
  action: BattleAction
): DamageResult {
  // Gather effective stats considering active buffs
  const aStr = effectiveStat(attacker, "str");
  const dDef = effectiveStat(defender, "def");
  const aAgi = effectiveStat(attacker, "agi");
  const dAgi = effectiveStat(defender, "agi");
  const aCrit = effectiveStat(attacker, "crit");

  // Stun prevents action (handled in resolveActions, but guard here too)
  const isStunned = defender.statusEffects.some((s) => s.type === "stun");

  // Dodge check — stun negates dodge
  const dodgeChance = isStunned ? 0 : dAgi / (dAgi + aAgi + 1);
  const isDodged = Math.random() < dodgeChance;
  if (isDodged) {
    return {
      damage: 0,
      isCrit: false,
      isDodged: true,
      message: `${defender.name} dodged the attack!`,
    };
  }

  // Skill bonus damage multiplier
  let skillMultiplier = 1.0;
  let skillFlatBonus = 0;
  if (action.type === "skill" && action.skillId) {
    const skill = getSkillById(action.skillId);
    if (skill) {
      skillMultiplier = 1.2 + (skill.tier ?? 1) * 0.1;
      skillFlatBonus = skill.damage ?? 0;
    }
  }

  // Base damage
  const equipStrBonus = attacker.equipment["str"] ?? 0;
  let baseDmg = aStr * (1 + equipStrBonus / 100) - dDef * 0.5;
  baseDmg = Math.max(1, baseDmg) * skillMultiplier + skillFlatBonus;

  // Randomize ±15%
  const variance = 1 + (Math.random() * 0.3 - 0.15);
  let damage = baseDmg * variance;

  // Crit check
  const isCrit = Math.random() < aCrit / 100;
  if (isCrit) damage *= 1.5;

  // Ensure minimum
  damage = Math.max(1, Math.round(damage));

  const message = isCrit
    ? `CRITICAL HIT! ${attacker.name} deals ${damage} damage!`
    : `${attacker.name} deals ${damage} damage.`;

  return { damage, isCrit, isDodged: false, message };
}

// ============================================================
// ROCK-PAPER-SCISSORS RESOLUTION TABLE
// ============================================================
//
// Attack  > Dodge  (1.3x multiplier, dodge fails)
// Dodge   > Skill  (skill wasted / action consumed, no damage dealt)
// Skill   > Defend (bypasses defend damage reduction)
// Defend  > Attack (60% damage reduction + 30% counter chance)

export interface ActionResolution {
  /** Multiplier applied to player damage this turn (before crit/dodge). */
  playerDmgMult: number;
  /** Multiplier applied to opponent damage this turn. */
  opponentDmgMult: number;
  /** If true, player skill is nullified (dodge beats skill). */
  playerSkillWasted: boolean;
  /** If true, opponent skill is nullified. */
  opponentSkillWasted: boolean;
  /** If true, player defends opponent attack (damage halved). */
  playerDefending: boolean;
  /** If true, opponent defends player attack. */
  opponentDefending: boolean;
  /** Interaction note for the log. */
  interactionNote: string;
}

function resolveRPS(
  pAction: BattleAction,
  oAction: BattleAction
): ActionResolution {
  const res: ActionResolution = {
    playerDmgMult: 1,
    opponentDmgMult: 1,
    playerSkillWasted: false,
    opponentSkillWasted: false,
    playerDefending: false,
    opponentDefending: false,
    interactionNote: "",
  };

  const p = pAction.type;
  const o = oAction.type;

  // Defend beats Attack
  if (p === "defend" && o === "attack") {
    res.playerDefending = true;
    res.opponentDmgMult = 0.4; // 60% reduction
    res.interactionNote = "Player defended! Damage reduced by 60%.";
  } else if (o === "defend" && p === "attack") {
    res.opponentDefending = true;
    res.playerDmgMult = 0.4;
    res.interactionNote = "Opponent defended! Damage reduced by 60%.";
  }

  // Attack beats Dodge (dodge fails, attacker gets +1.3x)
  if (p === "attack" && o === "dodge") {
    res.playerDmgMult = Math.max(res.playerDmgMult, 1.3);
    res.interactionNote = "Opponent's dodge countered by aggressive attack!";
  } else if (o === "attack" && p === "dodge") {
    res.opponentDmgMult = Math.max(res.opponentDmgMult, 1.3);
    res.interactionNote = "Player's dodge countered by aggressive attack!";
  }

  // Dodge beats Skill (skill wasted)
  if (p === "dodge" && o === "skill") {
    res.opponentSkillWasted = true;
    res.interactionNote = "Player dodged opponent's skill! Skill wasted.";
  } else if (o === "dodge" && p === "skill") {
    res.playerSkillWasted = true;
    res.interactionNote = "Opponent dodged player's skill! Skill wasted.";
  }

  // Skill beats Defend (bypasses reduction)
  if (p === "skill" && o === "defend") {
    res.opponentDefending = false; // override defend reduction
    res.playerDmgMult = Math.max(res.playerDmgMult, 1.15);
    res.interactionNote = "Player's skill bypasses opponent's defense!";
  } else if (o === "skill" && p === "defend") {
    res.playerDefending = false;
    res.opponentDmgMult = Math.max(res.opponentDmgMult, 1.15);
    res.interactionNote = "Opponent's skill bypasses player's defense!";
  }

  return res;
}

// ============================================================
// BUFF / STATUS EFFECT TICK
// ============================================================

/**
 * Tick all buffs and status effects for a fighter.
 * Decrements turnsLeft; removes expired entries.
 * Returns HP damage taken from burn/poison (applied by caller).
 */
export function applyBuffs(fighter: FighterState): {
  fighter: FighterState;
  dotDamage: number;
} {
  let dotDamage = 0;

  // Tick status effects — burn/poison deal damage
  const updatedEffects: StatusEffect[] = [];
  for (const effect of fighter.statusEffects) {
    const remaining = effect.turnsLeft - 1;
    if (effect.damagePerTurn > 0) {
      dotDamage += effect.damagePerTurn;
    }
    if (remaining > 0) {
      updatedEffects.push({ ...effect, turnsLeft: remaining });
    }
  }

  // Tick buffs
  const updatedBuffs = fighter.buffs
    .map((b) => ({ ...b, turnsLeft: b.turnsLeft - 1 }))
    .filter((b) => b.turnsLeft > 0);

  return {
    fighter: {
      ...fighter,
      statusEffects: updatedEffects,
      buffs: updatedBuffs,
      currentHp: Math.max(0, fighter.currentHp - dotDamage),
    },
    dotDamage,
  };
}

// ============================================================
// EFFECTIVE STAT (with buffs)
// ============================================================

function effectiveStat(fighter: FighterState, stat: string): number {
  const base = fighter[stat as keyof FighterState] as number;
  const buffTotal = fighter.buffs
    .filter((b) => b.stat === stat)
    .reduce((sum, b) => sum + b.value, 0);
  return Math.max(0, base + buffTotal);
}

// ============================================================
// COMBO CHECK
// ============================================================

/**
 * Returns true when consecutiveHits reaches a combo threshold.
 * Thresholds: 3, 6, 9...
 * At combo, caller should apply +50% damage and log a combo entry.
 */
export function checkCombo(consecutiveHits: number): boolean {
  return consecutiveHits > 0 && consecutiveHits % 3 === 0;
}

// ============================================================
// SKILL EFFECTS — apply side-effects from active skills
// ============================================================

interface SkillApplicationResult {
  updatedFighter: FighterState;
  updatedOpponent: FighterState;
  logMessage: string;
  healAmount: number;
}

function applySkillEffects(
  skill: Skill,
  user: FighterState,
  opponent: FighterState
): SkillApplicationResult {
  let updatedFighter = { ...user };
  let updatedOpponent = { ...opponent };
  let logMessage = `${user.name} used ${skill.name}!`;
  let healAmount = 0;

  // Buff-applying skills
  if (skill.stats) {
    const newBuffs: Buff[] = [];
    for (const [stat, val] of Object.entries(skill.stats)) {
      if (typeof val === "number" && val > 0) {
        newBuffs.push({
          id: `${skill.id}_${stat}_${Date.now()}`,
          name: `${skill.name} (${stat})`,
          stat,
          value: val,
          turnsLeft: skill.duration ? Math.ceil(skill.duration / 3) + 1 : 3,
        });
      }
    }
    if (newBuffs.length > 0) {
      updatedFighter = {
        ...updatedFighter,
        buffs: [...updatedFighter.buffs, ...newBuffs],
      };
      logMessage += ` Gained stat buffs.`;
    }
  }

  // Healing skills (phoenix path: healing_flame, benediction)
  if (
    skill.id === "healing_flame" ||
    skill.id === "benediction" ||
    skill.id === "fortify"
  ) {
    const restoreAmount =
      skill.id === "benediction"
        ? updatedFighter.maxHp
        : Math.round(updatedFighter.maxHp * 0.2);
    healAmount = restoreAmount;
    updatedFighter = {
      ...updatedFighter,
      currentHp: Math.min(updatedFighter.maxHp, updatedFighter.currentHp + restoreAmount),
      // Remove one status effect for healing_flame
      statusEffects:
        skill.id === "healing_flame" && updatedFighter.statusEffects.length > 0
          ? updatedFighter.statusEffects.slice(1)
          : updatedFighter.statusEffects.length === 0
          ? []
          : [],
    };
    logMessage += ` Restored ${restoreAmount} HP.`;
  }

  // Burn-applying skills (dragon_breath, phoenix_fire)
  if (skill.id === "dragon_breath" || skill.id === "phoenix_fire") {
    const burnEffect: StatusEffect = {
      id: `burn_${Date.now()}`,
      name: "Burn",
      type: "burn",
      damagePerTurn: Math.round(updatedFighter.str * 0.25),
      turnsLeft: 3,
    };
    updatedOpponent = {
      ...updatedOpponent,
      statusEffects: [...updatedOpponent.statusEffects, burnEffect],
    };
    logMessage += ` ${opponent.name} is burning!`;
  }

  // Stun-applying skills (earth_shatter)
  if (skill.id === "earth_shatter") {
    const stunEffect: StatusEffect = {
      id: `stun_${Date.now()}`,
      name: "Stun",
      type: "stun",
      damagePerTurn: 0,
      turnsLeft: 2,
    };
    updatedOpponent = {
      ...updatedOpponent,
      statusEffects: [...updatedOpponent.statusEffects, stunEffect],
    };
    logMessage += ` ${opponent.name} is stunned!`;
  }

  // Slow-applying skills (war_cry)
  if (skill.id === "war_cry") {
    const slowEffect: StatusEffect = {
      id: `slow_${Date.now()}`,
      name: "Slow",
      type: "slow",
      damagePerTurn: 0,
      turnsLeft: 3,
    };
    updatedOpponent = {
      ...updatedOpponent,
      statusEffects: [...updatedOpponent.statusEffects, slowEffect],
    };
    logMessage += ` ${opponent.name} is slowed!`;
  }

  return { updatedFighter, updatedOpponent, logMessage, healAmount };
}

// ============================================================
// STAMINA MANAGEMENT
// ============================================================

function spendStamina(fighter: FighterState, action: BattleAction): FighterState {
  let cost = STA_COST[action.type];

  if (action.type === "skill" && action.skillId) {
    const skill = getSkillById(action.skillId);
    if (skill) {
      // Scale cost with tier
      cost = 15 + (skill.tier ?? 1) * 5;
    }
  }

  // Defend also regens some STA
  const regen = action.type === "defend" ? DEFEND_STA_REGEN : 0;
  const newSta = Math.max(0, Math.min(fighter.maxSta, fighter.currentSta - cost + regen));
  return { ...fighter, currentSta: newSta };
}

function isStunnedFighter(fighter: FighterState): boolean {
  return fighter.statusEffects.some((e) => e.type === "stun");
}

function isSlowedFighter(fighter: FighterState): boolean {
  return fighter.statusEffects.some((e) => e.type === "slow");
}

// ============================================================
// RESOLVE ACTIONS — core turn resolution
// ============================================================

/**
 * Processes one full turn of PvP combat.
 *
 * Order of operations:
 * 1. Stun check — stunned fighters are forced to defend
 * 2. STA gate — fighters with 0 STA are forced to defend
 * 3. RPS resolution (rock-paper-scissors interaction layer)
 * 4. Status effect tick (burn/poison DoT applied)
 * 5. Player attacks opponent (if not skill-wasted)
 * 6. Opponent attacks player (if not skill-wasted)
 * 7. Combo check and bonus damage
 * 8. Apply skill side-effects (buffs/debuffs/heals)
 * 9. STA spend
 * 10. GameOver check
 *
 * Returns a new immutable PvpBattleState.
 */
export function resolveActions(
  playerAction: BattleAction,
  opponentAction: BattleAction,
  state: PvpBattleState
): PvpBattleState {
  const turn = state.turn + 1;
  const log: BattleLogEntry[] = [...state.log];

  // Deep-copy fighters
  let player = { ...state.player, buffs: [...state.player.buffs], statusEffects: [...state.player.statusEffects] };
  let opponent = { ...state.opponent, buffs: [...state.opponent.buffs], statusEffects: [...state.opponent.statusEffects] };

  // --- 1. Stun / STA gate ---
  if (isStunnedFighter(player)) {
    playerAction = { type: "defend" };
    log.push({ turn, actor: "player", action: "defend", message: `${player.name} is stunned and can only defend!` });
  }
  if (isStunnedFighter(opponent)) {
    opponentAction = { type: "defend" };
    log.push({ turn, actor: "opponent", action: "defend", message: `${opponent.name} is stunned and can only defend!` });
  }
  if (player.currentSta <= 0) {
    playerAction = { type: "defend" };
  }
  if (opponent.currentSta <= 0) {
    opponentAction = { type: "defend" };
  }

  // --- 2. Status effect tick (DoT) ---
  const playerTick = applyBuffs(player);
  player = playerTick.fighter;
  if (playerTick.dotDamage > 0) {
    log.push({
      turn,
      actor: "player",
      action: "status",
      damage: playerTick.dotDamage,
      message: `${player.name} takes ${playerTick.dotDamage} damage from status effects.`,
    });
  }

  const opponentTick = applyBuffs(opponent);
  opponent = opponentTick.fighter;
  if (opponentTick.dotDamage > 0) {
    log.push({
      turn,
      actor: "opponent",
      action: "status",
      damage: opponentTick.dotDamage,
      message: `${opponent.name} takes ${opponentTick.dotDamage} damage from status effects.`,
    });
  }

  // Early gameover from DoT
  if (player.currentHp <= 0 || opponent.currentHp <= 0) {
    const winner = opponent.currentHp > 0 ? "opponent" : "player";
    return {
      ...state,
      turn,
      phase: "gameover",
      player,
      opponent,
      log,
      winner,
      comboCounter: state.comboCounter,
    };
  }

  // --- 3. RPS resolution ---
  const rps = resolveRPS(playerAction, opponentAction);
  if (rps.interactionNote) {
    log.push({ turn, actor: "player", action: "interaction", message: rps.interactionNote });
  }

  // --- 4. Agi check for slow (slowed fighter acts second, opponent gets priority) ---
  // For damage purposes, slowed fighters get -20% effective damage
  const playerDmgMult = rps.playerDmgMult * (isSlowedFighter(player) ? 0.8 : 1.0);
  const opponentDmgMult = rps.opponentDmgMult * (isSlowedFighter(opponent) ? 0.8 : 1.0);

  let newPlayerCombo = state.comboCounter.player;
  let newOpponentCombo = state.comboCounter.opponent;

  // --- 5. Player action ---
  if (!rps.playerSkillWasted) {
    if (playerAction.type === "attack" || playerAction.type === "skill") {
      let dmgResult = calculateDamage(player, opponent, playerAction);

      // Apply RPS multiplier
      if (!dmgResult.isDodged) {
        dmgResult = {
          ...dmgResult,
          damage: Math.round(dmgResult.damage * playerDmgMult),
        };
      }

      // Defend counter: 30% chance opponent counters back
      if (rps.opponentDefending && !dmgResult.isDodged && Math.random() < 0.3) {
        const counterDmg = Math.round(effectiveStat(opponent, "str") * 0.4);
        player = { ...player, currentHp: Math.max(0, player.currentHp - counterDmg) };
        log.push({
          turn,
          actor: "opponent",
          action: "counter",
          damage: counterDmg,
          message: `${opponent.name} counters! ${counterDmg} damage reflected!`,
        });
      }

      // Combo bonus
      let comboBonus = 1.0;
      if (!dmgResult.isDodged) {
        newPlayerCombo += 1;
        if (checkCombo(newPlayerCombo)) {
          comboBonus = 1.5;
          log.push({
            turn,
            actor: "player",
            action: "combo",
            message: `COMBO x${Math.floor(newPlayerCombo / 3)}! ${player.name} unleashes a fury of strikes! +50% damage!`,
          });
        }
      } else {
        newPlayerCombo = 0; // break combo on miss/dodge
      }

      const finalDmg = Math.round(dmgResult.damage * comboBonus);
      opponent = {
        ...opponent,
        currentHp: Math.max(0, opponent.currentHp - finalDmg),
        consecutiveHits: dmgResult.isDodged ? 0 : opponent.consecutiveHits,
        lastAction: opponentAction,
      };

      log.push({
        turn,
        actor: "player",
        action: playerAction.type,
        damage: finalDmg,
        message: dmgResult.isDodged
          ? `${opponent.name} dodged ${player.name}'s ${playerAction.type}!`
          : dmgResult.message,
        isCrit: dmgResult.isCrit,
      });

      // Apply skill side effects
      if (playerAction.type === "skill" && playerAction.skillId) {
        const skill = getSkillById(playerAction.skillId);
        if (skill && !skill.isPassive) {
          const applied = applySkillEffects(skill, player, opponent);
          player = applied.updatedFighter;
          opponent = applied.updatedOpponent;
          if (applied.healAmount > 0) {
            log.push({
              turn,
              actor: "player",
              action: "heal",
              heal: applied.healAmount,
              message: applied.logMessage,
            });
          } else if (applied.logMessage) {
            log.push({ turn, actor: "player", action: "skill_effect", message: applied.logMessage });
          }
        }
      }
    } else if (playerAction.type === "defend") {
      log.push({ turn, actor: "player", action: "defend", message: `${player.name} takes a defensive stance.` });
    } else if (playerAction.type === "dodge") {
      log.push({ turn, actor: "player", action: "dodge", message: `${player.name} prepares to dodge!` });
    }
  } else {
    newPlayerCombo = 0;
    log.push({
      turn,
      actor: "player",
      action: "skill_wasted",
      message: `${player.name}'s skill was dodged — wasted!`,
    });
  }

  // --- 6. Opponent action ---
  if (!rps.opponentSkillWasted) {
    if (opponentAction.type === "attack" || opponentAction.type === "skill") {
      let dmgResult = calculateDamage(opponent, player, opponentAction);

      if (!dmgResult.isDodged) {
        dmgResult = {
          ...dmgResult,
          damage: Math.round(dmgResult.damage * opponentDmgMult),
        };
      }

      // Defend counter
      if (rps.playerDefending && !dmgResult.isDodged && Math.random() < 0.3) {
        const counterDmg = Math.round(effectiveStat(player, "str") * 0.4);
        opponent = { ...opponent, currentHp: Math.max(0, opponent.currentHp - counterDmg) };
        log.push({
          turn,
          actor: "player",
          action: "counter",
          damage: counterDmg,
          message: `${player.name} counters! ${counterDmg} damage reflected!`,
        });
      }

      // Combo bonus
      let comboBonus = 1.0;
      if (!dmgResult.isDodged) {
        newOpponentCombo += 1;
        if (checkCombo(newOpponentCombo)) {
          comboBonus = 1.5;
          log.push({
            turn,
            actor: "opponent",
            action: "combo",
            message: `COMBO x${Math.floor(newOpponentCombo / 3)}! ${opponent.name} chains a devastating sequence! +50% damage!`,
          });
        }
      } else {
        newOpponentCombo = 0;
      }

      const finalDmg = Math.round(dmgResult.damage * comboBonus);
      player = {
        ...player,
        currentHp: Math.max(0, player.currentHp - finalDmg),
        lastAction: playerAction,
      };

      log.push({
        turn,
        actor: "opponent",
        action: opponentAction.type,
        damage: finalDmg,
        message: dmgResult.isDodged
          ? `${player.name} dodged ${opponent.name}'s ${opponentAction.type}!`
          : dmgResult.message,
        isCrit: dmgResult.isCrit,
      });

      if (opponentAction.type === "skill" && opponentAction.skillId) {
        const skill = getSkillById(opponentAction.skillId);
        if (skill && !skill.isPassive) {
          const applied = applySkillEffects(skill, opponent, player);
          opponent = applied.updatedFighter;
          player = applied.updatedOpponent;
          if (applied.healAmount > 0) {
            log.push({
              turn,
              actor: "opponent",
              action: "heal",
              heal: applied.healAmount,
              message: applied.logMessage,
            });
          } else if (applied.logMessage) {
            log.push({ turn, actor: "opponent", action: "skill_effect", message: applied.logMessage });
          }
        }
      }
    } else if (opponentAction.type === "defend") {
      log.push({ turn, actor: "opponent", action: "defend", message: `${opponent.name} holds a defensive stance.` });
    } else if (opponentAction.type === "dodge") {
      log.push({ turn, actor: "opponent", action: "dodge", message: `${opponent.name} braces to evade!` });
    }
  } else {
    newOpponentCombo = 0;
    log.push({
      turn,
      actor: "opponent",
      action: "skill_wasted",
      message: `${opponent.name}'s skill was dodged — wasted!`,
    });
  }

  // --- 7. STA spending ---
  player = spendStamina(player, playerAction);
  opponent = spendStamina(opponent, opponentAction);

  // Update consecutiveHits tracking
  player = { ...player, consecutiveHits: newPlayerCombo };
  opponent = { ...opponent, consecutiveHits: newOpponentCombo };

  // --- 8. Gameover check ---
  const gameOverResult = checkGameOver({
    ...state,
    turn,
    player,
    opponent,
    log,
    comboCounter: { player: newPlayerCombo, opponent: newOpponentCombo },
    winner: null,
    phase: "result",
  });

  if (gameOverResult !== null) {
    return {
      turn,
      phase: "gameover",
      player,
      opponent,
      log,
      timer: 0,
      comboCounter: { player: newPlayerCombo, opponent: newOpponentCombo },
      winner: gameOverResult,
    };
  }

  return {
    turn,
    phase: "result",
    player,
    opponent,
    log,
    timer: state.timer,
    comboCounter: { player: newPlayerCombo, opponent: newOpponentCombo },
    winner: null,
  };
}

// ============================================================
// GAME OVER CHECK
// ============================================================

/**
 * Returns "player" | "opponent" if there is a winner, null if battle continues.
 */
export function checkGameOver(state: PvpBattleState): "player" | "opponent" | null {
  if (state.player.currentHp <= 0 && state.opponent.currentHp <= 0) {
    // Draw goes to player (benefit of the doubt for PvP)
    return "player";
  }
  if (state.player.currentHp <= 0) return "opponent";
  if (state.opponent.currentHp <= 0) return "player";
  return null;
}

// ============================================================
// AI ACTION SELECTOR
// ============================================================

export type AIDifficulty = "easy" | "medium" | "hard";

/**
 * Selects an AI action based on difficulty and battle state.
 *
 * - Easy (level 1-20):   random action
 * - Medium (level 21-50): conditional logic based on HP thresholds
 * - Hard (level 51+):     optimal counter based on player's last action pattern
 */
export function getAIAction(
  opponent: FighterState,
  state: PvpBattleState,
  difficulty: AIDifficulty
): BattleAction {
  const hpPercent = opponent.currentHp / opponent.maxHp;
  const staPercent = opponent.currentSta / opponent.maxSta;
  const playerLastAction = state.player.lastAction;

  // No STA: forced defend
  if (opponent.currentSta <= 0) return { type: "defend" };

  // Stunned: forced defend (handled by resolveActions, but guard here)
  if (isStunnedFighter(opponent)) return { type: "defend" };

  const availableSkills = opponent.skills.filter((id) => {
    const skill = getSkillById(id);
    return skill && !skill.isPassive && staPercent > 0.3;
  });

  if (difficulty === "easy") {
    // Random from available actions
    const actions: ActionType[] = ["attack", "defend", "dodge"];
    if (availableSkills.length > 0) actions.push("skill");
    const chosen = actions[Math.floor(Math.random() * actions.length)];
    if (chosen === "skill") {
      return {
        type: "skill",
        skillId: availableSkills[Math.floor(Math.random() * availableSkills.length)],
      };
    }
    return { type: chosen };
  }

  if (difficulty === "medium") {
    // Pattern: attack when healthy, defend when low, skill when available and mid-health
    if (hpPercent < 0.3) {
      // Try to use a healing skill first
      const healSkill = availableSkills.find((id) =>
        ["healing_flame", "benediction", "fortify"].includes(id)
      );
      if (healSkill) return { type: "skill", skillId: healSkill };
      return { type: "defend" };
    }
    if (hpPercent > 0.5 && availableSkills.length > 0 && Math.random() < 0.35) {
      return {
        type: "skill",
        skillId: availableSkills[Math.floor(Math.random() * availableSkills.length)],
      };
    }
    if (hpPercent > 0.5) return { type: "attack" };
    // Mixed
    const r = Math.random();
    if (r < 0.5) return { type: "attack" };
    if (r < 0.75) return { type: "defend" };
    return { type: "dodge" };
  }

  // Hard: counter player's last action pattern
  // Rock-paper-scissors optimal response
  if (playerLastAction) {
    switch (playerLastAction.type) {
      case "attack":
        // Defend beats attack
        return { type: "defend" };
      case "defend":
        // Skill bypasses defend
        if (availableSkills.length > 0) {
          return {
            type: "skill",
            skillId: availableSkills[Math.floor(Math.random() * availableSkills.length)],
          };
        }
        return { type: "attack" };
      case "skill":
        // Dodge beats skill
        if (staPercent > 0.2) return { type: "dodge" };
        return { type: "attack" };
      case "dodge":
        // Attack beats dodge
        return { type: "attack" };
    }
  }

  // No prior action: use medium logic
  if (hpPercent < 0.35) return { type: "defend" };
  if (availableSkills.length > 0 && Math.random() < 0.4) {
    return {
      type: "skill",
      skillId: availableSkills[Math.floor(Math.random() * availableSkills.length)],
    };
  }
  return { type: "attack" };
}

// ============================================================
// REWARD CALCULATION
// ============================================================

export type BattleMode = "ranked" | "friendly" | "tournament";

export interface BattleRewards {
  xp: number;
  gold: number;
  rankingPointsDelta: number;
  isWin: boolean;
}

/**
 * Calculate post-battle rewards.
 *
 * Base XP:
 *   Win:  50 + loser.level * 3
 *   Loss: 15 + loser.level * 1
 *
 * Gold:
 *   Win: 20 + Math.floor(loser.level * 1.5)
 *   Loss: 5
 *
 * Ranking points (ranked only):
 *   Win:  +25 base (scales with level delta)
 *   Loss: -15 base
 *   Friendly: no change (0)
 *   Tournament: handled by tournament.ts prize pool
 */
export function calculateRewards(
  winner: FighterState,
  loser: FighterState,
  mode: BattleMode
): { winnerRewards: BattleRewards; loserRewards: BattleRewards } {
  const levelDelta = Math.abs(winner.level - loser.level);
  const levelBonus = Math.round(levelDelta * 0.5);

  const winnerXp = 50 + loser.level * 3 + (winner.level < loser.level ? levelBonus * 2 : 0);
  const loserXp = 15 + loser.level;

  const winnerGold = 20 + Math.floor(loser.level * 1.5);
  const loserGold = 5;

  let winnerRankDelta = 0;
  let loserRankDelta = 0;

  if (mode === "ranked") {
    winnerRankDelta = 25 + (winner.level < loser.level ? 10 : 0);
    loserRankDelta = -(15 + (loser.level < winner.level ? 5 : 0));
  }

  return {
    winnerRewards: {
      xp: winnerXp,
      gold: winnerGold,
      rankingPointsDelta: winnerRankDelta,
      isWin: true,
    },
    loserRewards: {
      xp: loserXp,
      gold: loserGold,
      rankingPointsDelta: loserRankDelta,
      isWin: false,
    },
  };
}

// ============================================================
// INITIAL STATE FACTORY
// ============================================================

/**
 * Build the initial PvpBattleState from two FighterState objects.
 * Phase starts at "select" (player choosing their action).
 * Timer is 30 seconds default (0 = no timer).
 */
export function createBattleState(
  player: FighterState,
  opponent: FighterState,
  timerSeconds = 30
): PvpBattleState {
  return {
    turn: 0,
    phase: "select",
    player,
    opponent,
    log: [
      {
        turn: 0,
        actor: "player",
        action: "start",
        message: `Battle begins! ${player.name} (Lv.${player.level}) vs ${opponent.name} (Lv.${opponent.level})`,
      },
    ],
    timer: timerSeconds,
    comboCounter: { player: 0, opponent: 0 },
    winner: null,
  };
}
