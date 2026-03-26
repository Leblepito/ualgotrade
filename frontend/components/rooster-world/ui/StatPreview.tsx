"use client";

import { useMemo } from "react";
import { getBreedById } from "@/lib/rooster-world/breeds";

interface StatPreviewProps {
  breedId: string;
}

const STAT_LABELS = ["STR", "DEF", "AGI", "WIS", "CHA", "CRIT", "HP", "STA"] as const;
const STAT_KEYS = ["str", "def", "agi", "wis", "cha", "crit", "hp", "sta"] as const;
const MAX_STAT = 15;
const MAX_RESOURCE = 120; // hp/sta can go up to 120

function normalizeStatValue(key: string, value: number): number {
  const isResource = key === "hp" || key === "sta";
  const max = isResource ? MAX_RESOURCE : MAX_STAT;
  return Math.min(value / max, 1);
}

export function StatPreview({ breedId }: StatPreviewProps) {
  const breed = useMemo(() => getBreedById(breedId), [breedId]);

  if (!breed) {
    return (
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 text-center">
        <p className="text-slate-500 text-sm">Select a breed to view stats</p>
      </div>
    );
  }

  const stats = breed.baseStats;
  const statValues = STAT_KEYS.map((key) => stats[key]);
  const totalPoints = statValues.reduce((sum, v) => sum + v, 0);
  const maxTotal = MAX_STAT * 6 + MAX_RESOURCE * 2; // rough max for display

  // SVG radar chart geometry
  const cx = 150;
  const cy = 150;
  const radius = 110;
  const numAxes = 8;
  const angleStep = (2 * Math.PI) / numAxes;
  const startAngle = -Math.PI / 2; // start from top

  function getPoint(axisIndex: number, fraction: number): [number, number] {
    const angle = startAngle + axisIndex * angleStep;
    return [
      cx + radius * fraction * Math.cos(angle),
      cy + radius * fraction * Math.sin(angle),
    ];
  }

  function polygonPoints(values: number[]): string {
    return values
      .map((_, i) => {
        const normalized = normalizeStatValue(STAT_KEYS[i], statValues[i]);
        const [x, y] = getPoint(i, normalized);
        return `${x},${y}`;
      })
      .join(" ");
  }

  function gridPolygon(fraction: number): string {
    return Array.from({ length: numAxes }, (_, i) => {
      const [x, y] = getPoint(i, fraction);
      return `${x},${y}`;
    }).join(" ");
  }

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-white">Base Stats</h3>

      {/* Radar chart */}
      <div className="flex justify-center">
        <svg
          viewBox="0 0 300 300"
          className="w-[280px] h-[280px] lg:w-[300px] lg:h-[300px]"
        >
          {/* Grid rings */}
          {[0.25, 0.5, 0.75, 1].map((frac) => (
            <polygon
              key={frac}
              points={gridPolygon(frac)}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth={0.5}
            />
          ))}

          {/* Axis lines */}
          {Array.from({ length: numAxes }, (_, i) => {
            const [x, y] = getPoint(i, 1);
            return (
              <line
                key={i}
                x1={cx}
                y1={cy}
                x2={x}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth={0.5}
              />
            );
          })}

          {/* Stat polygon fill */}
          <polygon
            points={polygonPoints(statValues)}
            fill="rgba(218,165,32,0.15)"
            stroke="rgba(218,165,32,0.8)"
            strokeWidth={2}
          />

          {/* Stat points */}
          {statValues.map((_, i) => {
            const normalized = normalizeStatValue(STAT_KEYS[i], statValues[i]);
            const [x, y] = getPoint(i, normalized);
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={3}
                fill="#DAA520"
                stroke="#FFD700"
                strokeWidth={1}
              />
            );
          })}

          {/* Labels */}
          {STAT_LABELS.map((label, i) => {
            const [x, y] = getPoint(i, 1.18);
            return (
              <text
                key={label}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="text-[11px] font-semibold"
                fill="rgba(148,163,184,0.8)"
              >
                {label}
              </text>
            );
          })}

          {/* Value labels near points */}
          {statValues.map((val, i) => {
            const normalized = normalizeStatValue(STAT_KEYS[i], val);
            const [x, y] = getPoint(i, normalized + 0.12);
            return (
              <text
                key={`val-${i}`}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="text-[9px]"
                fill="rgba(218,165,32,0.8)"
              >
                {val}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Total stat points */}
      <div className="text-center">
        <span className="text-xs text-slate-500">Total: </span>
        <span className="text-sm font-bold text-amber-400">{totalPoints}</span>
        <span className="text-xs text-slate-600"> / {maxTotal}</span>
      </div>

      {/* Special ability */}
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold bg-gradient-to-r from-amber-300 to-yellow-400 bg-clip-text text-transparent">
              {breed.specialAbility.name}
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-400 italic mb-1.5 pl-10">
          {breed.specialAbility.description}
        </p>
        <p className="text-[11px] text-[#00f0ff] pl-10">
          {breed.specialAbility.effect}
        </p>
      </div>
    </div>
  );
}
