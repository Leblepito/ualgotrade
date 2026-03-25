"use client";

import type { RoosterStats, RoosterNeeds, CombatStats } from "@/lib/rooster-world/types";

interface StatsPanelProps {
  stats: RoosterStats;
  needs: RoosterNeeds;
  combat: CombatStats;
  level: number;
  xp: number;
  onCare: (action: "feed" | "bathe" | "rest" | "play") => void;
}

function StatBar({ label, value, max, color, icon }: { label: string; value: number; max: number; color: string; icon: string }) {
  const pct = Math.round((value / max) * 100);
  return (
    <div className="flex items-center gap-2">
      <span className="w-4 text-center text-xs">{icon}</span>
      <span className="w-12 text-[10px] text-slate-400">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <span className="w-8 text-right text-[10px] text-slate-300">{value}</span>
    </div>
  );
}

export function StatsPanel({ stats, needs, combat, level, xp, onCare }: StatsPanelProps) {
  const winRate = combat.winCount + combat.lossCount > 0
    ? Math.round((combat.winCount / (combat.winCount + combat.lossCount)) * 100)
    : 0;

  return (
    <div className="pointer-events-auto absolute left-4 top-20 w-56 space-y-3 rounded-xl border border-white/10 bg-black/70 p-3 backdrop-blur-sm">
      {/* Level & XP */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#00f0ff] font-bold">Lv.{level}</span>
        <span className="text-slate-500">{xp} XP</span>
      </div>

      {/* Base Stats */}
      <div className="space-y-1">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Stats</p>
        <StatBar label="STR" value={stats.strength} max={100} color="#ff6b6b" icon="⚔️" />
        <StatBar label="AGI" value={stats.agility} max={100} color="#51cf66" icon="💨" />
        <StatBar label="CHA" value={stats.charm} max={100} color="#ff922b" icon="💎" />
        <StatBar label="WIS" value={stats.wisdom} max={100} color="#748ffc" icon="🧠" />
        <StatBar label="VIT" value={stats.vitality} max={100} color="#20c997" icon="🛡️" />
      </div>

      {/* Needs */}
      <div className="space-y-1">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Needs</p>
        <StatBar label="Food" value={needs.hunger} max={100} color={needs.hunger < 30 ? "#ff3366" : "#ffaa00"} icon="🍚" />
        <StatBar label="Clean" value={needs.cleanliness} max={100} color={needs.cleanliness < 30 ? "#ff3366" : "#00f0ff"} icon="🫧" />
        <StatBar label="Rest" value={needs.energy} max={100} color={needs.energy < 30 ? "#ff3366" : "#00ff88"} icon="⚡" />
        <StatBar label="Happy" value={needs.happiness} max={100} color={needs.happiness < 30 ? "#ff3366" : "#ff69b4"} icon="❤️" />
      </div>

      {/* Care buttons */}
      <div className="grid grid-cols-4 gap-1">
        {([
          ["feed", "🍚", "5"],
          ["bathe", "🫧", "10"],
          ["rest", "💤", "0"],
          ["play", "🎾", "5"],
        ] as const).map(([action, icon, cost]) => (
          <button
            key={action}
            onClick={() => onCare(action)}
            className="flex flex-col items-center rounded-lg border border-white/10 bg-white/[0.03] px-1 py-1.5 text-[10px] transition hover:bg-white/[0.08]"
            title={`${action} (${cost} u2coin)`}
          >
            <span>{icon}</span>
            <span className="text-slate-500">{cost === "0" ? "free" : cost}</span>
          </button>
        ))}
      </div>

      {/* Combat */}
      <div className="border-t border-white/10 pt-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Arena</p>
        <div className="mt-1 flex items-center justify-between text-[10px]">
          <span className="text-[#ffaa00]">⚔️ {combat.arenaRating} ELO</span>
          <span className="text-slate-400">{combat.winCount}W / {combat.lossCount}L</span>
          <span className={winRate >= 50 ? "text-[#00ff88]" : "text-[#ff3366]"}>{winRate}%</span>
        </div>
      </div>
    </div>
  );
}
