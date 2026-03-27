"use client";

import { useState, useEffect, useRef } from "react";

// ============================================================
// TYPES
// ============================================================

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

interface PlayerSkill {
  id: string;
  name: string;
  cost: number;
  cooldown: number;
  currentCooldown: number;
}

interface BattleHUDProps {
  state: {
    turn: number;
    phase: string;
    timer: number;
    player: FighterState;
    opponent: FighterState;
    log: BattleLogEntry[];
    comboCounter: { player: number; opponent: number };
  };
  onAction: (action: { type: string; skillId?: string }) => void;
  playerSkills: PlayerSkill[];
}

// ============================================================
// HELPERS
// ============================================================

function hpColor(pct: number): string {
  if (pct > 0.6) return "#00ff88";
  if (pct > 0.3) return "#ffaa00";
  return "#ff3366";
}

function hpGradient(pct: number): string {
  const c = hpColor(pct);
  return `linear-gradient(90deg, ${c}, ${c}88)`;
}

// ============================================================
// HP BAR
// ============================================================

function HPBar({
  current,
  max,
  mirrored = false,
}: {
  current: number;
  max: number;
  mirrored?: boolean;
}) {
  const pct = Math.max(0, Math.min(1, current / max));
  return (
    <div className="relative w-full h-3 rounded-full overflow-hidden bg-white/10">
      <div
        className="absolute inset-y-0 rounded-full"
        style={{
          width: `${pct * 100}%`,
          background: hpGradient(pct),
          transition: "width 300ms ease-out, background 300ms ease-out",
          [mirrored ? "right" : "left"]: 0,
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[10px] font-bold text-white drop-shadow-lg">
          {current} / {max}
        </span>
      </div>
    </div>
  );
}

// ============================================================
// STA BAR
// ============================================================

function STABar({
  current,
  max,
  mirrored = false,
}: {
  current: number;
  max: number;
  mirrored?: boolean;
}) {
  const pct = Math.max(0, Math.min(1, current / max));
  return (
    <div className="relative w-full h-1.5 rounded-full overflow-hidden bg-white/10 mt-1">
      <div
        className="absolute inset-y-0 rounded-full"
        style={{
          width: `${pct * 100}%`,
          background: "linear-gradient(90deg, #00f0ff, #0080ff)",
          transition: "width 300ms ease-out",
          [mirrored ? "right" : "left"]: 0,
        }}
      />
    </div>
  );
}

// ============================================================
// CIRCULAR TIMER
// ============================================================

function CircularTimer({ timer, maxTime }: { timer: number; maxTime: number }) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const progress = timer / maxTime;
  const offset = circumference * (1 - progress);
  const isUrgent = timer <= 2;

  return (
    <div className="relative flex items-center justify-center">
      <svg width="52" height="52" className="-rotate-90">
        {/* Background circle */}
        <circle
          cx="26"
          cy="26"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="3"
        />
        {/* Progress circle */}
        <circle
          cx="26"
          cy="26"
          r={radius}
          fill="none"
          stroke={isUrgent ? "#ff3366" : "#00f0ff"}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 200ms linear, stroke 200ms" }}
        />
      </svg>
      <span
        className="absolute text-sm font-bold"
        style={{ color: isUrgent ? "#ff3366" : "#ffffff" }}
      >
        {Math.ceil(timer)}
      </span>
    </div>
  );
}

// ============================================================
// COMBO METER
// ============================================================

function ComboMeter({ count }: { count: number }) {
  const segments = 3;
  const filled = Math.min(count, segments);
  const isFull = filled >= segments;

  return (
    <div className="flex flex-col items-start gap-1">
      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
        Combo
      </span>
      <div className="flex gap-1">
        {Array.from({ length: segments }).map((_, i) => (
          <div
            key={i}
            className="w-8 h-2 rounded-full border"
            style={{
              borderColor: i < filled ? "#FFD700" : "rgba(255,255,255,0.15)",
              background: i < filled
                ? "linear-gradient(90deg, #FFD700, #FF8C00)"
                : "rgba(255,255,255,0.03)",
              boxShadow: i < filled ? "0 0 8px rgba(255,215,0,0.5)" : "none",
              transition: "all 300ms",
            }}
          />
        ))}
      </div>
      {isFull && (
        <span
          className="text-xs font-black tracking-wider animate-pulse"
          style={{ color: "#FFD700", textShadow: "0 0 10px rgba(255,215,0,0.8)" }}
        >
          COMBO FURY!
        </span>
      )}
    </div>
  );
}

// ============================================================
// ACTION BUTTONS
// ============================================================

interface ActionButtonProps {
  label: string;
  subLabel: string;
  costLabel: string;
  icon: React.ReactNode;
  bgColor: string;
  borderColor: string;
  disabled: boolean;
  onClick: () => void;
}

function ActionButton({
  label,
  subLabel,
  costLabel,
  icon,
  bgColor,
  borderColor,
  disabled,
  onClick,
}: ActionButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center justify-center gap-0.5 py-3 px-2 rounded-xl border transition-all duration-200 flex-1 min-w-0"
      style={{
        background: disabled ? "rgba(255,255,255,0.03)" : bgColor,
        borderColor: disabled ? "rgba(255,255,255,0.06)" : borderColor,
        opacity: disabled ? 0.4 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      <div className="mb-0.5">{icon}</div>
      <span className="text-sm font-bold text-white truncate">{label}</span>
      <span className="text-[10px] text-slate-300 truncate">{subLabel}</span>
      <span className="text-[9px] text-slate-400">{costLabel}</span>
    </button>
  );
}

// ============================================================
// SVG ICONS
// ============================================================

function SwordIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ff3366" strokeWidth="2">
      <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
      <path d="M13 19l6-6" />
      <path d="M16 16l4 4" />
      <path d="M19 21l2-2" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#00f0ff" strokeWidth="2">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function ZapIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFD700" strokeWidth="2">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

function WindIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#00ff88" strokeWidth="2">
      <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
      <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
      <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
    </svg>
  );
}

// ============================================================
// BATTLE LOG
// ============================================================

function BattleLog({ entries }: { entries: BattleLogEntry[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const visible = entries.slice(-5);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries.length]);

  function logColor(type: BattleLogEntry["type"]): string {
    switch (type) {
      case "crit":   return "#ff3366";
      case "damage": return "#ff8866";
      case "heal":   return "#00ff88";
      case "dodge":  return "#00ff88";
      case "block":  return "#00f0ff";
      case "ko":     return "#FFD700";
      default:       return "#94a3b8";
    }
  }

  return (
    <div
      ref={scrollRef}
      className="flex flex-col gap-0.5 overflow-y-auto max-h-[120px] scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10"
    >
      {visible.map((entry, i) => (
        <div key={`${entry.turn}-${i}`} className="text-[11px] leading-tight">
          <span className="text-slate-600 mr-1">T{entry.turn}:</span>
          <span style={{ color: logColor(entry.type) }}>{entry.text}</span>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// FIGHTER CARD
// ============================================================

function FighterCard({
  fighter,
  mirrored = false,
}: {
  fighter: FighterState;
  mirrored?: boolean;
}) {
  return (
    <div
      className="flex flex-col gap-1 w-[220px]"
      style={{ alignItems: mirrored ? "flex-end" : "flex-start" }}
    >
      <div className="flex items-center gap-2" style={{ flexDirection: mirrored ? "row-reverse" : "row" }}>
        <span className="text-white font-bold text-sm truncate max-w-[140px]">
          {fighter.name}
        </span>
        <span
          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
          style={{
            background: "rgba(255,215,0,0.15)",
            color: "#FFD700",
            border: "1px solid rgba(255,215,0,0.3)",
          }}
        >
          Lv.{fighter.level}
        </span>
      </div>
      <span className="text-[10px] text-slate-500 capitalize">{fighter.breed}</span>
      <HPBar current={fighter.hp} max={fighter.maxHp} mirrored={mirrored} />
      <STABar current={fighter.sta} max={fighter.maxSta} mirrored={mirrored} />
    </div>
  );
}

// ============================================================
// MAIN HUD
// ============================================================

export default function BattleHUD({ state, onAction, playerSkills }: BattleHUDProps) {
  const [skillMenuOpen, setSkillMenuOpen] = useState(false);
  const isSelectPhase = state.phase === "select";

  const playerSta = state.player.sta;
  const staCosts = { attack: 10, defend: 5, skill: 0, dodge: 8 };

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between">
      {/* ====== TOP BAR ====== */}
      <div className="flex items-start justify-between px-4 pt-3 pointer-events-none">
        {/* Player info — top-left */}
        <FighterCard fighter={state.player} />

        {/* Turn indicator — top-center */}
        <div className="flex flex-col items-center gap-1 pt-1">
          <span
            className="text-xs font-bold uppercase tracking-widest"
            style={{ color: "#FFD700", textShadow: "0 0 8px rgba(255,215,0,0.4)" }}
          >
            Turn {state.turn}
          </span>
          <CircularTimer timer={state.timer} maxTime={5} />
        </div>

        {/* Opponent info — top-right */}
        <FighterCard fighter={state.opponent} mirrored />
      </div>

      {/* ====== BOTTOM SECTION ====== */}
      <div className="flex items-end justify-between px-4 pb-4 gap-3">
        {/* Combo meter — bottom-left */}
        <div className="pointer-events-none w-[100px]">
          <ComboMeter count={state.comboCounter.player} />
        </div>

        {/* Action buttons — center */}
        <div className="flex-1 max-w-[600px] pointer-events-auto relative">
          {/* Skill submenu */}
          {skillMenuOpen && (
            <div
              className="absolute bottom-full mb-2 left-1/2 -translate-x-1/4 w-[240px] rounded-xl border p-2 flex flex-col gap-1"
              style={{
                background: "rgba(0,0,0,0.9)",
                borderColor: "rgba(255,215,0,0.2)",
                backdropFilter: "blur(12px)",
              }}
            >
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold px-1 mb-1">
                Skills
              </div>
              {playerSkills.length === 0 && (
                <span className="text-xs text-slate-600 px-1">No skills unlocked</span>
              )}
              {playerSkills.map((skill) => {
                const onCd = skill.currentCooldown > 0;
                const noSta = playerSta < skill.cost;
                const dis = onCd || noSta || !isSelectPhase;
                return (
                  <button
                    key={skill.id}
                    disabled={dis}
                    onClick={() => {
                      onAction({ type: "skill", skillId: skill.id });
                      setSkillMenuOpen(false);
                    }}
                    className="flex items-center justify-between px-2 py-1.5 rounded-lg border transition-all"
                    style={{
                      background: dis ? "rgba(255,255,255,0.02)" : "rgba(255,215,0,0.08)",
                      borderColor: dis ? "rgba(255,255,255,0.05)" : "rgba(255,215,0,0.2)",
                      opacity: dis ? 0.4 : 1,
                      cursor: dis ? "not-allowed" : "pointer",
                    }}
                  >
                    <div className="flex flex-col items-start">
                      <span className="text-xs font-semibold text-white">{skill.name}</span>
                      <span className="text-[9px] text-slate-400">
                        {skill.cost} STA
                        {onCd ? ` | CD: ${skill.currentCooldown}` : ""}
                      </span>
                    </div>
                    {onCd && (
                      <span className="text-[10px] font-bold text-slate-500">
                        {skill.currentCooldown}T
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Main 4 action buttons */}
          <div className="flex gap-2">
            <ActionButton
              label="Attack"
              subLabel={`ATK: ${state.player.sta >= staCosts.attack ? "~" + Math.round(state.player.maxHp * 0.15) : "--"}`}
              costLabel="10 STA"
              icon={<SwordIcon />}
              bgColor="rgba(255,51,102,0.12)"
              borderColor="rgba(255,51,102,0.3)"
              disabled={!isSelectPhase || playerSta < staCosts.attack}
              onClick={() => onAction({ type: "attack" })}
            />
            <ActionButton
              label="Defend"
              subLabel="Block + Regen"
              costLabel="5 STA"
              icon={<ShieldIcon />}
              bgColor="rgba(0,240,255,0.1)"
              borderColor="rgba(0,240,255,0.25)"
              disabled={!isSelectPhase || playerSta < staCosts.defend}
              onClick={() => onAction({ type: "defend" })}
            />
            <ActionButton
              label="Skill"
              subLabel={`${playerSkills.length} ready`}
              costLabel="Varies"
              icon={<ZapIcon />}
              bgColor="rgba(255,215,0,0.1)"
              borderColor="rgba(255,215,0,0.25)"
              disabled={!isSelectPhase || playerSkills.length === 0}
              onClick={() => setSkillMenuOpen((o) => !o)}
            />
            <ActionButton
              label="Dodge"
              subLabel={`${Math.round((state.player.sta / state.player.maxSta) * 40 + 15)}% chance`}
              costLabel="8 STA"
              icon={<WindIcon />}
              bgColor="rgba(0,255,136,0.1)"
              borderColor="rgba(0,255,136,0.25)"
              disabled={!isSelectPhase || playerSta < staCosts.dodge}
              onClick={() => onAction({ type: "dodge" })}
            />
          </div>
        </div>

        {/* Battle log — bottom-right */}
        <div
          className="w-[220px] rounded-xl border p-2 pointer-events-auto"
          style={{
            background: "rgba(0,0,0,0.7)",
            borderColor: "rgba(255,255,255,0.06)",
            backdropFilter: "blur(8px)",
          }}
        >
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
            Battle Log
          </div>
          <BattleLog entries={state.log} />
        </div>
      </div>
    </div>
  );
}
