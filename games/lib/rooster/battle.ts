/**
 * @file games/lib/rooster/battle.ts
 * Core battle engine for Rooster Arena RPG.
 *
 * ALL functions are pure — they accept immutable state and return NEW objects.
 * Nothing is ever mutated in place.
 *
 * Circular-dependency note:
 *   This file does NOT import ai.ts.
 *   Callers must supply the opponent's chosen move to executeTurn() from chooseAIMove().
 */

import type {
  Rooster,
  BattleFighter,
  BattleState,
  BattleEvent,
  BattleResult,
  BattleStatus,
  MoveType,
  MoveDefinition,
  ActiveBuff,
  DifficultyType,
} from "./types";
import { MOVES, canUseMove, getUsableMoves } from "./moves";

// ---------------------------------------------------------------------------
// Fighter construction
// ---------------------------------------------------------------------------

/**
 * Creates a fresh BattleFighter from a Rooster at battle start.
 * currentHp / currentStamina mirror the rooster's max values.
 * All cooldowns start at 0 (ready). Combo and stat counters start at 0.
 *
 * @param rooster The rooster to wrap.
 */
export function createBattleFighter(rooster: Rooster): BattleFighter {
  return {
    rooster,
    currentHp: rooster.stats.maxHp,
    currentStamina: rooster.stats.maxStamina,
    buffs: [],
    cooldowns: {
      peck: 0,
      wing_strike: 0,
      heavy_kick: 0,
      dodge: 0,
      taunt: 0,
      fury: 0,
    },
    comboCount: 0,
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    criticalHits: 0,
    biggestHit: 0,
  };
}

/**
 * Initialises a fresh BattleState ready for turn 0.
 *
 * @param player     The player's rooster.
 * @param opponent   The opponent's rooster.
 * @param difficulty Battle difficulty — affects AI behaviour and XP rewards.
 * @param betAmount  U2Coin wager (loser forfeits, winner receives ×2).
 */
export function initBattleState(
  player: Rooster,
  opponent: Rooster,
  difficulty: DifficultyType,
  betAmount: number
): BattleState {
  return {
    player: createBattleFighter(player),
    opponent: createBattleFighter(opponent),
    turn: 0,
    events: [],
    status: "fighting",
    difficulty,
    betAmount,
  };
}

// ---------------------------------------------------------------------------
// Damage calculation
// ---------------------------------------------------------------------------

/**
 * Calculates the damage outcome when an attacker uses a move against a defender.
 * PURE — reads both fighters, returns numbers. No mutations.
 *
 * Hit chance:
 *   move.accuracy × (defender "dodging" → ×0.3) × (attacker "taunted" → ×0.7)
 *
 * If move.damage === 0: always returns { damage:0, hit:true, critical:false, comboMultiplier:1 }
 *
 * Combo multiplier (only on hit):
 *   Incremented combo = attacker.comboCount + 1
 *   multiplier = min(1.5, 1.0 + (newCombo − 1) × 0.15)
 *   hit1 = ×1.0 | hit2 = ×1.15 | hit3 = ×1.30 | hit4+ = ×1.5
 *
 * Critical hit chance:
 *   min(0.25, attacker.speed / 200) → ×1.5 damage on crit
 *
 * Damage formula:
 *   max(1, round(atk × move.damage × comboMult × critMult − def × 0.3))
 *
 * @param attacker The attacking fighter.
 * @param defender The defending fighter.
 * @param move     The move being executed.
 */
export function calcDamage(
  attacker: BattleFighter,
  defender: BattleFighter,
  move: MoveDefinition
): { damage: number; hit: boolean; critical: boolean; comboMultiplier: number } {
  // Non-damaging moves always succeed with zero damage
  if (move.damage === 0) {
    return { damage: 0, hit: true, critical: false, comboMultiplier: 1 };
  }

  const isDefenderDodging = defender.buffs.some((b) => b.type === "dodging");
  const isAttackerTaunted = attacker.buffs.some((b) => b.type === "taunted");

  const hitChance =
    move.accuracy *
    (isDefenderDodging ? 0.3 : 1.0) *
    (isAttackerTaunted ? 0.7 : 1.0);

  const hit = Math.random() < hitChance;

  if (!hit) {
    return { damage: 0, hit: false, critical: false, comboMultiplier: 1 };
  }

  // Combo multiplier — newCombo is (comboCount + 1) after this hit
  const newCombo = attacker.comboCount + 1;
  const comboMultiplier = Math.min(1.5, 1.0 + (newCombo - 1) * 0.15);

  // Critical hit
  const critChance = Math.min(0.25, attacker.rooster.stats.speed / 200);
  const critical = Math.random() < critChance;
  const critMultiplier = critical ? 1.5 : 1.0;

  const atk = attacker.rooster.stats.attack;
  const def = defender.rooster.stats.defense;
  const damage = Math.max(
    1,
    Math.round(atk * move.damage * comboMultiplier * critMultiplier - def * 0.3)
  );

  return { damage, hit: true, critical, comboMultiplier };
}

// ---------------------------------------------------------------------------
// Buff management
// ---------------------------------------------------------------------------

/**
 * Ticks all active buffs on a fighter by one turn.
 * Buffs that reach 0 are removed and buff_expired events are generated.
 *
 * @param fighter The fighter whose buffs to tick.
 * @param turn    Current turn number written into generated events.
 * @param actor   Which side this fighter represents.
 */
export function tickBuffs(
  fighter: BattleFighter,
  turn: number,
  actor: "player" | "opponent"
): { fighter: BattleFighter; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  const remaining: ActiveBuff[] = [];

  for (const buff of fighter.buffs) {
    const newTurns = buff.turnsRemaining - 1;
    if (newTurns <= 0) {
      const buffLabel =
        buff.type === "dodging"
          ? "dodge stance"
          : buff.type === "taunted"
          ? "taunt debuff"
          : "enrage";
      events.push({
        turn,
        timestamp: Date.now(),
        actor,
        type: "buff_expired",
        message: `${actor === "player" ? "Your rooster" : "Opponent"}'s ${buffLabel} wore off.`,
      });
    } else {
      remaining.push({ ...buff, turnsRemaining: newTurns });
    }
  }

  return {
    fighter: { ...fighter, buffs: remaining },
    events,
  };
}

/**
 * Applies a buff to a fighter.
 * If a buff of the same type already exists, its turnsRemaining is overwritten (refresh).
 * Otherwise the buff is appended.
 *
 * @param fighter The target fighter.
 * @param buff    The buff to apply or refresh.
 */
export function applyBuff(fighter: BattleFighter, buff: ActiveBuff): BattleFighter {
  const existing = fighter.buffs.findIndex((b) => b.type === buff.type);
  if (existing !== -1) {
    const newBuffs = [...fighter.buffs];
    newBuffs[existing] = { ...buff };
    return { ...fighter, buffs: newBuffs };
  }
  return { ...fighter, buffs: [...fighter.buffs, { ...buff }] };
}

// ---------------------------------------------------------------------------
// Cooldown management
// ---------------------------------------------------------------------------

/**
 * Decrements every cooldown by 1, flooring at 0.
 * Call once per turn at start-of-turn for each fighter.
 *
 * @param cooldowns The current cooldown record.
 */
export function tickCooldowns(
  cooldowns: Record<MoveType, number>
): Record<MoveType, number> {
  return {
    peck: Math.max(0, cooldowns.peck - 1),
    wing_strike: Math.max(0, cooldowns.wing_strike - 1),
    heavy_kick: Math.max(0, cooldowns.heavy_kick - 1),
    dodge: Math.max(0, cooldowns.dodge - 1),
    taunt: Math.max(0, cooldowns.taunt - 1),
    fury: Math.max(0, cooldowns.fury - 1),
  };
}

// ---------------------------------------------------------------------------
// Move application
// ---------------------------------------------------------------------------

/**
 * Applies a single move from `actor` against the other side.
 * Returns a completely new BattleState — the input is never mutated.
 *
 * Sequence:
 *   1. Deduct stamina from actor
 *   2. Set cooldown on the used move (value = move.cooldownTurns)
 *   3. dodge  → apply "dodging" buff to the ACTOR (self-protection)
 *   4. taunt  → apply "taunted" buff to the DEFENDER for 2 turns
 *   5. damage → run calcDamage, update HP and stat counters
 *   6. Generate BattleEvents (miss / attack / critical / combo)
 *   7. HP <= 0 → generate "ko" event, set battle status
 *
 * @param state    Current battle state.
 * @param actor    Which side is acting.
 * @param moveType The move being executed.
 */
export function applyMove(
  state: BattleState,
  actor: "player" | "opponent",
  moveType: MoveType
): BattleState {
  const move = MOVES[moveType];
  const ts = Date.now();

  let attacker: BattleFighter =
    actor === "player" ? { ...state.player } : { ...state.opponent };
  let defender: BattleFighter =
    actor === "player" ? { ...state.opponent } : { ...state.player };

  const newEvents: BattleEvent[] = [];

  // 1. Deduct stamina
  attacker = {
    ...attacker,
    currentStamina: Math.max(0, attacker.currentStamina - move.staminaCost),
  };

  // 2. Set cooldown (0 = usable next turn)
  attacker = {
    ...attacker,
    cooldowns: { ...attacker.cooldowns, [moveType]: move.cooldownTurns },
  };

  // 3. Dodge — self buff
  if (moveType === "dodge") {
    attacker = applyBuff(attacker, { type: "dodging", turnsRemaining: 1 });
    newEvents.push({
      turn: state.turn,
      timestamp: ts,
      actor,
      type: "dodge_success",
      move: moveType,
      message: `${actor === "player" ? "Your rooster" : "Opponent"} activates stop-loss mode — dodge ready!`,
    });

    return {
      ...state,
      player: actor === "player" ? attacker : defender,
      opponent: actor === "player" ? defender : attacker,
      events: [...state.events, ...newEvents],
    };
  }

  // 4. Taunt — debuff the opponent
  if (moveType === "taunt") {
    defender = applyBuff(defender, { type: "taunted", turnsRemaining: 2 });
    newEvents.push({
      turn: state.turn,
      timestamp: ts,
      actor,
      type: "taunt_applied",
      move: moveType,
      message: `${actor === "player" ? "Your rooster" : "Opponent"} spreads FUD — opponent accuracy reduced for 2 turns!`,
    });

    return {
      ...state,
      player: actor === "player" ? attacker : defender,
      opponent: actor === "player" ? defender : attacker,
      events: [...state.events, ...newEvents],
    };
  }

  // 5. Damage move
  const { damage, hit, critical, comboMultiplier } = calcDamage(
    attacker,
    defender,
    move
  );

  if (!hit) {
    // Miss breaks combo
    attacker = { ...attacker, comboCount: 0 };
    newEvents.push({
      turn: state.turn,
      timestamp: ts,
      actor,
      type: "miss",
      move: moveType,
      message: `${actor === "player" ? "Your rooster" : "Opponent"} used ${move.label} — missed! (Combo reset)`,
    });
  } else {
    const newCombo = attacker.comboCount + 1;

    attacker = {
      ...attacker,
      comboCount: newCombo,
      totalDamageDealt: attacker.totalDamageDealt + damage,
      criticalHits: critical ? attacker.criticalHits + 1 : attacker.criticalHits,
      biggestHit: Math.max(attacker.biggestHit, damage),
    };

    defender = {
      ...defender,
      currentHp: Math.max(0, defender.currentHp - damage),
      totalDamageTaken: defender.totalDamageTaken + damage,
    };

    // Hit event
    newEvents.push({
      turn: state.turn,
      timestamp: ts,
      actor,
      type: critical ? "critical" : "attack",
      move: moveType,
      damage,
      comboCount: newCombo,
      message: critical
        ? `CRITICAL ${move.label}! ${damage} damage (×${comboMultiplier.toFixed(2)} combo, ×1.5 crit)`
        : `${move.label} connects — ${damage} damage (×${comboMultiplier.toFixed(2)} combo)`,
    });

    // Combo streak event at >= 2 consecutive hits
    if (newCombo >= 2) {
      newEvents.push({
        turn: state.turn,
        timestamp: ts + 1,
        actor,
        type: "combo",
        comboCount: newCombo,
        message: `${newCombo}x COMBO! (×${comboMultiplier.toFixed(2)})`,
      });
    }

    // KO check
    if (defender.currentHp <= 0) {
      newEvents.push({
        turn: state.turn,
        timestamp: ts + 2,
        actor,
        type: "ko",
        message:
          actor === "player"
            ? "Opponent rooster knocked out! You win!"
            : "Your rooster has been knocked out! Opponent wins.",
      });

      const status: BattleStatus =
        actor === "player" ? "player_won" : "opponent_won";

      return {
        ...state,
        player: actor === "player" ? attacker : defender,
        opponent: actor === "player" ? defender : attacker,
        events: [...state.events, ...newEvents],
        status,
      };
    }
  }

  return {
    ...state,
    player: actor === "player" ? attacker : defender,
    opponent: actor === "player" ? defender : attacker,
    events: [...state.events, ...newEvents],
  };
}

// ---------------------------------------------------------------------------
// Full turn execution
// ---------------------------------------------------------------------------

/**
 * Executes one complete turn of combat.
 *
 * Turn sequence:
 *   1. Guard — return unchanged if battle already ended.
 *   2. Increment turn counter.
 *   3. Tick buffs on both fighters (generates buff_expired events).
 *   4. Tick cooldowns on both fighters.
 *   5. Stamina regen: +3 + floor(speed / 30), capped at maxStamina.
 *   6. Player move:
 *      - If no usable moves: auto_rest (+15 stamina, skip move).
 *      - If chosen move is unusable: fall back to first usable move.
 *   7. Short-circuit if opponent was KO'd.
 *   8. Opponent move: same deadlock / fallback logic.
 *
 * This function does NOT import ai.ts to avoid circular dependencies.
 * Callers must call chooseAIMove() separately and pass the result as opponentMove.
 *
 * @param state       Current battle state (not mutated).
 * @param playerMove  Move chosen by the player.
 * @param opponentMove Move chosen by the AI (supplied by caller via chooseAIMove).
 */
export function executeTurn(
  state: BattleState,
  playerMove: MoveType,
  opponentMove: MoveType
): BattleState {
  // Guard
  if (state.status !== "fighting") return state;

  // 1. Increment turn
  let s: BattleState = { ...state, turn: state.turn + 1 };

  // 2. Tick buffs on both sides
  const pBuffResult = tickBuffs(s.player, s.turn, "player");
  const oBuffResult = tickBuffs(s.opponent, s.turn, "opponent");

  s = {
    ...s,
    player: pBuffResult.fighter,
    opponent: oBuffResult.fighter,
    events: [...s.events, ...pBuffResult.events, ...oBuffResult.events],
  };

  // 3. Tick cooldowns
  s = {
    ...s,
    player: { ...s.player, cooldowns: tickCooldowns(s.player.cooldowns) },
    opponent: { ...s.opponent, cooldowns: tickCooldowns(s.opponent.cooldowns) },
  };

  // 4. Stamina regen
  const regenFighter = (f: BattleFighter): BattleFighter => {
    const regen = 3 + Math.floor(f.rooster.stats.speed / 30);
    return {
      ...f,
      currentStamina: Math.min(f.rooster.stats.maxStamina, f.currentStamina + regen),
    };
  };
  s = { ...s, player: regenFighter(s.player), opponent: regenFighter(s.opponent) };

  // 5. Player move (with deadlock / auto-rest guard)
  const playerUsable = getUsableMoves(s.player);
  if (playerUsable.length === 0) {
    s = {
      ...s,
      player: {
        ...s.player,
        currentStamina: Math.min(
          s.player.rooster.stats.maxStamina,
          s.player.currentStamina + 15
        ),
      },
      events: [
        ...s.events,
        {
          turn: s.turn,
          timestamp: Date.now(),
          actor: "player" as const,
          type: "auto_rest" as const,
          message: "Your rooster is exhausted — auto-resting to recover stamina.",
        },
      ],
    };
  } else {
    const safePlayerMove = canUseMove(s.player, playerMove).usable
      ? playerMove
      : playerUsable[0];
    s = applyMove(s, "player", safePlayerMove);
  }

  // Short-circuit if opponent was KO'd
  if (s.status !== "fighting") return s;

  // 6. Opponent move (with deadlock / auto-rest guard)
  const opponentUsable = getUsableMoves(s.opponent);
  if (opponentUsable.length === 0) {
    s = {
      ...s,
      opponent: {
        ...s.opponent,
        currentStamina: Math.min(
          s.opponent.rooster.stats.maxStamina,
          s.opponent.currentStamina + 15
        ),
      },
      events: [
        ...s.events,
        {
          turn: s.turn,
          timestamp: Date.now(),
          actor: "opponent" as const,
          type: "auto_rest" as const,
          message: "Opponent is exhausted — auto-resting.",
        },
      ],
    };
  } else {
    const safeOpponentMove = canUseMove(s.opponent, opponentMove).usable
      ? opponentMove
      : opponentUsable[0];
    s = applyMove(s, "opponent", safeOpponentMove);
  }

  return s;
}

// ---------------------------------------------------------------------------
// Battle result
// ---------------------------------------------------------------------------

/**
 * Derives the final BattleResult from a completed BattleState.
 * Call only after state.status !== "fighting".
 *
 * XP rewards:
 *   win  → 80 + diffBonus  (easy: +0, normal: +40, hard: +80)
 *   loss → 20
 *
 * Coin rewards:
 *   win  → betAmount × 2
 *   loss → 0
 *
 * @param state The finished battle state.
 */
export function calculateBattleResult(state: BattleState): BattleResult {
  const won = state.status === "player_won";

  const diffBonus: Record<DifficultyType, number> = {
    easy: 0,
    normal: 40,
    hard: 80,
  };

  const xpEarned = won ? 80 + diffBonus[state.difficulty] : 20;
  const coinsEarned = won ? state.betAmount * 2 : 0;

  // Max combo from combo events
  let comboMax = 0;
  for (const ev of state.events) {
    if (ev.type === "combo" && ev.comboCount !== undefined && ev.comboCount > comboMax) {
      comboMax = ev.comboCount;
    }
  }

  return {
    won,
    xpEarned,
    coinsEarned,
    turnsPlayed: state.turn,
    replayData: state.events,
    stats: {
      damageDealt: state.player.totalDamageDealt,
      damageTaken: state.player.totalDamageTaken,
      criticalHits: state.player.criticalHits,
      biggestHit: state.player.biggestHit,
      comboMax,
    },
  };
}
