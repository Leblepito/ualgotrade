import type { RoosterStats, CombatAction, BattleState } from "./types";

/**
 * Client-side battle simulation engine.
 * Calculates combat actions based on rooster stats + equipment bonuses.
 * Server validates and records results.
 */

interface CombatRooster {
  id: string;
  name: string;
  breed: string;
  stats: RoosterStats;
  equipAttack: number;
  equipDefense: number;
}

// Derived combat values from base stats
function getCombatValues(r: CombatRooster) {
  const baseHp = 100 + r.stats.vitality * 3 + r.stats.strength;
  const attack = Math.round(r.stats.strength * 1.5 + r.stats.agility * 0.5 + r.equipAttack);
  const defense = Math.round(r.stats.vitality * 1.0 + r.stats.strength * 0.3 + r.equipDefense);
  const speed = r.stats.agility * 1.2 + r.stats.wisdom * 0.3;
  const critChance = Math.min(0.35, r.stats.agility * 0.005 + r.stats.wisdom * 0.003);
  const dodgeChance = Math.min(0.25, r.stats.agility * 0.004 + r.stats.charm * 0.002);
  const counterChance = Math.min(0.2, r.stats.wisdom * 0.005);
  return { baseHp, attack, defense, speed, critChance, dodgeChance, counterChance };
}

const ATTACK_TYPES: Array<{
  name: CombatAction["action"];
  label: string;
  multiplier: number;
  accuracy: number;
}> = [
  { name: "peck", label: "peck (scalp trade)", multiplier: 0.6, accuracy: 0.95 },
  { name: "wing_strike", label: "wing strike (swing trade)", multiplier: 1.0, accuracy: 0.9 },
  { name: "heavy_kick", label: "heavy kick (momentum)", multiplier: 1.8, accuracy: 0.75 },
  { name: "fury", label: "fury (all-in YOLO)", multiplier: 2.5, accuracy: 0.55 },
];

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Simulate a full arena match (3 rounds).
 * Returns a BattleState with complete combat log.
 */
export function simulateBattle(
  r1: CombatRooster,
  r2: CombatRooster,
  maxRounds = 3
): BattleState {
  const v1 = getCombatValues(r1);
  const v2 = getCombatValues(r2);

  let hp1 = v1.baseHp;
  let hp2 = v2.baseHp;
  const maxHp1 = v1.baseHp;
  const maxHp2 = v2.baseHp;
  const log: CombatAction[] = [];
  let round = 0;

  while (round < maxRounds && hp1 > 0 && hp2 > 0) {
    round++;

    // Determine turn order by speed
    const first = v1.speed >= v2.speed ? { r: r1, v: v1, hp: () => hp1, setHp: (h: number) => { hp1 = h; } }
      : { r: r2, v: v2, hp: () => hp2, setHp: (h: number) => { hp2 = h; } };
    const second = first.r.id === r1.id
      ? { r: r2, v: v2, hp: () => hp2, setHp: (h: number) => { hp2 = h; } }
      : { r: r1, v: v1, hp: () => hp1, setHp: (h: number) => { hp1 = h; } };

    // Each round has 2-4 exchanges
    const exchanges = 2 + Math.floor(Math.random() * 3);
    for (let ex = 0; ex < exchanges && hp1 > 0 && hp2 > 0; ex++) {
      // First attacker
      const action1 = resolveAttack(first.r, first.v, second.v, round, second.hp());
      log.push(action1);
      second.setHp(Math.max(0, second.hp() - action1.damage));

      if (second.hp() <= 0) break;

      // Second attacker (counter chance)
      const action2 = resolveAttack(second.r, second.v, first.v, round, first.hp());
      log.push(action2);
      first.setHp(Math.max(0, first.hp() - action2.damage));
    }
  }

  const winnerId = hp1 > hp2 ? r1.id : hp2 > hp1 ? r2.id : null;

  return {
    matchId: "",
    round,
    maxRounds,
    rooster1: { id: r1.id, name: r1.name, hp: Math.max(0, hp1), maxHp: maxHp1, breed: r1.breed },
    rooster2: { id: r2.id, name: r2.name, hp: Math.max(0, hp2), maxHp: maxHp2, breed: r2.breed },
    log,
    status: "finished",
    winnerId,
  };
}

function resolveAttack(
  attacker: CombatRooster,
  aStats: ReturnType<typeof getCombatValues>,
  dStats: ReturnType<typeof getCombatValues>,
  round: number,
  _defenderHp: number
): CombatAction {
  // Dodge check
  if (Math.random() < dStats.dodgeChance) {
    return {
      round,
      attacker: attacker.id,
      action: "dodge",
      damage: 0,
      critical: false,
      description: `${attacker.name}'s attack was dodged!`,
    };
  }

  // Counter check
  if (Math.random() < dStats.counterChance) {
    const counterDmg = Math.round(aStats.attack * 0.5);
    return {
      round,
      attacker: attacker.id,
      action: "counter",
      damage: counterDmg,
      critical: false,
      description: `Counter! ${attacker.name} takes ${counterDmg} damage from their own attack.`,
    };
  }

  // Choose attack type
  const move = randomChoice(ATTACK_TYPES);

  // Accuracy check
  if (Math.random() > move.accuracy) {
    return {
      round,
      attacker: attacker.id,
      action: move.name,
      damage: 0,
      critical: false,
      description: `${attacker.name}'s ${move.label} missed!`,
    };
  }

  // Calculate damage
  const baseDmg = aStats.attack * move.multiplier;
  const defense = dStats.defense * 0.5;
  let dmg = Math.max(1, Math.round(baseDmg - defense + (Math.random() * 6 - 3)));

  // Critical hit
  const critical = Math.random() < aStats.critChance;
  if (critical) dmg = Math.round(dmg * 1.8);

  return {
    round,
    attacker: attacker.id,
    action: move.name,
    damage: dmg,
    critical,
    description: critical
      ? `CRITICAL! ${attacker.name}'s ${move.label} deals ${dmg} damage!`
      : `${attacker.name} lands a ${move.label} for ${dmg} damage.`,
  };
}

/**
 * Calculate ELO rating change after a match.
 */
export function calculateEloChange(winnerRating: number, loserRating: number, k = 32): [number, number] {
  const expectedWinner = 1 / (1 + Math.pow(10, (loserRating - winnerRating) / 400));
  const expectedLoser = 1 - expectedWinner;
  const winnerChange = Math.round(k * (1 - expectedWinner));
  const loserChange = Math.round(k * (0 - expectedLoser));
  return [winnerChange, loserChange];
}
