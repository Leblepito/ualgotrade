"use client";

import { useEffect, useState } from "react";
import {
  getPlayerStats,
  LEVEL_THRESHOLDS,
  type PlayerLevel,
  type PlayerStats,
} from "@/lib/gamification";

// ── Types ─────────────────────────────────────────────────────────────────────

interface LevelBadgeProps {
  size?: "sm" | "md" | "lg"; // default "md"
  showXP?: boolean;           // default false
}

// ── Design maps ───────────────────────────────────────────────────────────────

const SIZE_CLASSES: Record<
  "sm" | "md" | "lg",
  { badge: string; icon: string }
> = {
  sm: { badge: "text-[10px] px-2 py-0.5 gap-1",    icon: "text-[10px]" },
  md: { badge: "text-xs px-3 py-1 gap-1.5",         icon: "text-xs" },
  lg: { badge: "text-sm px-4 py-1.5 gap-2",         icon: "text-sm" },
};

// Base color classes per level
const LEVEL_COLORS: Record<
  PlayerLevel,
  { badge: string; glow?: string }
> = {
  Student: {
    badge: "bg-slate-800/60 text-slate-300 border-slate-600/40",
  },
  Analyst: {
    badge: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  },
  Trader: {
    badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  },
  Expert: {
    badge: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    glow: "shadow-[0_0_8px_rgba(251,191,36,0.35)]",
  },
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function LevelBadge({
  size = "md",
  showXP = false,
}: LevelBadgeProps) {
  const [stats, setStats] = useState<PlayerStats | null>(null);

  useEffect(() => {
    setStats(getPlayerStats());
  }, []);

  // Render a static placeholder until client-side hydration completes
  if (!stats) {
    const sc = SIZE_CLASSES[size];
    return (
      <span
        className={`inline-flex items-center rounded-full border font-semibold ${sc.badge} bg-slate-800/60 text-slate-500 border-slate-600/40`}
        aria-hidden="true"
      >
        <span className={sc.icon}>📚</span>
        <span>Student</span>
      </span>
    );
  }

  const levelMeta =
    LEVEL_THRESHOLDS.find((t) => t.level === stats.level) ?? LEVEL_THRESHOLDS[0];
  const colors = LEVEL_COLORS[stats.level];
  const sc = SIZE_CLASSES[size];

  return (
    <span
      className={[
        "inline-flex items-center rounded-full border font-semibold",
        sc.badge,
        colors.badge,
        colors.glow ?? "",
        // Expert tier: subtle pulse animation
        stats.level === "Expert" ? "animate-pulse" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={`Level: ${stats.level}${showXP ? `, ${stats.totalXP} XP` : ""}`}
    >
      <span className={sc.icon} aria-hidden="true">
        {levelMeta.icon}
      </span>
      <span>{stats.level}</span>
      {showXP && (
        <span className="opacity-70">{stats.totalXP.toLocaleString()} XP</span>
      )}
    </span>
  );
}
