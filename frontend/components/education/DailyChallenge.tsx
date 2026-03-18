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
  const dayOfWeek = d.getDay(); // 0 = Sun, 6 = Sat

  // Weekend: Shinobi Temple
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return {
      gameId: "shinobi_temple",
      gameName: "Shinobi Temple",
      href: "/education/games/shinobi-temple",
      task: "Complete 1 temple level",
      xpReward: 100,
      requiredCount: 1,
      storageKey: `u2algo_challenge_${getTodayKey()}`,
    };
  }

  // Even days: Candle Quiz
  if (dayOfYear % 2 === 0) {
    return {
      gameId: "candle_quiz",
      gameName: "Candle Quiz",
      href: "/education/games",
      task: "Identify 5 candles correctly",
      xpReward: 50,
      requiredCount: 5,
      storageKey: `u2algo_challenge_${getTodayKey()}`,
    };
  }

  // Odd divisible by 3: Order Block Hunt
  if (dayOfYear % 3 === 0) {
    return {
      gameId: "order_block_hunt",
      gameName: "Order Block Hunt",
      href: "/education/games",
      task: "Find 3 Order Blocks",
      xpReward: 75,
      requiredCount: 3,
      storageKey: `u2algo_challenge_${getTodayKey()}`,
    };
  }

  // Other odd days: Entry Sniper
  return {
    gameId: "entry_sniper",
    gameName: "Entry Sniper",
    href: "/education/games",
    task: "Hit 3 perfect entries",
    xpReward: 60,
    requiredCount: 3,
    storageKey: `u2algo_challenge_${getTodayKey()}`,
  };
}

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export default function DailyChallenge() {
  const { isLoggedIn } = useUser();
  const [dismissed, setDismissed] = useState(true); // start hidden, hydrate below
  const [progress, setProgress] = useState(0);
  const [streak, setStreak] = useState(0);
  const [mounted, setMounted] = useState(false);

  const challenge = getDailyChallenge();

  useEffect(() => {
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

  // Don't render until mounted (avoids hydration mismatch)
  if (!mounted || !isLoggedIn || dismissed) return null;

  const isComplete = progress >= challenge.requiredCount;
  const progressPct = Math.round((progress / challenge.requiredCount) * 100);

  return (
    <div className="relative bg-slate-900/80 border-b border-white/[0.05] backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-12 flex items-center gap-3">
        {/* Fire streak */}
        <div className="flex items-center gap-1 text-orange-400 text-sm font-bold shrink-0">
          <span>🔥</span>
          <span>{streak}</span>
        </div>

        {/* Divider */}
        <div className="w-px h-4 bg-white/10 shrink-0" />

        {/* Challenge info */}
        <div className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden">
          <span className="text-xs text-slate-400 shrink-0 hidden sm:block">
            Daily Challenge:
          </span>
          <Link
            href={challenge.href}
            className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 truncate transition-colors"
          >
            {challenge.gameName} — {challenge.task}
          </Link>
          <span className="text-xs text-yellow-400 font-medium shrink-0 hidden sm:block">
            +{challenge.xpReward} XP
          </span>
        </div>

        {/* Progress bar */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-20 h-1.5 bg-white/10 rounded-full overflow-hidden hidden sm:block">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isComplete ? "bg-emerald-400" : "bg-cyan-400"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span
            className={`text-xs font-bold tabular-nums ${
              isComplete ? "text-emerald-400" : "text-slate-400"
            }`}
          >
            {isComplete ? "Done!" : `${progress}/${challenge.requiredCount}`}
          </span>
        </div>

        {/* Dismiss */}
        <button
          type="button"
          onClick={handleDismiss}
          className="shrink-0 text-slate-600 hover:text-slate-400 transition-colors"
          aria-label="Dismiss daily challenge"
        >
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
