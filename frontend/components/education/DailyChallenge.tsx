"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useUser } from "@/hooks/useUser";

/* ------------------------------------------------------------------ */
/*  Challenge definitions                                               */
/* ------------------------------------------------------------------ */

interface DailyChallenge {
  gameId: string;
  gameName: string;
  href: string;
  task: string;
  xpReward: number;
  requiredCount: number;
  storageKey: string;
  emoji: string;
  color: string;
}

function getTodayKey(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function getDailyChallenge(): DailyChallenge {
  const d = new Date();
  const dayOfYear = Math.floor(
    (d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000
  );
  const dayOfWeek = d.getDay();

  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return {
      gameId: "shinobi_temple",
      gameName: "Shinobi Temple",
      href: "/education/games/shinobi-temple",
      task: "Complete 1 temple level",
      xpReward: 100,
      requiredCount: 1,
      storageKey: `u2algo_challenge_${getTodayKey()}`,
      emoji: "🏯",
      color: "from-rose-500/20 to-pink-500/10 border-rose-500/20",
    };
  }

  if (dayOfYear % 2 === 0) {
    return {
      gameId: "candle_quiz",
      gameName: "Candle Quiz",
      href: "/education/games",
      task: "Identify 5 candles correctly",
      xpReward: 50,
      requiredCount: 5,
      storageKey: `u2algo_challenge_${getTodayKey()}`,
      emoji: "🕯️",
      color: "from-violet-500/20 to-purple-500/10 border-violet-500/20",
    };
  }

  if (dayOfYear % 3 === 0) {
    return {
      gameId: "order_block_hunt",
      gameName: "Block Master",
      href: "/education/games/block-master",
      task: "Find 3 Order Blocks",
      xpReward: 75,
      requiredCount: 3,
      storageKey: `u2algo_challenge_${getTodayKey()}`,
      emoji: "🧱",
      color: "from-indigo-500/20 to-blue-500/10 border-indigo-500/20",
    };
  }

  return {
    gameId: "entry_sniper",
    gameName: "Entry Sniper",
    href: "/education/games",
    task: "Hit 3 perfect entries",
    xpReward: 60,
    requiredCount: 3,
    storageKey: `u2algo_challenge_${getTodayKey()}`,
    emoji: "🎯",
    color: "from-cyan-500/20 to-blue-500/10 border-cyan-500/20",
  };
}

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export default function DailyChallenge() {
  const { isLoggedIn } = useUser();
  const [dismissed, setDismissed] = useState(true);
  const [progress, setProgress] = useState(0);
  const [streak, setStreak] = useState(0);
  const [mounted, setMounted] = useState(false);

  const challenge = getDailyChallenge();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    const dismissKey = `u2algo_challenge_dismissed_${getTodayKey()}`;
    const isDismissed = localStorage.getItem(dismissKey) === "1";
    setDismissed(isDismissed);

    const prog = parseInt(
      localStorage.getItem(challenge.storageKey) || "0",
      10
    );
    setProgress(Math.min(prog, challenge.requiredCount));

    const streakVal = parseInt(
      localStorage.getItem("u2algo_streak_days") || "0",
      10
    );
    setStreak(streakVal);
  }, [challenge.storageKey, challenge.requiredCount]);

  const handleDismiss = () => {
    const dismissKey = `u2algo_challenge_dismissed_${getTodayKey()}`;
    localStorage.setItem(dismissKey, "1");
    setDismissed(true);
  };

  if (!mounted || !isLoggedIn || dismissed) return null;

  const isComplete = progress >= challenge.requiredCount;
  const progressPct = Math.round((progress / challenge.requiredCount) * 100);

  return (
    <div className={`relative bg-gradient-to-r ${challenge.color} border-b backdrop-blur-sm`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-12 flex items-center gap-3">
        {/* Streak badge */}
        {streak > 0 && (
          <div className="flex items-center gap-1 shrink-0">
            <div className="flex items-center gap-1 bg-orange-500/10 border border-orange-500/20 rounded-full px-2 py-0.5">
              <span className="text-xs">🔥</span>
              <span className="text-xs font-bold text-orange-400 tabular-nums">{streak}</span>
            </div>
          </div>
        )}

        {/* Divider */}
        <div className="w-px h-4 bg-white/10 shrink-0" />

        {/* Challenge emoji + info */}
        <span className="text-sm shrink-0">{challenge.emoji}</span>
        <div className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden">
          <span className="text-xs text-slate-400 shrink-0 hidden sm:block font-medium">
            Daily:
          </span>
          <Link
            href={challenge.href}
            className="text-xs font-bold text-white hover:text-cyan-200 truncate transition-colors"
          >
            {challenge.gameName} — {challenge.task}
          </Link>
        </div>

        {/* XP reward */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[10px] font-bold text-amber-400 hidden sm:block">+{challenge.xpReward} XP</span>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden hidden sm:block">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                isComplete ? "bg-emerald-400" : "bg-cyan-400"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span
            className={`text-[10px] font-bold tabular-nums min-w-[28px] ${
              isComplete ? "text-emerald-400" : "text-slate-400"
            }`}
          >
            {isComplete ? "✓ Done" : `${progress}/${challenge.requiredCount}`}
          </span>
        </div>

        {/* Dismiss */}
        <button
          type="button"
          onClick={handleDismiss}
          className="shrink-0 w-5 h-5 rounded-md bg-white/[0.04] hover:bg-white/[0.10] flex items-center justify-center text-slate-600 hover:text-slate-300 transition-all"
          aria-label="Dismiss daily challenge"
        >
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
