"use client";

import { useMemo } from "react";
import {
  getStatRange,
  getRareTraitChances,
  calculateBreedingSuccess,
  calculateHatchTime,
  type ParentProfile,
} from "@/lib/rooster-world/genetics";
import type { RoosterFullStats } from "@/lib/rooster-world/types";

interface GeneticsPreviewProps {
  parent1: ParentProfile;
  parent2: ParentProfile;
}

const STAT_LABELS: Record<keyof RoosterFullStats, string> = {
  str: "STR",
  def: "DEF",
  agi: "AGI",
  wis: "WIS",
  cha: "CHA",
  crit: "CRIT",
  hp: "HP",
  sta: "STA",
};

export function GeneticsPreview({ parent1, parent2 }: GeneticsPreviewProps) {
  const ranges = useMemo(() => getStatRange(parent1, parent2), [parent1, parent2]);
  const rareChances = useMemo(() => getRareTraitChances(parent1, parent2), [parent1, parent2]);
  const successRate = useMemo(() => calculateBreedingSuccess(parent1, parent2), [parent1, parent2]);
  const generation = Math.max(parent1.generation, parent2.generation) + 1;
  const hatchTime = calculateHatchTime(generation, rareChances.length > 0);

  const successColor =
    successRate >= 0.8 ? "text-emerald-400" : successRate >= 0.6 ? "text-amber-400" : "text-rose-400";

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="text-[10px] text-slate-500 mb-3 text-center">OFFSPRING PREDICTION</div>

      {/* Stat range bars */}
      <div className="space-y-1.5">
        {(Object.keys(STAT_LABELS) as (keyof RoosterFullStats)[]).map((key) => {
          const [min, max] = ranges[key];
          const globalMax = key === "hp" || key === "sta" ? 200 : 40;
          const minPct = (min / globalMax) * 100;
          const maxPct = (max / globalMax) * 100;

          return (
            <div key={key} className="flex items-center gap-2">
              <span className="w-8 text-[9px] text-slate-500 font-mono">{STAT_LABELS[key]}</span>
              <div className="flex-1 h-2 bg-white/5 rounded-full relative overflow-hidden">
                <div
                  className="absolute h-full rounded-full bg-gradient-to-r from-[#00f0ff]/40 to-[#00f0ff]/80"
                  style={{ left: `${minPct}%`, width: `${maxPct - minPct}%` }}
                />
              </div>
              <span className="text-[9px] text-slate-500 font-mono w-12 text-right">
                {min}-{max}
              </span>
            </div>
          );
        })}
      </div>

      {/* Rare traits */}
      {rareChances.length > 0 && (
        <div className="mt-3 space-y-1">
          <div className="text-[9px] text-slate-500">RARE TRAIT CHANCES</div>
          {rareChances.map((trait) => (
            <div key={trait.name} className="flex items-center gap-2">
              <div
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: trait.auraColor, boxShadow: `0 0 4px ${trait.auraColor}` }}
              />
              <span className="text-[10px] text-amber-400 flex-1">{trait.name}</span>
              <span className="text-[10px] text-amber-300 font-mono">{(trait.chance * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
      )}

      {/* Bottom stats */}
      <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3">
        <div className="text-center">
          <div className={`text-lg font-bold ${successColor}`}>{Math.round(successRate * 100)}%</div>
          <div className="text-[8px] text-slate-500">Success Rate</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-slate-300">{hatchTime}h</div>
          <div className="text-[8px] text-slate-500">Hatch Time</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-slate-300">Gen {generation}</div>
          <div className="text-[8px] text-slate-500">Generation</div>
        </div>
      </div>
    </div>
  );
}
