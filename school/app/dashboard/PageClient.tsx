"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import LevelBadge from "@/components/LevelBadge";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import {
  getCertificates,
  getCompletionStats,
  MODULE_REGISTRY,
} from "@/lib/certification";
import {
  getPlayerStats,
  getXPByDay,
  getWeeklyGoalProgress,
  xpToNextLevel,
  recordDailyLogin,
  type PlayerStats,
  type XPEvent,
} from "@/lib/gamification";

// ── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const EVENT_ICON: Record<XPEvent["type"], string> = {
  lesson:       "📖",
  quiz:         "✅",
  daily_login:  "🌅",
  streak_bonus: "🔥",
};

// ── Sub-components ────────────────────────────────────────────────────────────

function StatCard({
  children,
  accentClass,
  visible,
}: {
  children: React.ReactNode;
  accentClass: string;
  visible: boolean;
}) {
  return (
    <div
      className={`relative rounded-2xl bg-white/[0.03] border border-white/[0.06] p-5 flex flex-col gap-3 overflow-hidden transition-opacity duration-500 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        className={`absolute inset-x-0 top-0 h-0.5 rounded-t-2xl ${accentClass}`}
      />
      {children}
    </div>
  );
}

function ProgressRing({
  percentage,
  gradId,
  gradStart,
  gradEnd,
}: {
  percentage: number;
  gradId: string;
  gradStart: string;
  gradEnd: string;
}) {
  const r = 28;
  const circ = 2 * Math.PI * r;
  const offset = circ - (percentage / 100) * circ;
  return (
    <div className="relative flex items-center justify-center w-20 h-20">
      <svg width="80" height="80" className="-rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="6" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={gradStart} />
            <stop offset="100%" stopColor={gradEnd} />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-base font-bold text-white tabular-nums">
        {percentage}%
      </span>
    </div>
  );
}

function XPBar({ progressPct }: { progressPct: number }) {
  return (
    <div className="h-1.5 rounded-full bg-white/5 overflow-hidden w-full">
      <div
        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-700"
        style={{ width: `${progressPct}%` }}
      />
    </div>
  );
}

// ── XP Trend bar chart ────────────────────────────────────────────────────────

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function buildDayRows(): { date: string; xp: number; label: string; isToday: boolean }[] {
  const raw = getXPByDay(7);
  const todayStr = new Date().toISOString().slice(0, 10);
  return raw.map((d) => {
    const dayIndex = new Date(d.date).getDay();
    return {
      ...d,
      label: DAY_LABELS[dayIndex],
      isToday: d.date === todayStr,
    };
  });
}

function XPTrendChart() {
  const days = buildDayRows();
  const maxXP = Math.max(...days.map((d) => d.xp), 1);
  const hasData = days.some((d) => d.xp > 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-1.5 h-24">
        {days.map((day, i) => {
          const heightPct = hasData ? (day.xp / maxXP) * 100 : 0;
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <div className="w-full flex items-end h-20">
                <div
                  className={`w-full rounded-t-sm transition-all duration-500 ${
                    day.isToday ? "bg-cyan-500" : "bg-slate-600"
                  }`}
                  style={{ height: `${Math.max(heightPct, 2)}%` }}
                  title={`${day.xp} XP`}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-1.5">
        {days.map((day, i) => (
          <div key={i} className="flex-1 text-center">
            <span
              className={`text-[10px] ${
                day.isToday ? "text-cyan-400 font-semibold" : "text-slate-500"
              }`}
            >
              {day.label}
            </span>
          </div>
        ))}
      </div>
      {!hasData && (
        <p className="text-xs text-slate-500 text-center -mt-1">
          Start learning to see your XP trend
        </p>
      )}
    </div>
  );
}

// ── Recent Activity ───────────────────────────────────────────────────────────

function ActivityFeed({ events }: { events: XPEvent[] }) {
  const recent = [...events].reverse().slice(0, 5);

  if (recent.length === 0) {
    return (
      <p className="text-sm text-slate-500 py-4 text-center">
        Start a lesson to see your activity here
      </p>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-white/[0.04]">
      {recent.map((event, i) => (
        <li key={i} className="flex items-center gap-3 py-3">
          <div className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-white/[0.04] border border-white/[0.06] text-base">
            {EVENT_ICON[event.type]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white truncate">{event.description}</p>
            <p className="text-xs text-slate-500">{timeAgo(event.timestamp)}</p>
          </div>
          <span className="shrink-0 text-sm font-semibold text-emerald-400 tabular-nums">
            +{event.amount} XP
          </span>
        </li>
      ))}
    </ul>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function DashboardClient() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(false);

  // Client-side data (localStorage-backed)
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [certsCount, setCertsCount] = useState(0);
  const [lastCertName, setLastCertName] = useState<string | null>(null);
  const [modulesCompleted, setModulesCompleted] = useState(0);
  const [totalModules, setTotalModules] = useState(0);
  const [weeklyGoal, setWeeklyGoal] = useState<{
    lessonsTarget: number;
    lessonsCompleted: number;
    percentage: number;
  } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setMe(await getMe());
      } catch {
        setMe(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    // Record daily login (grants XP if first login today)
    recordDailyLogin();

    // Load all client-side stats
    const playerStats = getPlayerStats();
    setStats(playerStats);

    const completionStats = getCompletionStats();
    setModulesCompleted(completionStats.completed);
    setTotalModules(Object.keys(MODULE_REGISTRY).length);

    const certs = getCertificates();
    setCertsCount(certs.length);
    if (certs.length > 0) {
      setLastCertName(certs[certs.length - 1].moduleName);
    }

    setWeeklyGoal(getWeeklyGoalProgress());

    // Trigger fade-in after data is ready
    const t = setTimeout(() => setVisible(true), 50);
    return () => clearTimeout(t);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-cyan-500/30 border-t-cyan-500 animate-spin" />
      </div>
    );
  }

  const xpInfo = stats ? xpToNextLevel(stats.totalXP) : null;
  const moduleRingPct =
    totalModules > 0 ? Math.round((modulesCompleted / totalModules) * 100) : 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-950">
      <SiteNav
        userLabel={me?.displayName ?? me?.email ?? null}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <Link
              href="/"
              className="text-xs text-slate-500 hover:text-cyan-400 transition-colors duration-150 mb-2 inline-block"
            >
              ← Back to School
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-white font-space">
              {me?.displayName
                ? `Welcome back, ${me.displayName.split(" ")[0]}`
                : "My Dashboard"}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Track your progress, streaks, and achievements
            </p>
          </div>
          <LevelBadge size="lg" />
        </div>

        {/* ── Section 1: 4 Stat Cards ─────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

          {/* Card 1: Modules Completed */}
          <StatCard accentClass="bg-gradient-to-r from-cyan-500 to-blue-500" visible={visible}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">
                  Modules
                </p>
                <p className="text-3xl font-bold text-white tabular-nums leading-none">
                  {modulesCompleted}
                  <span className="text-base font-normal text-slate-500">
                    /{totalModules}
                  </span>
                </p>
                <p className="text-xs text-slate-500 mt-1">completed</p>
              </div>
              <ProgressRing
                percentage={moduleRingPct}
                gradId="ringCyan"
                gradStart="#00f0ff"
                gradEnd="#0080ff"
              />
            </div>
          </StatCard>

          {/* Card 2: Total XP */}
          <StatCard accentClass="bg-gradient-to-r from-purple-500 to-pink-500" visible={visible}>
            <div className="flex flex-col gap-2">
              <p className="text-xs text-slate-400 uppercase tracking-wider">
                Total XP
              </p>
              <p className="text-3xl font-bold text-white tabular-nums leading-none">
                {stats?.totalXP ?? 0}
                <span className="text-sm font-normal text-slate-400 ml-1">xp</span>
              </p>
              <LevelBadge size="sm" />
              {xpInfo?.next && (
                <div className="flex flex-col gap-1 mt-1">
                  <XPBar progressPct={xpInfo.progress} />
                  <p className="text-[10px] text-slate-500 tabular-nums">
                    {xpInfo.remaining} XP to {xpInfo.next}
                  </p>
                </div>
              )}
              {!xpInfo?.next && (
                <p className="text-[10px] text-amber-400">Max level reached!</p>
              )}
            </div>
          </StatCard>

          {/* Card 3: Streak */}
          <StatCard
            accentClass="bg-gradient-to-r from-amber-500 to-orange-500"
            visible={visible}
          >
            <div className="flex flex-col gap-1">
              <p className="text-xs text-slate-400 uppercase tracking-wider">
                Streak
              </p>
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`text-3xl font-bold tabular-nums leading-none ${
                    (stats?.currentStreak ?? 0) >= 3
                      ? "text-amber-400"
                      : "text-white"
                  }`}
                >
                  {stats?.currentStreak ?? 0}
                </span>
                <span className="text-base text-amber-400">
                  {(stats?.currentStreak ?? 0) > 0 ? "🔥" : ""}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {stats?.currentStreak === 1 ? "day" : "days"} in a row
              </p>
              {(stats?.longestStreak ?? 0) > 0 && (
                <p className="text-[10px] text-slate-600 tabular-nums mt-1">
                  Best: {stats?.longestStreak} day
                  {stats?.longestStreak !== 1 ? "s" : ""}
                </p>
              )}
              {(stats?.currentStreak ?? 0) >= 3 && (
                <div className="mt-1 w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </div>
          </StatCard>

          {/* Card 4: Certificates */}
          <StatCard
            accentClass="bg-gradient-to-r from-emerald-500 to-teal-500"
            visible={visible}
          >
            <div className="flex flex-col gap-1">
              <p className="text-xs text-slate-400 uppercase tracking-wider">
                Certificates
              </p>
              <p className="text-3xl font-bold text-emerald-400 tabular-nums leading-none">
                {certsCount}
              </p>
              <p className="text-xs text-slate-500">
                {certsCount === 1 ? "certificate" : "certificates"} earned
              </p>
              {lastCertName && (
                <p className="text-[10px] text-slate-500 truncate mt-1">
                  Latest: {lastCertName}
                </p>
              )}
              <Link
                href="/certificates"
                className="mt-2 text-[10px] text-emerald-400 hover:text-emerald-300 transition-colors duration-150 uppercase tracking-wider font-semibold"
              >
                View all →
              </Link>
            </div>
          </StatCard>
        </div>

        {/* ── Section 2: Recent Activity ───────────────────────────────── */}
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-5 sm:p-6">
          <h2 className="text-base font-semibold text-white mb-4">
            Recent Activity
          </h2>
          {stats ? (
            <ActivityFeed events={stats.xpHistory} />
          ) : (
            <p className="text-sm text-slate-500 py-4 text-center">
              Start a lesson to see your activity here
            </p>
          )}
        </div>

        {/* ── Section 3: Weekly Goal + XP Trend ───────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Weekly Goal */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="text-base font-semibold text-white">
              Weekly Goal
            </h2>
            {weeklyGoal ? (
              <>
                <p className="text-sm text-slate-400">
                  Complete {weeklyGoal.lessonsTarget} lessons this week
                </p>

                {weeklyGoal.percentage >= 100 ? (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-lg">🎉</span>
                    <p className="text-sm font-medium text-emerald-400">
                      Goal reached! Keep going.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300 tabular-nums">
                        {weeklyGoal.lessonsCompleted} / {weeklyGoal.lessonsTarget} lessons
                      </span>
                      <span className="text-sm text-slate-400 tabular-nums">
                        {weeklyGoal.percentage}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-700"
                        style={{ width: `${weeklyGoal.percentage}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      {weeklyGoal.lessonsTarget - weeklyGoal.lessonsCompleted} more lesson
                      {weeklyGoal.lessonsTarget - weeklyGoal.lessonsCompleted !== 1
                        ? "s"
                        : ""}{" "}
                      to hit your goal
                    </p>
                  </div>
                )}

                <Link
                  href="/"
                  className="mt-auto self-start text-xs text-cyan-400 hover:text-cyan-300 transition-colors duration-150 font-medium"
                >
                  Browse modules →
                </Link>
              </>
            ) : (
              <p className="text-sm text-slate-500">Loading goal...</p>
            )}
          </div>

          {/* XP Trend */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                XP Trend
              </h2>
              <span className="text-xs text-slate-500">Last 7 days</span>
            </div>
            <XPTrendChart />
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
