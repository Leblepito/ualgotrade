"use client";

import { useState, useEffect, useCallback, useMemo } from "react";

// ============================================================
// Types
// ============================================================

interface SkillTreePanelProps {
  unlockedSkills: string[];
  availablePoints: number;
  playerLevel: number;
  onUnlock: (skillId: string) => void;
  onClose: () => void;
}

type SkillPath = "dragon" | "tiger" | "phoenix";
type SkillType = "passive" | "active" | "ultimate";

interface SkillNode {
  id: string;
  name: string;
  icon: string;
  type: SkillType;
  description: string;
  effect: string;
  cost: number;
  requiredLevel: number;
  prereqId: string | null;
  cooldown?: number;
  damage?: number;
  duration?: number;
}

// ============================================================
// Skill definitions — 10 per path, 30 total
// ============================================================

const PATH_CONFIG: Record<SkillPath, { label: string; icon: string; accent: string; accentBg: string }> = {
  dragon: { label: "Dragon", icon: "🐉", accent: "#ff3366", accentBg: "rgba(255,51,102,0.15)" },
  tiger: { label: "Tiger", icon: "🐯", accent: "#00f0ff", accentBg: "rgba(0,240,255,0.15)" },
  phoenix: { label: "Phoenix", icon: "🔥", accent: "#FFD700", accentBg: "rgba(255,215,0,0.15)" },
};

const SKILL_TREES: Record<SkillPath, SkillNode[]> = {
  dragon: [
    { id: "d1", name: "Iron Talon", icon: "🦶", type: "passive", description: "Harden talons through intense training.", effect: "+5% base STR", cost: 1, requiredLevel: 1, prereqId: null },
    { id: "d2", name: "Dragon Stance", icon: "🥋", type: "active", description: "Adopt the ancient dragon fighting posture.", effect: "+10% ATK for 3 rounds", cost: 1, requiredLevel: 3, prereqId: "d1", cooldown: 5, duration: 3 },
    { id: "d3", name: "Flame Spur", icon: "🔥", type: "passive", description: "Spurs glow with inner fire.", effect: "Attacks apply 2 burn damage / round", cost: 1, requiredLevel: 5, prereqId: "d2" },
    { id: "d4", name: "Crushing Blow", icon: "💥", type: "active", description: "A devastating overhead talon strike.", effect: "150% ATK single-target damage", cost: 2, requiredLevel: 8, prereqId: "d3", cooldown: 4, damage: 150 },
    { id: "d5", name: "Blood Fury", icon: "🩸", type: "passive", description: "Gain power as health drops.", effect: "+1% ATK per 5% HP missing", cost: 2, requiredLevel: 10, prereqId: "d4" },
    { id: "d6", name: "Scale Breaker", icon: "⚔️", type: "active", description: "Strike that ignores a portion of armor.", effect: "Ignores 30% enemy DEF", cost: 2, requiredLevel: 13, prereqId: "d5", cooldown: 3, damage: 120 },
    { id: "d7", name: "Berserker Spirit", icon: "👹", type: "passive", description: "Channel primal rage in combat.", effect: "Crit rate +15% when HP below 40%", cost: 2, requiredLevel: 16, prereqId: "d6" },
    { id: "d8", name: "Earthquake Stomp", icon: "🌋", type: "active", description: "Slam the ground with titanic force.", effect: "AoE 80% ATK, stuns for 1 round", cost: 3, requiredLevel: 19, prereqId: "d7", cooldown: 6, damage: 80, duration: 1 },
    { id: "d9", name: "Dragon Heart", icon: "❤️‍🔥", type: "passive", description: "Heart of a dragon beats within.", effect: "+20% max HP, +10% all damage", cost: 3, requiredLevel: 22, prereqId: "d8" },
    { id: "d10", name: "Wrath of Ryujin", icon: "🐲", type: "ultimate", description: "Unleash the dragon god's fury. The battlefield trembles.", effect: "300% ATK to all enemies + 5-round burn", cost: 5, requiredLevel: 25, prereqId: "d9", cooldown: 12, damage: 300, duration: 5 },
  ],
  tiger: [
    { id: "t1", name: "Swift Feathers", icon: "💨", type: "passive", description: "Lighter feathers for faster movement.", effect: "+5% base AGI", cost: 1, requiredLevel: 1, prereqId: null },
    { id: "t2", name: "Shadow Step", icon: "👤", type: "active", description: "Dash through shadows to avoid attacks.", effect: "Dodge next 2 incoming attacks", cost: 1, requiredLevel: 3, prereqId: "t1", cooldown: 4, duration: 2 },
    { id: "t3", name: "Keen Eye", icon: "👁️", type: "passive", description: "Predict enemy movement patterns.", effect: "+10% dodge chance", cost: 1, requiredLevel: 5, prereqId: "t2" },
    { id: "t4", name: "Tiger Pounce", icon: "🐅", type: "active", description: "Lightning-fast strike from blind spot.", effect: "130% ATK, guaranteed crit if enemy missed last attack", cost: 2, requiredLevel: 8, prereqId: "t3", cooldown: 3, damage: 130 },
    { id: "t5", name: "Evasion Mastery", icon: "🌀", type: "passive", description: "Turn defense into offense.", effect: "After dodging: next attack +25% damage", cost: 2, requiredLevel: 10, prereqId: "t4" },
    { id: "t6", name: "Wind Slash", icon: "🌪️", type: "active", description: "Razor-sharp wind trail from wing sweep.", effect: "110% ATK, reduces enemy AGI by 15%", cost: 2, requiredLevel: 13, prereqId: "t5", cooldown: 3, damage: 110, duration: 2 },
    { id: "t7", name: "Phantom Feathers", icon: "🪶", type: "passive", description: "Leave afterimages that confuse opponents.", effect: "20% chance enemy attacks miss completely", cost: 2, requiredLevel: 16, prereqId: "t6" },
    { id: "t8", name: "Blade Dance", icon: "💃", type: "active", description: "A flurry of rapid strikes.", effect: "5 hits at 40% ATK each", cost: 3, requiredLevel: 19, prereqId: "t7", cooldown: 5, damage: 200 },
    { id: "t9", name: "Tiger Soul", icon: "🐯", type: "passive", description: "Spirit of the white tiger resides within.", effect: "+20% AGI, +15% crit damage", cost: 3, requiredLevel: 22, prereqId: "t8" },
    { id: "t10", name: "Thousand Talons", icon: "⚡", type: "ultimate", description: "Move faster than the eye can follow. Strike from everywhere at once.", effect: "10 hits at 50% ATK, each with 50% crit chance", cost: 5, requiredLevel: 25, prereqId: "t9", cooldown: 12, damage: 500 },
  ],
  phoenix: [
    { id: "p1", name: "Inner Light", icon: "✨", type: "passive", description: "A warm glow emanates from within.", effect: "+5% base WIS", cost: 1, requiredLevel: 1, prereqId: null },
    { id: "p2", name: "Healing Crow", icon: "🌅", type: "active", description: "A melodic crow that mends wounds.", effect: "Restore 20% max HP", cost: 1, requiredLevel: 3, prereqId: "p1", cooldown: 4 },
    { id: "p3", name: "Aura Shield", icon: "🛡️", type: "passive", description: "Spiritual barrier absorbs damage.", effect: "+10% damage reduction", cost: 1, requiredLevel: 5, prereqId: "p2" },
    { id: "p4", name: "Purifying Flame", icon: "🕯️", type: "active", description: "Cleansing fire that removes debuffs.", effect: "Remove all debuffs + heal 10% HP", cost: 2, requiredLevel: 8, prereqId: "p3", cooldown: 5 },
    { id: "p5", name: "Wisdom of Ages", icon: "📖", type: "passive", description: "Ancient knowledge flows through you.", effect: "All skill cooldowns reduced by 1 round", cost: 2, requiredLevel: 10, prereqId: "p4" },
    { id: "p6", name: "Solar Flare", icon: "☀️", type: "active", description: "Blind enemies with brilliant light.", effect: "90% ATK + blinds enemy for 2 rounds (-30% accuracy)", cost: 2, requiredLevel: 13, prereqId: "p5", cooldown: 4, damage: 90, duration: 2 },
    { id: "p7", name: "Life Drain", icon: "💚", type: "passive", description: "Siphon life force from opponents.", effect: "Heal 8% of all damage dealt", cost: 2, requiredLevel: 16, prereqId: "p6" },
    { id: "p8", name: "Phoenix Wing", icon: "🪽", type: "active", description: "Wrap allies in protective phoenix feathers.", effect: "Shield absorbs next 100 damage + reflect 20%", cost: 3, requiredLevel: 19, prereqId: "p7", cooldown: 6 },
    { id: "p9", name: "Eternal Ember", icon: "🔥", type: "passive", description: "The ember of the first phoenix burns within.", effect: "Auto-revive once per battle with 30% HP", cost: 3, requiredLevel: 22, prereqId: "p8" },
    { id: "p10", name: "Phoenix Ascension", icon: "🦅", type: "ultimate", description: "Rise as a true phoenix. Death itself bows before you.", effect: "Full HP restore + immunity for 3 rounds + 200% ATK burst", cost: 5, requiredLevel: 25, prereqId: "p9", cooldown: 15, damage: 200, duration: 3 },
  ],
};

// ============================================================
// Helpers
// ============================================================

function getSkillState(
  skill: SkillNode,
  unlockedSkills: string[],
  availablePoints: number,
  playerLevel: number,
): "unlocked" | "available" | "locked_level" | "locked_prereq" {
  if (unlockedSkills.includes(skill.id)) return "unlocked";
  if (skill.prereqId && !unlockedSkills.includes(skill.prereqId)) return "locked_prereq";
  if (playerLevel < skill.requiredLevel) return "locked_level";
  if (availablePoints < skill.cost) return "locked_prereq"; // not enough points, treat as locked
  return "available";
}

const TYPE_BADGES: Record<SkillType, { label: string; bg: string; text: string }> = {
  passive: { label: "Passive", bg: "rgba(0,255,136,0.12)", text: "#00ff88" },
  active: { label: "Active", bg: "rgba(0,240,255,0.12)", text: "#00f0ff" },
  ultimate: { label: "Ultimate", bg: "rgba(255,215,0,0.12)", text: "#FFD700" },
};

// ============================================================
// Sub-components
// ============================================================

function SkillNodeCircle({
  skill,
  state,
  isSelected,
  pathAccent,
  onClick,
}: {
  skill: SkillNode;
  state: "unlocked" | "available" | "locked_level" | "locked_prereq";
  isSelected: boolean;
  pathAccent: string;
  onClick: () => void;
}) {
  const isLocked = state === "locked_level" || state === "locked_prereq";

  return (
    <button
      onClick={onClick}
      className="group relative flex flex-col items-center gap-1.5"
      aria-label={skill.name}
    >
      {/* Node circle */}
      <div
        className="relative flex h-12 w-12 items-center justify-center rounded-full border-2 transition-all duration-300"
        style={{
          borderColor: state === "unlocked"
            ? pathAccent
            : state === "available"
              ? pathAccent
              : "rgba(255,255,255,0.1)",
          background: state === "unlocked"
            ? `${pathAccent}25`
            : isLocked
              ? "rgba(255,255,255,0.02)"
              : "rgba(255,255,255,0.05)",
          filter: isLocked ? "grayscale(0.8)" : "none",
          boxShadow: isSelected
            ? `0 0 20px ${pathAccent}55, 0 0 40px ${pathAccent}22`
            : state === "available"
              ? `0 0 12px ${pathAccent}33`
              : "none",
          animation: state === "available" ? "pulse-glow 2s ease-in-out infinite" : "none",
        }}
      >
        <span className={`text-lg ${isLocked ? "opacity-30" : ""}`}>{skill.icon}</span>

        {/* Unlocked checkmark */}
        {state === "unlocked" && (
          <div
            className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-bold text-black"
            style={{ backgroundColor: pathAccent }}
          >
            ✓
          </div>
        )}

        {/* Lock overlay for level locked */}
        {state === "locked_level" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
            <span className="text-[10px] font-bold text-amber-400">🔒</span>
          </div>
        )}

        {/* Chain overlay for prereq locked */}
        {state === "locked_prereq" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
            <span className="text-[10px] text-slate-500">⛓️</span>
          </div>
        )}
      </div>

      {/* Skill name */}
      <span
        className="max-w-[80px] truncate text-center text-[10px] font-medium transition-colors"
        style={{
          color: state === "unlocked" ? pathAccent : isLocked ? "rgb(100,116,139)" : "rgb(203,213,225)",
        }}
      >
        {skill.name}
      </span>

      {/* Level badge for locked */}
      {state === "locked_level" && (
        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-400">
          Lv.{skill.requiredLevel}
        </span>
      )}
    </button>
  );
}

function SkillDetail({
  skill,
  state,
  pathAccent,
  onUnlock,
}: {
  skill: SkillNode;
  state: "unlocked" | "available" | "locked_level" | "locked_prereq";
  pathAccent: string;
  onUnlock: () => void;
}) {
  const typeBadge = TYPE_BADGES[skill.type];

  return (
    <div className="flex h-full flex-col">
      {/* Skill name */}
      <h3 className="text-xl font-bold" style={{ color: pathAccent }}>
        {skill.icon} {skill.name}
      </h3>

      {/* Type badge */}
      <div className="mt-2 flex items-center gap-2">
        <span
          className="rounded-lg px-2.5 py-1 text-[11px] font-bold"
          style={{
            backgroundColor: typeBadge.bg,
            color: typeBadge.text,
            border: `1px solid ${typeBadge.text}33`,
          }}
        >
          {typeBadge.label}
        </span>
        <span className="rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] text-slate-400 border border-white/[0.06]">
          Lv. {skill.requiredLevel}+
        </span>
      </div>

      {/* Description */}
      <p className="mt-4 text-sm leading-relaxed text-slate-300">{skill.description}</p>

      {/* Effect */}
      <div className="mt-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Effect</p>
        <p className="mt-1 text-sm font-medium text-[#00f0ff]">{skill.effect}</p>
      </div>

      {/* Stats grid */}
      {(skill.cooldown || skill.damage || skill.duration) && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {skill.cooldown != null && (
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2 text-center">
              <p className="text-[10px] text-slate-500">Cooldown</p>
              <p className="text-sm font-bold text-white">{skill.cooldown}r</p>
            </div>
          )}
          {skill.damage != null && (
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2 text-center">
              <p className="text-[10px] text-slate-500">Damage</p>
              <p className="text-sm font-bold text-[#ff3366]">{skill.damage}%</p>
            </div>
          )}
          {skill.duration != null && (
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2 text-center">
              <p className="text-[10px] text-slate-500">Duration</p>
              <p className="text-sm font-bold text-[#00ff88]">{skill.duration}r</p>
            </div>
          )}
        </div>
      )}

      {/* Cost */}
      <div className="mt-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Cost</p>
        <p className="mt-1 text-sm font-bold text-[#FFD700]">
          {skill.cost} Skill Point{skill.cost > 1 ? "s" : ""}
        </p>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Action button */}
      <div className="mt-6">
        {state === "unlocked" && (
          <div className="w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-center text-sm font-bold text-emerald-400">
            ✓ Unlocked
          </div>
        )}
        {state === "available" && (
          <button
            onClick={onUnlock}
            className="w-full rounded-xl px-4 py-3 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[0.98]"
            style={{
              background: `linear-gradient(to right, ${pathAccent}, ${pathAccent}cc)`,
            }}
          >
            Unlock — {skill.cost} Point{skill.cost > 1 ? "s" : ""}
          </button>
        )}
        {state === "locked_level" && (
          <div className="w-full rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center text-sm font-bold text-amber-400">
            Requires Level {skill.requiredLevel}
          </div>
        )}
        {state === "locked_prereq" && (
          <div className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-center text-sm font-bold text-slate-500">
            Prerequisite not met
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Main component
// ============================================================

export function SkillTreePanel({
  unlockedSkills,
  availablePoints,
  playerLevel,
  onUnlock,
  onClose,
}: SkillTreePanelProps) {
  const [activePath, setActivePath] = useState<SkillPath>("dragon");
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
  const [animatingSkill, setAnimatingSkill] = useState<string | null>(null);

  const skills = SKILL_TREES[activePath];
  const pathConfig = PATH_CONFIG[activePath];

  const selectedSkill = useMemo(
    () => skills.find((s) => s.id === selectedSkillId) ?? null,
    [skills, selectedSkillId],
  );

  // Auto-select first skill when switching paths
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedSkillId(skills[0]?.id ?? null);
  }, [activePath, skills]);

  // ESC to close
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleUnlock = useCallback(
    (skillId: string) => {
      setAnimatingSkill(skillId);
      onUnlock(skillId);
      setTimeout(() => setAnimatingSkill(null), 600);
    },
    [onUnlock],
  );

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl">
      {/* Pulse glow keyframes */}
      <style>{`
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 8px var(--glow-color, rgba(0,240,255,0.2)); }
          50% { box-shadow: 0 0 20px var(--glow-color, rgba(0,240,255,0.5)), 0 0 40px var(--glow-color, rgba(0,240,255,0.2)); }
        }
        @keyframes unlock-flash {
          0% { transform: scale(1); }
          30% { transform: scale(1.2); box-shadow: 0 0 30px var(--flash-color, #fff); }
          100% { transform: scale(1); }
        }
      `}</style>

      <div className="flex h-[90vh] w-[95vw] max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0a0a0f]">
        {/* ---- Header ---- */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-white">Skill Tree</h2>
            <span
              className="rounded-lg px-3 py-1.5 text-sm font-bold border"
              style={{
                backgroundColor: availablePoints > 0 ? `${pathConfig.accent}15` : "rgba(255,255,255,0.03)",
                color: availablePoints > 0 ? pathConfig.accent : "rgb(100,116,139)",
                borderColor: availablePoints > 0 ? `${pathConfig.accent}33` : "rgba(255,255,255,0.06)",
              }}
            >
              {availablePoints} Point{availablePoints !== 1 ? "s" : ""}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* ---- Path Tabs ---- */}
        <div className="flex border-b border-white/[0.06]">
          {(Object.keys(PATH_CONFIG) as SkillPath[]).map((path) => {
            const config = PATH_CONFIG[path];
            const isActive = activePath === path;
            const unlockedCount = SKILL_TREES[path].filter((s) => unlockedSkills.includes(s.id)).length;
            return (
              <button
                key={path}
                onClick={() => setActivePath(path)}
                className="relative flex flex-1 items-center justify-center gap-2 px-4 py-3 text-sm font-semibold transition-colors"
                style={{
                  color: isActive ? config.accent : "rgb(148,163,184)",
                  backgroundColor: isActive ? `${config.accent}08` : "transparent",
                }}
              >
                <span>{config.icon}</span>
                <span>{config.label}</span>
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px]"
                  style={{
                    backgroundColor: isActive ? `${config.accent}20` : "rgba(255,255,255,0.05)",
                    color: isActive ? config.accent : "rgb(100,116,139)",
                  }}
                >
                  {unlockedCount}/10
                </span>
                {/* Active underline */}
                {isActive && (
                  <div
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{ backgroundColor: config.accent }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* ---- Body ---- */}
        <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
          {/* Left: Skill tree vertical flow */}
          <div className="flex-1 overflow-y-auto p-6 lg:w-[55%] lg:flex-none">
            <div className="flex flex-col items-center gap-1">
              {skills.map((skill, idx) => {
                const state = getSkillState(skill, unlockedSkills, availablePoints, playerLevel);
                const isAnimating = animatingSkill === skill.id;
                return (
                  <div key={skill.id} className="flex flex-col items-center">
                    {/* Connection line from previous node */}
                    {idx > 0 && (
                      <div
                        className="h-6 w-0.5"
                        style={{
                          backgroundColor: unlockedSkills.includes(skill.id) || unlockedSkills.includes(skills[idx - 1].id)
                            ? `${pathConfig.accent}66`
                            : "rgba(255,255,255,0.08)",
                        }}
                      />
                    )}
                    <div
                      style={{
                        animation: isAnimating ? "unlock-flash 0.6s ease-out" : "none",
                        // @ts-expect-error CSS custom property
                        "--flash-color": pathConfig.accent,
                        "--glow-color": pathConfig.accent,
                      }}
                    >
                      <SkillNodeCircle
                        skill={skill}
                        state={state}
                        isSelected={selectedSkillId === skill.id}
                        pathAccent={pathConfig.accent}
                        onClick={() => setSelectedSkillId(skill.id)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Detail panel */}
          <div className="border-t border-white/[0.06] p-5 lg:w-[45%] lg:flex-none lg:border-l lg:border-t-0 overflow-y-auto">
            {selectedSkill ? (
              <SkillDetail
                skill={selectedSkill}
                state={getSkillState(selectedSkill, unlockedSkills, availablePoints, playerLevel)}
                pathAccent={pathConfig.accent}
                onUnlock={() => handleUnlock(selectedSkill.id)}
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-sm text-slate-500">Select a skill to view details</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
