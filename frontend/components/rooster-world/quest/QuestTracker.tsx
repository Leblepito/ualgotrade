"use client";

import { useState, useEffect, useRef } from "react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
interface TrackedQuest {
  title: string;
  currentObjective: string;
  current: number;
  required: number;
}

interface QuestTrackerProps {
  activeQuest: TrackedQuest | null;
  onClick: () => void;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */
export function QuestTracker({ activeQuest, onClick }: QuestTrackerProps) {
  const [completedFlash, setCompletedFlash] = useState(false);
  const [questComplete, setQuestComplete] = useState(false);
  const prevCurrentRef = useRef<number>(0);
  const prevQuestRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeQuest) return;

    /* Objective step completion flash */
    if (
      prevQuestRef.current === activeQuest.title &&
      activeQuest.current > prevCurrentRef.current &&
      activeQuest.current < activeQuest.required
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCompletedFlash(true);
      const t = setTimeout(() => setCompletedFlash(false), 800);
      return () => clearTimeout(t);
    }

    /* Full quest completion banner */
    if (
      prevQuestRef.current === activeQuest.title &&
      activeQuest.current >= activeQuest.required &&
      prevCurrentRef.current < activeQuest.required
    ) {
      setQuestComplete(true);
      const t = setTimeout(() => setQuestComplete(false), 2000);
      return () => clearTimeout(t);
    }

    prevCurrentRef.current = activeQuest.current;
    prevQuestRef.current = activeQuest.title;
  }, [activeQuest]);

  /* Update refs without triggering effects */
  useEffect(() => {
    if (activeQuest) {
      prevCurrentRef.current = activeQuest.current;
      prevQuestRef.current = activeQuest.title;
    }
  });

  if (!activeQuest) return null;

  const pct =
    activeQuest.required > 0
      ? Math.min(Math.round((activeQuest.current / activeQuest.required) * 100), 100)
      : 100;

  return (
    <div className="pointer-events-auto absolute right-4 top-28 z-20 max-w-64">
      {/* Quest Complete banner */}
      {questComplete && (
        <div className="mb-2 animate-pulse rounded-lg border border-[#FFD700]/40 bg-gradient-to-r from-[#FFD700]/20 to-[#FFA500]/20 px-3 py-2 text-center">
          <span className="text-sm font-bold text-[#FFD700]">Quest Complete!</span>
        </div>
      )}

      {/* Tracker card */}
      <button
        onClick={onClick}
        className={`w-full rounded-xl border bg-black/70 px-3 py-2.5 text-left backdrop-blur-sm transition-all hover:bg-black/80 ${
          completedFlash
            ? "border-[#00ff88]/50 shadow-[0_0_12px_rgba(0,255,136,0.2)]"
            : "border-white/10"
        }`}
      >
        {/* Title */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-[#FFD700]">{"\u{1F4DC}"}</span>
          <p className="truncate text-xs font-bold text-white">{activeQuest.title}</p>
        </div>

        {/* Objective */}
        <div className="mt-1 flex items-center gap-1.5">
          {completedFlash ? (
            <span className="text-[10px] text-[#00ff88]">{"\u2714"}</span>
          ) : (
            <span className="text-[10px] text-slate-400">{"\u25CB"}</span>
          )}
          <p className="truncate text-[10px] text-slate-400">{activeQuest.currentObjective}</p>
        </div>

        {/* Progress bar + label */}
        <div className="mt-2 flex items-center gap-2">
          <div className="flex-1 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                pct >= 100 ? "bg-[#00ff88]" : "bg-[#00f0ff]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="shrink-0 text-[10px] font-bold tabular-nums text-slate-300">
            {activeQuest.current}/{activeQuest.required}
          </span>
        </div>
      </button>

      {/* Hint */}
      <p className="mt-1 text-center text-[8px] text-slate-400">Click to open Quest Log</p>
    </div>
  );
}
