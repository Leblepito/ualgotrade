"use client";

/**
 * @file games/components/rooster/StatBars.tsx
 * Animated stat bars for rooster stats display.
 */

import { useEffect, useState } from "react";
import type { RoosterStats } from "@/lib/rooster";

interface StatBarsProps {
  stats: RoosterStats;
  compact?: boolean;
  animateOnMount?: boolean;
}

interface StatConfig {
  key: keyof RoosterStats;
  label: string;
  color: string;
  max: number;
}

const STAT_CONFIGS: StatConfig[] = [
  { key: "maxHp",       label: "HP",  color: "bg-emerald-500", max: 350 },
  { key: "attack",      label: "ATK", color: "bg-orange-500",  max: 80  },
  { key: "defense",     label: "DEF", color: "bg-blue-500",    max: 60  },
  { key: "speed",       label: "SPD", color: "bg-yellow-400",  max: 70  },
  { key: "maxStamina",  label: "STA", color: "bg-purple-500",  max: 150 },
];

export function StatBars({ stats, compact = false, animateOnMount = false }: StatBarsProps) {
  const [visible, setVisible] = useState(!animateOnMount);

  useEffect(() => {
    if (!animateOnMount) return;
    const id = setTimeout(() => setVisible(true), 50);
    return () => clearTimeout(id);
  }, [animateOnMount]);

  return (
    <div className={compact ? "space-y-1" : "space-y-2"}>
      {STAT_CONFIGS.map(({ key, label, color, max }) => {
        const raw = stats[key] ?? 0;
        const pct = Math.min(100, Math.round((raw / max) * 100));
        const displayWidth = visible ? pct : 0;

        return (
          <div key={key} className="flex items-center gap-2">
            <span
              className={`font-mono text-slate-400 shrink-0 ${
                compact ? "text-[10px] w-7" : "text-xs w-8"
              }`}
            >
              {label}
            </span>
            <div
              className={`flex-1 rounded-full bg-slate-700/50 overflow-hidden ${
                compact ? "h-1.5" : "h-2.5"
              }`}
            >
              <div
                className={`h-full rounded-full ${color}`}
                style={{
                  width: `${displayWidth}%`,
                  transition: "width 0.6s ease-out",
                }}
              />
            </div>
            {!compact && (
              <span className="text-[10px] font-mono text-slate-500 shrink-0 w-8 text-right tabular-nums">
                {raw}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
