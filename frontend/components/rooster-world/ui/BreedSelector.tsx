"use client";

import { BREEDS, type Breed } from "@/lib/rooster-world/breeds";

interface BreedSelectorProps {
  selectedBreedId: string | null;
  onSelect: (breedId: string) => void;
}

const TYPE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  aggressive: { bg: "bg-red-500/15", text: "text-red-400", border: "border-red-500/30" },
  defensive: { bg: "bg-blue-500/15", text: "text-blue-400", border: "border-blue-500/30" },
  balanced: { bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/30" },
  support: { bg: "bg-purple-500/15", text: "text-purple-400", border: "border-purple-500/30" },
  assassin: { bg: "bg-slate-700/30", text: "text-slate-300", border: "border-slate-500/30" },
  legendary: { bg: "bg-amber-400/15", text: "text-amber-300", border: "border-amber-400/40" },
};

const ORIGIN_FLAGS: Record<string, string> = {
  Japan: "\uD83C\uDDEF\uD83C\uDDF5",
  India: "\uD83C\uDDEE\uD83C\uDDF3",
  Thailand: "\uD83C\uDDF9\uD83C\uDDED",
  China: "\uD83C\uDDE8\uD83C\uDDF3",
  Korea: "\uD83C\uDDF0\uD83C\uDDF7",
};

function StatBar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div className="flex items-center gap-2">
      <span className="w-8 text-[10px] text-slate-500 font-medium">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-5 text-[10px] text-slate-500 text-right">{value}</span>
    </div>
  );
}

export function BreedSelector({ selectedBreedId, onSelect }: BreedSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {BREEDS.map((breed) => {
        const isSelected = selectedBreedId === breed.id;
        const isLocked = breed.locked === true;
        const colors = TYPE_COLORS[breed.type] || TYPE_COLORS.balanced;

        return (
          <button
            key={breed.id}
            onClick={() => !isLocked && onSelect(breed.id)}
            disabled={isLocked}
            className={`relative rounded-xl border p-3.5 text-left transition-all duration-200 group ${
              isLocked
                ? "border-white/[0.04] bg-white/[0.01] cursor-not-allowed opacity-60"
                : isSelected
                  ? "border-amber-500/50 bg-amber-500/[0.08] scale-[1.03] shadow-lg shadow-amber-500/10"
                  : "border-white/[0.06] bg-white/[0.02] hover:scale-[1.01] hover:border-white/[0.12] hover:bg-white/[0.04]"
            }`}
          >
            {/* Selected checkmark */}
            {isSelected && (
              <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center">
                <svg className="w-3 h-3 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            )}

            {/* Locked overlay */}
            {isLocked && (
              <div className="absolute inset-0 rounded-xl bg-black/50 backdrop-blur-[2px] flex flex-col items-center justify-center z-10">
                <svg className="w-6 h-6 text-slate-500 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
                <span className="text-slate-500 text-lg font-bold">???</span>
                <span className="text-slate-600 text-[9px] mt-1">Unlock via Level 30+ Breeding</span>
              </div>
            )}

            {/* Breed name */}
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-bold text-white">{breed.name}</span>
            </div>

            {/* Origin */}
            <div className="flex items-center gap-1 mb-2">
              <span className="text-xs">{ORIGIN_FLAGS[breed.origin] || ""}</span>
              <span className="text-[11px] text-slate-500">{breed.origin}</span>
            </div>

            {/* Type badge */}
            <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold border mb-2.5 ${colors.bg} ${colors.text} ${colors.border}`}>
              {breed.type.charAt(0).toUpperCase() + breed.type.slice(1)}
            </span>

            {/* Stat bars */}
            <div className="space-y-1 mb-2">
              <StatBar label="STR" value={breed.baseStats.str} max={15} />
              <StatBar label="DEF" value={breed.baseStats.def} max={15} />
              <StatBar label="AGI" value={breed.baseStats.agi} max={15} />
              <StatBar label="WIS" value={breed.baseStats.wis} max={15} />
            </div>

            {/* Lore excerpt */}
            <p className="text-[10px] text-slate-600 leading-tight line-clamp-1">
              {breed.lore.split(".")[0]}.
            </p>
          </button>
        );
      })}
    </div>
  );
}
