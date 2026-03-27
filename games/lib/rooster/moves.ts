import type { MoveType, MoveDefinition, BattleFighter } from "./types";

/** All available moves — each paired with a trading term for education */
export const MOVES: Record<MoveType, MoveDefinition> = {
  peck: {
    type: "peck",
    label: "Quick Peck",
    tradingTerm: "Scalp Trade",
    damage: 0.6,
    staminaCost: 8,
    cooldownTurns: 0,
    accuracy: 0.95,
    description: "Fast low damage — like a scalp trade, quick in and out",
    icon: "⚡",
  },
  wing_strike: {
    type: "wing_strike",
    label: "Wing Strike",
    tradingTerm: "Swing Trade",
    damage: 1.0,
    staminaCost: 15,
    cooldownTurns: 1,
    accuracy: 0.85,
    description: "Balanced hit — swing trade with decent risk/reward",
    icon: "🪶",
  },
  heavy_kick: {
    type: "heavy_kick",
    label: "Heavy Kick",
    tradingTerm: "Position Trade",
    damage: 1.8,
    staminaCost: 25,
    cooldownTurns: 2,
    accuracy: 0.65,
    description: "Heavy position — big reward but high slippage risk",
    icon: "💥",
  },
  dodge: {
    type: "dodge",
    label: "Dodge",
    tradingTerm: "Stop Loss",
    damage: 0,
    staminaCost: 10,
    cooldownTurns: 2,
    accuracy: 1.0,
    description: "Protect yourself — like setting a stop loss. Dodge attacks for 1 turn",
    icon: "💨",
  },
  taunt: {
    type: "taunt",
    label: "Taunt",
    tradingTerm: "FUD Spread",
    damage: 0,
    staminaCost: 5,
    cooldownTurns: 3,
    accuracy: 1.0,
    description: "Manipulate opponent — spread FUD. Reduces their accuracy for 2 turns",
    icon: "😤",
  },
  fury: {
    type: "fury",
    label: "Fury Combo",
    tradingTerm: "Leverage Trade",
    damage: 2.5,
    staminaCost: 40,
    cooldownTurns: 3,
    accuracy: 0.55,
    description: "100x leverage — lambo or liq. Miss breaks your combo",
    icon: "🔥",
  },
};

/**
 * Check whether a fighter can use a specific move right now.
 * @param fighter The fighter attempting the move.
 * @param moveType The move to check.
 * @returns `{ usable: true }` or `{ usable: false, reason: string }`.
 */
export function canUseMove(
  fighter: BattleFighter,
  moveType: MoveType
): { usable: boolean; reason?: string } {
  const move = MOVES[moveType];
  if (fighter.cooldowns[moveType] > 0) {
    return {
      usable: false,
      reason: `${fighter.cooldowns[moveType]} turn${fighter.cooldowns[moveType] === 1 ? "" : "s"} cooldown`,
    };
  }
  if (fighter.currentStamina < move.staminaCost) {
    return { usable: false, reason: "Not enough stamina" };
  }
  return { usable: true };
}

/**
 * Return all move types currently usable by the fighter.
 * @param fighter The fighter to query.
 * @returns Array of usable MoveType values.
 */
export function getUsableMoves(fighter: BattleFighter): MoveType[] {
  return (Object.keys(MOVES) as MoveType[]).filter(
    (mt) => canUseMove(fighter, mt).usable
  );
}
