// ============================================================
// ROOSTER WORLD — SKILL TREE DATA
// 30 skills across 3 paths: Dragon (attack), Tiger (defense), Phoenix (support)
// ============================================================

export type SkillPath = "dragon" | "tiger" | "phoenix";

export interface Skill {
  id: string;
  name: string;
  path: SkillPath;
  tier: number;
  description: string;
  effect: string;
  cost: number;
  requiredLevel: number;
  prerequisite: string | null;
  icon: string;
  stats?: Record<string, number>;
  cooldown?: number;
  damage?: number;
  duration?: number;
  isPassive: boolean;
  isUltimate: boolean;
}

// ============================================================
// DRAGON PATH — 10 skills, attack/red theme
// Masters of offensive combat. The path of pure destruction.
// ============================================================

const DRAGON_SKILLS: Skill[] = [
  {
    id: "claw_mastery",
    name: "Claw Mastery",
    path: "dragon",
    tier: 1,
    description: "Channel the dragon's fury into every strike. Your claws move with ancient precision.",
    effect: "+15% claw damage permanently.",
    cost: 1,
    requiredLevel: 5,
    prerequisite: null,
    icon: "Claw",
    stats: { str: 2 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "beak_pierce",
    name: "Beak Pierce",
    path: "dragon",
    tier: 1,
    description: "Harden the beak to a razor edge, punching through even the toughest shell.",
    effect: "Beak attacks ignore 20% of enemy armor.",
    cost: 1,
    requiredLevel: 10,
    prerequisite: "claw_mastery",
    icon: "Zap",
    stats: { str: 1, crit: 2 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "wing_slash",
    name: "Wing Slash",
    path: "dragon",
    tier: 2,
    description: "Extend your wings like blades and slash in a devastating arc.",
    effect: "Deal 25 damage to a single target.",
    cost: 2,
    requiredLevel: 15,
    prerequisite: "beak_pierce",
    icon: "Wind",
    damage: 25,
    cooldown: 8,
    stats: { str: 2 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "combo_chain",
    name: "Combo Chain",
    path: "dragon",
    tier: 2,
    description: "Momentum builds with each strike. A third consecutive hit unleashes a bonus attack.",
    effect: "After 3 consecutive hits, automatically trigger a bonus claw strike.",
    cost: 2,
    requiredLevel: 20,
    prerequisite: "wing_slash",
    icon: "Repeat",
    stats: { agi: 2 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "dragon_breath",
    name: "Dragon Breath",
    path: "dragon",
    tier: 3,
    description: "Unleash a torrent of scorching breath learned from the bound dragon of Shadow Temple.",
    effect: "Deal 40 AoE damage to all enemies in range.",
    cost: 3,
    requiredLevel: 25,
    prerequisite: "combo_chain",
    icon: "Flame",
    damage: 40,
    cooldown: 15,
    stats: { str: 3 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "fury_mode",
    name: "Fury Mode",
    path: "dragon",
    tier: 3,
    description: "Blood runs hot. Tap into primal rage for a burst of devastating speed and power.",
    effect: "+30% movement speed and attack damage for 10 seconds.",
    cost: 3,
    requiredLevel: 30,
    prerequisite: "dragon_breath",
    icon: "Zap",
    cooldown: 30,
    duration: 10,
    stats: { str: 2, agi: 2 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "critical_storm",
    name: "Critical Storm",
    path: "dragon",
    tier: 4,
    description: "Enter a focused state where every strike finds the weak point with uncanny precision.",
    effect: "+25% critical hit chance for 5 seconds.",
    cost: 4,
    requiredLevel: 40,
    prerequisite: "fury_mode",
    icon: "Target",
    cooldown: 20,
    duration: 5,
    stats: { crit: 5 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "berserker",
    name: "Berserker",
    path: "dragon",
    tier: 4,
    description: "Near-death awakens the beast within. The closer to falling, the more dangerous you become.",
    effect: "+50% attack damage when HP drops below 30%.",
    cost: 4,
    requiredLevel: 50,
    prerequisite: "critical_storm",
    icon: "Heart",
    stats: { str: 4 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "dragon_spirit",
    name: "Dragon Spirit",
    path: "dragon",
    tier: 5,
    description: "The ancient dragon's power flows through you. Transform temporarily into a creature of legend.",
    effect: "Enter Dragon Form for 15 seconds, gaining +40% to all combat stats.",
    cost: 5,
    requiredLevel: 75,
    prerequisite: "berserker",
    icon: "Crown",
    cooldown: 60,
    duration: 15,
    stats: { str: 5, agi: 3, crit: 4 },
    isPassive: false,
    isUltimate: true,
  },
  {
    id: "phoenix_fire",
    name: "Phoenix Fire",
    path: "dragon",
    tier: 5,
    description: "The final technique. Strike with the combined force of dragon fury and phoenix flame.",
    effect: "Deal 100 damage to target and apply burning for 5 seconds.",
    cost: 5,
    requiredLevel: 100,
    prerequisite: "dragon_spirit",
    icon: "Flame",
    damage: 100,
    duration: 5,
    stats: { str: 5, crit: 5 },
    isPassive: false,
    isUltimate: true,
  },
];

// ============================================================
// TIGER PATH — 10 skills, defense/blue theme
// Masters of endurance and retaliation. The path of iron will.
// ============================================================

const TIGER_SKILLS: Skill[] = [
  {
    id: "iron_feathers",
    name: "Iron Feathers",
    path: "tiger",
    tier: 1,
    description: "Harden your plumage through relentless training. Each feather becomes a small shield.",
    effect: "+15% defense permanently.",
    cost: 1,
    requiredLevel: 5,
    prerequisite: null,
    icon: "Shield",
    stats: { def: 3 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "talon_guard",
    name: "Talon Guard",
    path: "tiger",
    tier: 1,
    description: "Learn to use your talons not just to attack but to intercept and deflect incoming strikes.",
    effect: "15% chance to block incoming attacks and negate their damage.",
    cost: 1,
    requiredLevel: 10,
    prerequisite: "iron_feathers",
    icon: "Shield",
    stats: { def: 2, hp: 5 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "stone_stance",
    name: "Stone Stance",
    path: "tiger",
    tier: 2,
    description: "Plant yourself like a mountain. No force can move you while this stance holds.",
    effect: "Reduce all incoming damage by 35% for 8 seconds. Cannot move while active.",
    cost: 2,
    requiredLevel: 15,
    prerequisite: "talon_guard",
    icon: "Mountain",
    cooldown: 20,
    duration: 8,
    stats: { def: 3 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "counter_strike",
    name: "Counter Strike",
    path: "tiger",
    tier: 2,
    description: "Pain teaches patience. Every hit you absorb feeds into a devastating counter.",
    effect: "After taking 3 hits in a row, automatically counter for 150% of normal damage.",
    cost: 2,
    requiredLevel: 20,
    prerequisite: "stone_stance",
    icon: "RefreshCw",
    stats: { def: 2, str: 2 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "war_cry",
    name: "War Cry",
    path: "tiger",
    tier: 3,
    description: "A roar that shakes the arena and rattles the enemy's confidence.",
    effect: "Reduce enemy attack power by 20% for 10 seconds.",
    cost: 3,
    requiredLevel: 25,
    prerequisite: "counter_strike",
    icon: "Volume2",
    cooldown: 25,
    duration: 10,
    stats: { cha: 2 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "fortify",
    name: "Fortify",
    path: "tiger",
    tier: 3,
    description: "Call upon deep reserves of endurance to repair damage mid-battle.",
    effect: "Regenerate 20% of max HP over 12 seconds.",
    cost: 3,
    requiredLevel: 30,
    prerequisite: "war_cry",
    icon: "Heart",
    cooldown: 40,
    duration: 12,
    stats: { hp: 15, sta: 10 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "thorn_skin",
    name: "Thorn Skin",
    path: "tiger",
    tier: 4,
    description: "Your body becomes a weapon in itself. Striking you becomes painful for the attacker.",
    effect: "Reflect 15% of all damage received back to the attacker.",
    cost: 4,
    requiredLevel: 40,
    prerequisite: "fortify",
    icon: "Shield",
    stats: { def: 4 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "unbreakable",
    name: "Unbreakable",
    path: "tiger",
    tier: 4,
    description: "Death itself hesitates before a Tiger master. When all seems lost, you endure.",
    effect: "Once per battle, survive a killing blow with 1 HP instead of falling.",
    cost: 4,
    requiredLevel: 50,
    prerequisite: "thorn_skin",
    icon: "Anchor",
    stats: { hp: 20, def: 3 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "tiger_spirit",
    name: "Tiger Spirit",
    path: "tiger",
    tier: 5,
    description: "Invoke the eternal Tiger Spirit. Become an immovable, indestructible force of nature.",
    effect: "Enter Tiger Form for 15 seconds: +40% defense, reflect 30% damage, immune to stagger.",
    cost: 5,
    requiredLevel: 75,
    prerequisite: "unbreakable",
    icon: "Crown",
    cooldown: 60,
    duration: 15,
    stats: { def: 5, hp: 20, sta: 15 },
    isPassive: false,
    isUltimate: true,
  },
  {
    id: "earth_shatter",
    name: "Earth Shatter",
    path: "tiger",
    tier: 5,
    description: "Strike the ground with such force that shockwaves ripple outward, stunning all who stand near.",
    effect: "Deal 80 AoE damage and stun all enemies for 3 seconds.",
    cost: 5,
    requiredLevel: 100,
    prerequisite: "tiger_spirit",
    icon: "Zap",
    damage: 80,
    duration: 3,
    stats: { str: 4, def: 4 },
    isPassive: false,
    isUltimate: true,
  },
];

// ============================================================
// PHOENIX PATH — 10 skills, support/gold theme
// Masters of healing and empowerment. The path of eternal flame.
// ============================================================

const PHOENIX_SKILLS: Skill[] = [
  {
    id: "warm_aura",
    name: "Warm Aura",
    path: "phoenix",
    tier: 1,
    description: "Radiate a gentle warmth that bolsters your own resilience in battle.",
    effect: "Passively restore 1 HP every 5 seconds during combat.",
    cost: 1,
    requiredLevel: 5,
    prerequisite: null,
    icon: "Sun",
    stats: { hp: 5, sta: 5 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "feather_dance",
    name: "Feather Dance",
    path: "phoenix",
    tier: 1,
    description: "A graceful display that confuses attackers and raises your evasion.",
    effect: "+15% dodge chance permanently.",
    cost: 1,
    requiredLevel: 10,
    prerequisite: "warm_aura",
    icon: "Wind",
    stats: { agi: 3, cha: 1 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "healing_flame",
    name: "Healing Flame",
    path: "phoenix",
    tier: 2,
    description: "Channel phoenix fire inward. What burns also purifies and renews.",
    effect: "Instantly restore 30 HP and remove one negative status effect.",
    cost: 2,
    requiredLevel: 15,
    prerequisite: "feather_dance",
    icon: "Flame",
    cooldown: 20,
    stats: { hp: 10 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "song_of_resolve",
    name: "Song of Resolve",
    path: "phoenix",
    tier: 2,
    description: "A haunting crow that steels the spirit and sharpens the mind for battle.",
    effect: "+20% wisdom and +10% critical hit chance for 12 seconds.",
    cost: 2,
    requiredLevel: 20,
    prerequisite: "healing_flame",
    icon: "Music",
    cooldown: 30,
    duration: 12,
    stats: { wis: 3, crit: 2 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "ember_shield",
    name: "Ember Shield",
    path: "phoenix",
    tier: 3,
    description: "Wrap yourself in living embers that absorb incoming damage before it reaches you.",
    effect: "Create a shield absorbing 50 damage before breaking.",
    cost: 3,
    requiredLevel: 25,
    prerequisite: "song_of_resolve",
    icon: "Shield",
    cooldown: 25,
    stats: { def: 2 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "radiant_step",
    name: "Radiant Step",
    path: "phoenix",
    tier: 3,
    description: "Move with the speed of light itself. Teleport a short distance leaving a trail of embers.",
    effect: "Instantly dash 10 units in any direction and gain +40% speed for 4 seconds.",
    cost: 3,
    requiredLevel: 30,
    prerequisite: "ember_shield",
    icon: "Zap",
    cooldown: 18,
    duration: 4,
    stats: { agi: 4 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "eternal_flame",
    name: "Eternal Flame",
    path: "phoenix",
    tier: 4,
    description: "Your inner fire never truly dies. The longer you fight, the stronger you become.",
    effect: "Gain +5% to all stats for every 30 seconds spent in combat, stacking up to 5 times.",
    cost: 4,
    requiredLevel: 40,
    prerequisite: "radiant_step",
    icon: "Flame",
    stats: { str: 2, def: 2, agi: 2 },
    isPassive: true,
    isUltimate: false,
  },
  {
    id: "benediction",
    name: "Benediction",
    path: "phoenix",
    tier: 4,
    description: "Pour your life energy outward, blessing those who witness your resolve.",
    effect: "Fully restore your HP and remove all negative effects.",
    cost: 4,
    requiredLevel: 50,
    prerequisite: "eternal_flame",
    icon: "Star",
    cooldown: 90,
    stats: { hp: 20, wis: 4 },
    isPassive: false,
    isUltimate: false,
  },
  {
    id: "phoenix_spirit",
    name: "Phoenix Spirit",
    path: "phoenix",
    tier: 5,
    description: "Ascend to your true form. Golden feathers blaze, and you cannot be defeated.",
    effect: "Enter Phoenix Form for 15 seconds: +40% all stats, regenerate 5% HP per second.",
    cost: 5,
    requiredLevel: 75,
    prerequisite: "benediction",
    icon: "Crown",
    cooldown: 60,
    duration: 15,
    stats: { str: 3, def: 3, agi: 3, wis: 4, hp: 25 },
    isPassive: false,
    isUltimate: true,
  },
  {
    id: "rebirth",
    name: "Rebirth",
    path: "phoenix",
    tier: 5,
    description: "The ultimate expression of phoenix power. From ash, you rise once more.",
    effect: "When defeated, automatically revive with 50% HP. Once per battle.",
    cost: 5,
    requiredLevel: 100,
    prerequisite: "phoenix_spirit",
    icon: "RefreshCw",
    stats: { hp: 30, sta: 20 },
    isPassive: true,
    isUltimate: true,
  },
];

// ============================================================
// EXPORTS
// ============================================================

export const SKILLS: Skill[] = [...DRAGON_SKILLS, ...TIGER_SKILLS, ...PHOENIX_SKILLS];

export function getSkillById(id: string): Skill | undefined {
  return SKILLS.find((s) => s.id === id);
}

export function getSkillsByPath(path: SkillPath): Skill[] {
  return SKILLS.filter((s) => s.path === path);
}

export function getSkillPrerequisites(skillId: string): Skill[] {
  const chain: Skill[] = [];
  let current = getSkillById(skillId);
  while (current?.prerequisite) {
    const prereq = getSkillById(current.prerequisite);
    if (!prereq) break;
    chain.unshift(prereq);
    current = prereq;
  }
  return chain;
}

// -------------------------------------------------------
// Display helpers
// -------------------------------------------------------

export const PATH_COLORS: Record<SkillPath, string> = {
  dragon: "#ff3366",
  tiger: "#00f0ff",
  phoenix: "#FFD700",
};

export const PATH_LABELS: Record<SkillPath, string> = {
  dragon: "Dragon Path",
  tiger: "Tiger Path",
  phoenix: "Phoenix Path",
};

export const PATH_DESCRIPTIONS: Record<SkillPath, string> = {
  dragon: "Masters of offensive combat. High damage, critical strikes, and relentless aggression.",
  tiger: "Masters of endurance and retaliation. Absorb punishment and strike back harder.",
  phoenix: "Masters of resilience and renewal. Heal, empower, and rise from defeat.",
};
