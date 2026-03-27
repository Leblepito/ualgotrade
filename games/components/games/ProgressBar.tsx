"use client";

import { useEffect, useState } from "react";
import { getXPState, getLevelInfo } from "@/lib/xp";

export default function ProgressBar() {
  const [state, setState] = useState({ total: 0, level: 1, todayEarned: 0, dailyLimit: 5000 });
  const [levelInfo, setLevelInfo] = useState({ level: 1, current: 0, needed: 100, progress: 0 });

  useEffect(() => {
    const xp = getXPState();
    setState(xp);
    setLevelInfo(getLevelInfo(xp.total));
  }, []);

  return (
    <div className="glass-card rounded-xl p-3 sm:p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-xs font-bold text-white">
            {levelInfo.level}
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Level {levelInfo.level}</p>
            <p className="text-[10px] text-slate-400">{state.total.toLocaleString()} XP total</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">Today</p>
          <p className="text-sm font-semibold text-yellow-300 tabular-nums">
            {state.todayEarned}/{state.dailyLimit}
          </p>
        </div>
      </div>
      <div className="h-2 bg-slate-800/50 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full transition-all duration-500"
          style={{ width: `${Math.min(levelInfo.progress * 100, 100)}%` }}
        />
      </div>
      <p className="text-[10px] text-slate-500 mt-1 text-right">
        {levelInfo.current}/{levelInfo.needed} XP to Level {levelInfo.level + 1}
      </p>
    </div>
  );
}
