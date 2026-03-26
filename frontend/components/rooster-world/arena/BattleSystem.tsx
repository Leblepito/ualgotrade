"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import ArenaScene from "./ArenaScene";
import BattleHUD from "./BattleHUD";
import BattleAnimation from "./BattleAnimation";
import { getSkillById, type Skill } from "@/lib/rooster-world/skills";

// ============================================================
// TYPES
// ============================================================

interface CharacterInput {
  name: string;
  breed: string;
  level: number;
  stats: Record<string, number>;
  skills: string[];
  equipment: Record<string, number>;
}

interface BattleSystemProps {
  playerCharacter: CharacterInput;
  opponentCharacter: CharacterInput;
  mode: "quick" | "ranked" | "tournament";
  onComplete: (result: {
    winner: "player" | "opponent";
    xp: number;
    gold: number;
    eloDelta: number;
  }) => void;
}

type Phase = "select" | "animate" | "result" | "gameover";

interface FighterState {
  name: string;
  breed: string;
  level: number;
  hp: number;
  maxHp: number;
  sta: number;
  maxSta: number;
}

interface BattleLogEntry {
  turn: number;
  text: string;
  type: "damage" | "heal" | "dodge" | "block" | "crit" | "info" | "ko";
}

interface AnimAction {
  actor: "player" | "opponent";
  type: string;
  damage?: number;
  isCrit?: boolean;
  isDodged?: boolean;
  heal?: number;
}

interface SkillCooldowns {
  [skillId: string]: number;
}

// ============================================================
// BATTLE ENGINE — resolve / AI / rewards
// ============================================================

function calcMaxHp(stats: Record<string, number>, equip: Record<string, number>): number {
  const vit = stats.vitality ?? stats.hp ?? 10;
  const str = stats.strength ?? stats.str ?? 10;
  return 100 + vit * 3 + str + (equip.hp ?? 0);
}

function calcMaxSta(stats: Record<string, number>): number {
  const sta = stats.stamina ?? stats.sta ?? 10;
  const agi = stats.agility ?? stats.agi ?? 10;
  return 50 + sta * 2 + agi;
}

function calcAttackDmg(
  attacker: { stats: Record<string, number>; equipment: Record<string, number> },
  defender: { stats: Record<string, number>; equipment: Record<string, number> }
): { damage: number; isCrit: boolean } {
  const str = attacker.stats.strength ?? attacker.stats.str ?? 10;
  const agi = attacker.stats.agility ?? attacker.stats.agi ?? 10;
  const atkBonus = attacker.equipment.attack ?? 0;
  const rawAtk = str * 1.5 + agi * 0.5 + atkBonus;

  const def = defender.stats.defense ?? defender.stats.def ?? 5;
  const defBonus = defender.equipment.defense ?? 0;
  const rawDef = def * 0.7 + defBonus;

  const critChance = Math.min(0.35, (attacker.stats.crit ?? 0) * 0.01 + agi * 0.005);
  const isCrit = Math.random() < critChance;
  const variance = (Math.random() - 0.5) * 6;
  let damage = Math.max(1, Math.round(rawAtk - rawDef + variance));
  if (isCrit) damage = Math.round(damage * 1.8);

  return { damage, isCrit };
}

function calcDodgeChance(stats: Record<string, number>): number {
  const agi = stats.agility ?? stats.agi ?? 10;
  const cha = stats.charm ?? stats.cha ?? 5;
  return Math.min(0.5, agi * 0.006 + cha * 0.003 + 0.1);
}

function calcDefendBlock(stats: Record<string, number>): { blockPct: number; healAmt: number } {
  const def = stats.defense ?? stats.def ?? 5;
  const vit = stats.vitality ?? stats.hp ?? 10;
  return {
    blockPct: Math.min(0.6, 0.3 + def * 0.005),
    healAmt: Math.round(vit * 0.3),
  };
}

function getAIAction(
  opponentHp: number,
  opponentMaxHp: number,
  opponentSta: number,
  skills: string[],
  cooldowns: SkillCooldowns
): { type: string; skillId?: string } {
  const hpPct = opponentHp / opponentMaxHp;

  // Low HP -> more likely to defend or heal
  if (hpPct < 0.3 && opponentSta >= 5 && Math.random() < 0.5) {
    return { type: "defend" };
  }

  // Try to use a skill if available
  if (skills.length > 0 && Math.random() < 0.35) {
    const available = skills.filter((s) => !cooldowns[s] || cooldowns[s] <= 0);
    if (available.length > 0) {
      const chosen = available[Math.floor(Math.random() * available.length)];
      return { type: "skill", skillId: chosen };
    }
  }

  // Dodge occasionally
  if (opponentSta >= 8 && Math.random() < 0.2) {
    return { type: "dodge" };
  }

  // Default to attack
  if (opponentSta >= 10) {
    return { type: "attack" };
  }

  // Low stamina fallback
  return { type: "defend" };
}

function checkGameOver(player: FighterState, opponent: FighterState): "player" | "opponent" | null {
  if (player.hp <= 0) return "opponent";
  if (opponent.hp <= 0) return "player";
  return null;
}

function calculateRewards(
  winner: "player" | "opponent",
  mode: "quick" | "ranked" | "tournament",
  playerLevel: number,
  opponentLevel: number
): { xp: number; gold: number; eloDelta: number } {
  const levelDiff = opponentLevel - playerLevel;
  const baseXp = mode === "tournament" ? 120 : mode === "ranked" ? 80 : 50;
  const baseGold = mode === "tournament" ? 60 : mode === "ranked" ? 40 : 20;
  const baseElo = mode === "ranked" || mode === "tournament" ? 25 : 0;

  const multiplier = winner === "player" ? 1 : 0.3;
  const levelBonus = Math.max(0.5, 1 + levelDiff * 0.05);
  const sign = winner === "player" ? 1 : -1;

  return {
    xp: Math.round(baseXp * multiplier * levelBonus),
    gold: Math.round(baseGold * multiplier * levelBonus),
    eloDelta: Math.round(baseElo * sign * levelBonus),
  };
}

// ============================================================
// RESOLVE ACTIONS — apply a turn's worth of actions
// ============================================================

interface TurnResult {
  playerDelta: Partial<FighterState>;
  opponentDelta: Partial<FighterState>;
  animations: AnimAction[];
  logEntries: BattleLogEntry[];
  comboPlayer: number;
  comboOpponent: number;
}

function resolveActions(
  playerAction: { type: string; skillId?: string },
  opponentAction: { type: string; skillId?: string },
  player: FighterState,
  opponent: FighterState,
  playerChar: CharacterInput,
  opponentChar: CharacterInput,
  turn: number,
  comboPlayer: number,
  comboOpponent: number
): TurnResult {
  const anims: AnimAction[] = [];
  const logs: BattleLogEntry[] = [];
  let pHp = 0;
  let pSta = 0;
  let oHp = 0;
  let oSta = 0;
  let cp = comboPlayer;
  let co = comboOpponent;

  // --- Player action ---
  if (playerAction.type === "attack") {
    pSta -= 10;
    const { damage, isCrit } = calcAttackDmg(playerChar, opponentChar);
    oHp -= damage;
    cp++;
    anims.push({ actor: "player", type: "attack", damage, isCrit });
    logs.push({
      turn,
      text: `${player.name} attacks for ${damage} damage${isCrit ? " (CRIT!)" : ""}!`,
      type: isCrit ? "crit" : "damage",
    });
  } else if (playerAction.type === "defend") {
    pSta -= 5;
    const { healAmt } = calcDefendBlock(playerChar.stats);
    pHp += healAmt;
    cp = 0;
    anims.push({ actor: "player", type: "defend", heal: healAmt });
    logs.push({ turn, text: `${player.name} defends and heals ${healAmt} HP.`, type: "block" });
  } else if (playerAction.type === "dodge") {
    pSta -= 8;
    cp = 0;
    anims.push({ actor: "player", type: "dodge" });
    logs.push({ turn, text: `${player.name} readies an evasive maneuver.`, type: "info" });
  } else if (playerAction.type === "skill" && playerAction.skillId) {
    const sk = getSkillById(playerAction.skillId);
    const skDmg = sk?.damage ?? 30;
    const skCost = sk?.cost ? sk.cost * 5 : 15;
    pSta -= skCost;
    oHp -= skDmg;
    cp++;
    anims.push({ actor: "player", type: sk?.name ?? playerAction.skillId, damage: skDmg, isCrit: false });
    logs.push({ turn, text: `${player.name} uses ${sk?.name ?? "Skill"} for ${skDmg} damage!`, type: "damage" });
  }

  // --- Opponent action ---
  if (opponentAction.type === "attack") {
    oSta -= 10;
    // Check if player dodged
    if (playerAction.type === "dodge") {
      const dodgePct = calcDodgeChance(playerChar.stats);
      if (Math.random() < dodgePct) {
        co = 0;
        anims.push({ actor: "opponent", type: "attack", damage: 0, isDodged: true });
        logs.push({ turn, text: `${player.name} dodges ${opponent.name}'s attack!`, type: "dodge" });
      } else {
        const { damage, isCrit } = calcAttackDmg(opponentChar, playerChar);
        const blocked = (playerAction.type as string) === "defend" ? calcDefendBlock(playerChar.stats).blockPct : 0;
        const finalDmg = Math.round(damage * (1 - blocked));
        pHp -= finalDmg;
        co++;
        anims.push({ actor: "opponent", type: "attack", damage: finalDmg, isCrit });
        logs.push({
          turn,
          text: `${opponent.name} attacks ${player.name} for ${finalDmg}${isCrit ? " (CRIT!)" : ""}!`,
          type: isCrit ? "crit" : "damage",
        });
      }
    } else {
      const { damage, isCrit } = calcAttackDmg(opponentChar, playerChar);
      const blocked = playerAction.type === "defend" ? calcDefendBlock(playerChar.stats).blockPct : 0;
      const finalDmg = Math.round(damage * (1 - blocked));
      pHp -= finalDmg;
      co++;
      anims.push({ actor: "opponent", type: "attack", damage: finalDmg, isCrit });
      logs.push({
        turn,
        text: `${opponent.name} attacks for ${finalDmg}${isCrit ? " (CRIT!)" : ""}${blocked > 0 ? " (partially blocked)" : ""}!`,
        type: isCrit ? "crit" : "damage",
      });
    }
  } else if (opponentAction.type === "defend") {
    oSta -= 5;
    const { healAmt } = calcDefendBlock(opponentChar.stats);
    oHp += healAmt;
    co = 0;
    anims.push({ actor: "opponent", type: "defend", heal: healAmt });
    logs.push({ turn, text: `${opponent.name} defends and heals ${healAmt} HP.`, type: "block" });
  } else if (opponentAction.type === "dodge") {
    oSta -= 8;
    co = 0;
    // If player attacked, check dodge
    if (playerAction.type === "attack" || (playerAction.type === "skill" && playerAction.skillId)) {
      const dodgePct = calcDodgeChance(opponentChar.stats);
      if (Math.random() < dodgePct) {
        // Undo player damage to opponent
        const lastPlayerAnim = anims.find((a) => a.actor === "player" && a.damage);
        if (lastPlayerAnim?.damage) {
          oHp += lastPlayerAnim.damage;
          lastPlayerAnim.damage = 0;
          lastPlayerAnim.isDodged = true;
        }
        anims.push({ actor: "opponent", type: "dodge", isDodged: true });
        logs.push({ turn, text: `${opponent.name} dodges the attack!`, type: "dodge" });
      }
    }
  } else if (opponentAction.type === "skill" && opponentAction.skillId) {
    const sk = getSkillById(opponentAction.skillId);
    const skDmg = sk?.damage ?? 25;
    const skCost = sk?.cost ? sk.cost * 5 : 15;
    oSta -= skCost;
    pHp -= skDmg;
    co++;
    anims.push({ actor: "opponent", type: sk?.name ?? opponentAction.skillId, damage: skDmg });
    logs.push({ turn, text: `${opponent.name} uses ${sk?.name ?? "Skill"} for ${skDmg}!`, type: "damage" });
  }

  // Combo fury trigger at 3
  if (cp >= 3) {
    const furyDmg = Math.round(15 + (playerChar.stats.strength ?? playerChar.stats.str ?? 10) * 0.5);
    oHp -= furyDmg;
    anims.push({ actor: "player", type: "combo_fury", damage: furyDmg });
    logs.push({ turn, text: `COMBO FURY! ${player.name} unleashes bonus ${furyDmg} damage!`, type: "crit" });
    cp = 0;
  }
  if (co >= 3) {
    const furyDmg = Math.round(15 + (opponentChar.stats.strength ?? opponentChar.stats.str ?? 10) * 0.5);
    pHp -= furyDmg;
    anims.push({ actor: "opponent", type: "combo_fury", damage: furyDmg });
    logs.push({ turn, text: `COMBO FURY! ${opponent.name} unleashes bonus ${furyDmg} damage!`, type: "crit" });
    co = 0;
  }

  // STA regen per turn
  pSta += 3;
  oSta += 3;

  return {
    playerDelta: { hp: pHp, sta: pSta },
    opponentDelta: { hp: oHp, sta: oSta },
    animations: anims,
    logEntries: logs,
    comboPlayer: cp,
    comboOpponent: co,
  };
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function BattleSystem({
  playerCharacter,
  opponentCharacter,
  mode,
  onComplete,
}: BattleSystemProps) {
  // ----- FIGHTER STATE -----
  const playerMaxHp = useMemo(() => calcMaxHp(playerCharacter.stats, playerCharacter.equipment), [playerCharacter]);
  const playerMaxSta = useMemo(() => calcMaxSta(playerCharacter.stats), [playerCharacter]);
  const oppMaxHp = useMemo(() => calcMaxHp(opponentCharacter.stats, opponentCharacter.equipment), [opponentCharacter]);
  const oppMaxSta = useMemo(() => calcMaxSta(opponentCharacter.stats), [opponentCharacter]);

  const [player, setPlayer] = useState<FighterState>({
    name: playerCharacter.name,
    breed: playerCharacter.breed,
    level: playerCharacter.level,
    hp: playerMaxHp,
    maxHp: playerMaxHp,
    sta: playerMaxSta,
    maxSta: playerMaxSta,
  });

  const [opponent, setOpponent] = useState<FighterState>({
    name: opponentCharacter.name,
    breed: opponentCharacter.breed,
    level: opponentCharacter.level,
    hp: oppMaxHp,
    maxHp: oppMaxHp,
    sta: oppMaxSta,
    maxSta: oppMaxSta,
  });

  // ----- BATTLE STATE -----
  const [turn, setTurn] = useState(1);
  const [phase, setPhase] = useState<Phase>("select");
  const [timer, setTimer] = useState(5);
  const [log, setLog] = useState<BattleLogEntry[]>([]);
  const [comboCounter, setComboCounter] = useState({ player: 0, opponent: 0 });
  const [currentAction, setCurrentAction] = useState<{ actor: "player" | "opponent"; type: string } | undefined>();
  const [animAction, setAnimAction] = useState<AnimAction | null>(null);
  const [animQueue, setAnimQueue] = useState<AnimAction[]>([]);
  const [winner, setWinner] = useState<"player" | "opponent" | null>(null);
  const [skillCooldowns, setSkillCooldowns] = useState<SkillCooldowns>({});
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ----- PLAYER SKILLS (resolve from IDs) -----
  const playerSkills = useMemo(() => {
    return playerCharacter.skills.map((id) => {
      const sk = getSkillById(id);
      return {
        id,
        name: sk?.name ?? id,
        cost: sk?.cost ? sk.cost * 5 : 15,
        cooldown: sk?.cooldown ?? 0,
        currentCooldown: skillCooldowns[id] ?? 0,
      };
    }).filter((s) => {
      const sk = getSkillById(s.id);
      return sk && !sk.isPassive;
    });
  }, [playerCharacter.skills, skillCooldowns]);

  // ----- TIMER -----
  useEffect(() => {
    if (phase !== "select") return;
    setTimer(5);
    timerRef.current = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 0.2) return 0;
        return Math.max(0, prev - 0.1);
      });
    }, 100);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase, turn]);

  // Auto-defend on timeout
  useEffect(() => {
    if (timer <= 0 && phase === "select") {
      handleAction({ type: "defend" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer, phase]);

  // ----- ACTION HANDLER -----
  const handleAction = useCallback(
    (action: { type: string; skillId?: string }) => {
      if (phase !== "select") return;
      if (timerRef.current) clearInterval(timerRef.current);

      // AI picks
      const aiAction = getAIAction(
        opponent.hp,
        opponent.maxHp,
        opponent.sta,
        opponentCharacter.skills,
        skillCooldowns
      );

      // Resolve
      const result = resolveActions(
        action,
        aiAction,
        player,
        opponent,
        playerCharacter,
        opponentCharacter,
        turn,
        comboCounter.player,
        comboCounter.opponent
      );

      // Queue animations
      setAnimQueue(result.animations);
      setLog((prev) => [...prev, ...result.logEntries]);
      setComboCounter({ player: result.comboPlayer, opponent: result.comboOpponent });

      // Apply deltas
      setPlayer((prev) => ({
        ...prev,
        hp: Math.max(0, Math.min(prev.maxHp, prev.hp + (result.playerDelta.hp ?? 0))),
        sta: Math.max(0, Math.min(prev.maxSta, prev.sta + (result.playerDelta.sta ?? 0))),
      }));
      setOpponent((prev) => ({
        ...prev,
        hp: Math.max(0, Math.min(prev.maxHp, prev.hp + (result.opponentDelta.hp ?? 0))),
        sta: Math.max(0, Math.min(prev.maxSta, prev.sta + (result.opponentDelta.sta ?? 0))),
      }));

      // Update cooldowns
      setSkillCooldowns((prev) => {
        const next = { ...prev };
        // Decrement all
        for (const k of Object.keys(next)) {
          if (next[k] > 0) next[k]--;
        }
        // Set used skill cooldown
        if (action.skillId) {
          const sk = getSkillById(action.skillId);
          if (sk?.cooldown) next[action.skillId] = Math.ceil(sk.cooldown / 5);
        }
        if (aiAction.skillId) {
          const sk = getSkillById(aiAction.skillId);
          if (sk?.cooldown) next[aiAction.skillId] = Math.ceil(sk.cooldown / 5);
        }
        return next;
      });

      // Move to animate phase
      setPhase("animate");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phase, player, opponent, turn, comboCounter, skillCooldowns]
  );

  // ----- ANIMATION QUEUE PROCESSING -----
  useEffect(() => {
    if (phase !== "animate") return;
    if (animQueue.length > 0) {
      const [next, ...rest] = animQueue;
      setAnimAction(next);
      setCurrentAction({ actor: next.actor, type: next.type });
      setAnimQueue(rest);
    } else {
      // All animations done -> check game over or next turn
      setAnimAction(null);
      setCurrentAction(undefined);

      const gameResult = checkGameOver(player, opponent);
      if (gameResult) {
        // Play KO animation
        setAnimAction({ actor: gameResult === "opponent" ? "player" : "opponent", type: "ko" });
        setWinner(gameResult);
        setPhase("gameover");
        setLog((prev) => [
          ...prev,
          {
            turn,
            text: `${gameResult === "player" ? player.name : opponent.name} wins!`,
            type: "ko",
          },
        ]);
      } else {
        setPhase("result");
        // Brief delay then next turn
        setTimeout(() => {
          setTurn((t) => t + 1);
          setPhase("select");
        }, 500);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, animQueue.length]);

  const handleAnimComplete = useCallback(() => {
    if (phase === "gameover" && winner) {
      // After KO animation, trigger onComplete
      const rewards = calculateRewards(winner, mode, playerCharacter.level, opponentCharacter.level);
      onComplete({ winner, ...rewards });
      return;
    }
    // Trigger next animation in queue
    if (animQueue.length > 0) {
      const [next, ...rest] = animQueue;
      setAnimAction(next);
      setCurrentAction({ actor: next.actor, type: next.type });
      setAnimQueue(rest);
    } else {
      setAnimAction(null);
      setCurrentAction(undefined);
      // Check game over
      const gameResult = checkGameOver(player, opponent);
      if (gameResult) {
        setAnimAction({ actor: gameResult === "opponent" ? "player" : "opponent", type: "ko" });
        setWinner(gameResult);
        setPhase("gameover");
      } else if (phase === "animate") {
        setPhase("result");
        setTimeout(() => {
          setTurn((t) => t + 1);
          setPhase("select");
        }, 500);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, animQueue, winner, player, opponent]);

  // ----- GAME OVER OVERLAY -----
  const gameOverOverlay = useMemo(() => {
    if (phase !== "gameover" || !winner) return null;
    const rewards = calculateRewards(winner, mode, playerCharacter.level, opponentCharacter.level);
    const isVictory = winner === "player";

    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm">
        <div
          className="flex flex-col items-center gap-4 p-8 rounded-2xl border"
          style={{
            background: "rgba(0,0,0,0.9)",
            borderColor: isVictory ? "rgba(255,215,0,0.3)" : "rgba(255,51,102,0.3)",
            minWidth: "320px",
          }}
        >
          <span
            className="text-4xl font-black"
            style={{
              color: isVictory ? "#FFD700" : "#ff3366",
              textShadow: `0 0 20px ${isVictory ? "rgba(255,215,0,0.5)" : "rgba(255,51,102,0.5)"}`,
            }}
          >
            {isVictory ? "VICTORY!" : "DEFEAT"}
          </span>
          <span className="text-lg text-white font-semibold">
            {isVictory ? player.name : opponent.name} wins!
          </span>

          <div className="flex gap-6 mt-2">
            <div className="flex flex-col items-center">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider">XP</span>
              <span className="text-xl font-bold" style={{ color: "#00f0ff" }}>
                +{rewards.xp}
              </span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider">Gold</span>
              <span className="text-xl font-bold" style={{ color: "#FFD700" }}>
                +{rewards.gold}
              </span>
            </div>
            {rewards.eloDelta !== 0 && (
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">Rating</span>
                <span
                  className="text-xl font-bold"
                  style={{ color: rewards.eloDelta > 0 ? "#00ff88" : "#ff3366" }}
                >
                  {rewards.eloDelta > 0 ? "+" : ""}{rewards.eloDelta}
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => onComplete({ winner, ...rewards })}
            className="mt-4 px-8 py-3 rounded-xl font-bold text-white transition-all hover:scale-105"
            style={{
              background: "linear-gradient(135deg, #00f0ff, #0080ff)",
              boxShadow: "0 0 20px rgba(0,240,255,0.3)",
            }}
          >
            Continue
          </button>
        </div>
      </div>
    );
  }, [phase, winner, player.name, opponent.name, mode, playerCharacter.level, opponentCharacter.level, onComplete]);

  // ----- RENDER -----
  return (
    <div className="fixed inset-0 z-30 bg-black">
      {/* 3D Arena */}
      <Canvas
        camera={{ fov: 50, near: 0.1, far: 100 }}
        style={{ width: "100%", height: "100%" }}
        gl={{ antialias: true }}
      >
        <ArenaScene
          playerBreed={playerCharacter.breed}
          opponentBreed={opponentCharacter.breed}
          currentAction={currentAction}
          comboActive={comboCounter.player >= 2 || comboCounter.opponent >= 2}
        />
      </Canvas>

      {/* HUD Overlay */}
      <BattleHUD
        state={{
          turn,
          phase,
          timer,
          player,
          opponent,
          log,
          comboCounter,
        }}
        onAction={handleAction}
        playerSkills={playerSkills}
      />

      {/* Battle Animation Effects */}
      <BattleAnimation action={animAction} onComplete={handleAnimComplete} />

      {/* Game Over Overlay */}
      {gameOverOverlay}
    </div>
  );
}
