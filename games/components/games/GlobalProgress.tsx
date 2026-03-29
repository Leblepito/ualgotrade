"use client";

import { useEffect, useState } from "react";
import {
  getProgression,
  getLevelTitle,
  TITLE_COLORS,
  TITLE_GRADIENTS,
  type PlayerProgression,
  type LevelTitle,
} from "@/lib/progression";
import { getLevelInfo } from "@/lib/xp";
import { getUnlockedCount, getTotalAchievementCount } from "@/lib/achievements";

interface GlobalProgressProps {
  compact?: boolean;
  coinBalance?: number | null;
}

export default function GlobalProgress({ compact = false, coinBalance }: GlobalProgressProps) {
  const [prog, setProg] = useState<PlayerProgression | null>(null);
  const [levelInfo, setLevelInfo] = useState({ level: 1, current: 0, needed: 100, progress: 0 });
  const [achCount, setAchCount] = useState({ unlocked: 0, total: getTotalAchievementCount() });

  useEffect(() => {
    const p = getProgression();
    setProg(p);
    setLevelInfo(getLevelInfo(p.totalXP));
    setAchCount({ unlocked: getUnlockedCount(), total: getTotalAchievementCount() });
  }, []);

  if (!prog) return null;

  const title = getLevelTitle(prog.level) as LevelTitle;

  if (compact) {
    return (
      <div className="flex items-center gap-3 glass-card rounded-xl px-3 py-2">
        <div
          className={`w-8 h-8 rounded-lg bg-gradient-to-br ${TITLE_GRADIENTS[title]} flex items-center justify-center text-xs font-bold text-white shrink-0`}
        >
          {prog.level}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white truncate">
              Lv.{prog.level} <span className={`${TITLE_COLORS[title]}`}>{title}</span>
            </span>
            <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
              {prog.totalXP.toLocaleString()} XP
            </span>
          </div>
          <div className="h-1.5 bg-slate-800/50 rounded-full overflow-hidden mt-1">
            <div
              className={`h-full bg-gradient-to-r ${TITLE_GRADIENTS[title]} rounded-full transition-all duration-500`}
              style={{ width: `${Math.min(levelInfo.progress * 100, 100)}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-4 sm:p-5 space-y-3">
      {/* Header Row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-xl bg-gradient-to-br ${TITLE_GRADIENTS[title]} flex items-center justify-center text-lg font-bold text-white`}
          >
            {prog.level}
          </div>
          <div>
            <p className="text-sm font-bold text-white">
              Level {prog.level}{" "}
              <span className={`${TITLE_COLORS[title]} font-semibold`}>{title}</span>
            </p>
            <p className="text-[11px] text-slate-400">
              {prog.totalXP.toLocaleString()} XP total
            </p>
          </div>
        </div>
        <div className="text-right space-y-0.5">
          {coinBalance != null && (
            <p className="text-sm font-semibold text-yellow-300 tabular-nums">
              {coinBalance.toLocaleString()} <span className="text-[10px] text-slate-500">u2Coin</span>
            </p>
          )}
          <p className="text-[10px] text-slate-500">sanal para</p>
        </div>
      </div>

      {/* XP Bar */}
      <div>
        <div className="h-2.5 bg-slate-800/50 rounded-full overflow-hidden">
          <div
            className={`h-full bg-gradient-to-r ${TITLE_GRADIENTS[title]} rounded-full transition-all duration-700`}
            style={{ width: `${Math.min(levelInfo.progress * 100, 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between mt-1">
          <p className="text-[10px] text-slate-500">
            {levelInfo.current}/{levelInfo.needed} XP to Level {Math.min(prog.level + 1, 100)}
          </p>
          <p className="text-[10px] text-slate-500">
            {achCount.unlocked}/{achCount.total} achievements
          </p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
          <p className="text-lg font-bold text-white tabular-nums">{prog.totalGamesPlayed}</p>
          <p className="text-[10px] text-slate-500">Games Played</p>
        </div>
        <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
          <p className="text-lg font-bold text-orange-300 tabular-nums">{prog.dailyStreak}</p>
          <p className="text-[10px] text-slate-500">Day Streak</p>
        </div>
        <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
          <p className="text-lg font-bold text-cyan-300 tabular-nums">{achCount.unlocked}</p>
          <p className="text-[10px] text-slate-500">Badges</p>
        </div>
      </div>
    </div>
  );
}
