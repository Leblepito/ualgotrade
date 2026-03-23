"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiBaseUrl } from "@/lib/publicEnv";
import { useI18n } from "@/lib/i18n/context";
import type { SystemStats } from "@/types/admin";

const API_BASE = apiBaseUrl();

function StatCard({
  label,
  value,
  sub,
  icon,
  accent,
  trend,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  accent: string;
  trend?: { value: string; up: boolean };
}) {
  return (
    <div
      className="rounded-xl p-5 flex flex-col gap-3 relative overflow-hidden"
      style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
    >
      <div
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{ background: `radial-gradient(ellipse at top right, ${accent}, transparent 70%)` }}
      />
      <div className="flex items-center justify-between relative z-10">
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>
          {label}
        </p>
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: `${accent}18`, border: `1px solid ${accent}25` }}
        >
          {icon}
        </div>
      </div>
      <div className="relative z-10">
        <p className="text-3xl font-bold font-mono" style={{ color: "var(--u2-text-primary)" }}>
          {value}
        </p>
        {(sub || trend) && (
          <div className="flex items-center gap-2 mt-1">
            {sub && <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>{sub}</p>}
            {trend && (
              <span className={`text-xs font-semibold ${trend.up ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                {trend.up ? "+" : ""}{trend.value}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div
      className="rounded-xl p-5 animate-pulse"
      style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
    >
      <div className="flex justify-between mb-3">
        <div className="h-3 w-24 rounded" style={{ background: "var(--u2-surface-overlay)" }} />
        <div className="h-8 w-8 rounded-lg" style={{ background: "var(--u2-surface-overlay)" }} />
      </div>
      <div className="h-8 w-16 rounded mb-2" style={{ background: "var(--u2-surface-overlay)" }} />
      <div className="h-3 w-20 rounded" style={{ background: "var(--u2-surface-overlay)" }} />
    </div>
  );
}

const QUICK_LINKS = [
  {
    href: "/admin/users",
    label: "User Management",
    desc: "Manage users, roles, and bans",
    accent: "#00f0ff",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
      </svg>
    ),
  },
  {
    href: "/admin/bots",
    label: "Bot Oversight",
    desc: "Monitor active bots & kill switch",
    accent: "#00ff88",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H4a2 2 0 01-2-2V5a2 2 0 012-2h16a2 2 0 012 2v10a2 2 0 01-2 2h-1" />
      </svg>
    ),
  },
  {
    href: "/admin/payments",
    label: "Payments",
    desc: "Subscriptions & transaction history",
    accent: "#ffaa00",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
    ),
  },
  {
    href: "/admin/audit",
    label: "Audit Logs",
    desc: "Full platform event history",
    accent: "#ff3366",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    href: "/admin/agents",
    label: "Agent Command",
    desc: "AI agent team real-time status",
    accent: "#a855f7",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 002.25-2.25V6.75a2.25 2.25 0 00-2.25-2.25H6.75A2.25 2.25 0 004.5 6.75v10.5a2.25 2.25 0 002.25 2.25zm.75-12h9v9h-9v-9z" />
      </svg>
    ),
  },
  {
    href: "/admin/marketing",
    label: "Marketing",
    desc: "Content pipeline & social media",
    accent: "#f59e0b",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535m0 0A23.74 23.74 0 0018.795 3m.38 1.125a23.91 23.91 0 011.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 001.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 010 3.46" />
      </svg>
    ),
  },
];

export default function AdminDashboardPage() {
  const { t } = useI18n();
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [activity, setActivity] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [metrics, setMetrics] = useState<any>(null);

  // Fetch business metrics (auto-refresh every 60s)
  useEffect(() => {
    const load = () => {
      fetch(`${API_BASE}/api/admin/metrics`, { credentials: "include" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (data) setMetrics(data); })
        .catch(() => {});
    };
    load();
    const iv = setInterval(load, 60_000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/api/admin/stats`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      })
      .then((data) => setStats(data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const fetchActivity = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/admin/audit-log?size=20`, { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          setActivity(Array.isArray(data) ? data : data.entries ?? []);
        }
      } catch { /* silent */ }
    };
    fetchActivity();
    const iv = setInterval(fetchActivity, 30_000);
    return () => clearInterval(iv);
  }, []);

  const totalPlanUsers = stats
    ? stats.planBreakdown.free + stats.planBreakdown.pro + stats.planBreakdown.premium
    : 0;

  return (
    <div className="p-6 lg:p-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#ff3366]/20 bg-[#ff3366]/5 px-3 py-1 text-[11px] font-semibold text-[#ff3366] mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ff3366] animate-pulse" />
          Admin Cockpit
        </div>
        <h1 className="text-2xl font-bold font-display mb-1" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_dashboard_title")}
        </h1>
        <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>
          Platform health overview — {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-[#ff3366]/20 bg-[#ff3366]/5 px-4 py-3 text-sm text-[#ff3366] mb-6">
          Failed to load stats: {error}
          <button
            onClick={() => { setError(null); setLoading(true); fetch(`${API_BASE}/api/admin/stats`, { credentials: "include" }).then(r => r.json()).then(setStats).catch(e => setError(e.message)).finally(() => setLoading(false)); }}
            className="ml-3 underline opacity-70 hover:opacity-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
        ) : stats ? (
          <>
            <StatCard
              label={t("admin_stats_total_users")}
              value={stats.totalUsers.toLocaleString()}
              sub="registered accounts"
              accent="#00f0ff"
              icon={<svg className="w-4 h-4 text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" /></svg>}
            />
            <StatCard
              label={t("admin_stats_active_subs")}
              value={stats.activeSubscriptions.toLocaleString()}
              sub="paid subscribers"
              accent="#00ff88"
              trend={{ value: `${Math.round((stats.activeSubscriptions / Math.max(stats.totalUsers, 1)) * 100)}%`, up: true }}
              icon={<svg className="w-4 h-4 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
            />
            <StatCard
              label={t("admin_stats_daily_signups")}
              value={`+${stats.dailySignups}`}
              sub="today"
              accent="#a855f7"
              icon={<svg className="w-4 h-4 text-[#a855f7]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
            />
            <StatCard
              label={t("admin_stats_banned")}
              value={stats.bannedUsers.toLocaleString()}
              sub="banned users"
              accent="#ff3366"
              icon={<svg className="w-4 h-4 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>}
            />
          </>
        ) : null}
      </div>

      {/* MRR Revenue Card */}
      {stats?.revenue && (
        <div className="grid grid-cols-1 gap-4 mb-8">
          <StatCard
            label="Monthly Revenue (MRR)"
            value={`$${stats.revenue.mrr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            sub={`${stats.revenue.proPaid} Pro + ${stats.revenue.premiumPaid} Premium (excl. admin grants)`}
            accent="#ffaa00"
            icon={<svg className="w-4 h-4 text-[#ffaa00]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
          />
        </div>
      )}

      {/* Plan Breakdown + Quick Links row */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-8">
        {/* Plan breakdown — 2 cols */}
        <div
          className="lg:col-span-2 rounded-xl p-5"
          style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
            Plan Distribution
          </h2>
          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map(i => (
                <div key={i} className="flex items-center gap-3">
                  <div className="h-4 w-4 rounded-full" style={{ background: "var(--u2-surface-overlay)" }} />
                  <div className="flex-1 h-3 rounded" style={{ background: "var(--u2-surface-overlay)" }} />
                  <div className="h-3 w-8 rounded" style={{ background: "var(--u2-surface-overlay)" }} />
                </div>
              ))}
            </div>
          ) : stats ? (
            <div className="space-y-4">
              {[
                { label: "Free", value: stats.planBreakdown.free, color: "#94a3b8" },
                { label: "Pro", value: stats.planBreakdown.pro, color: "#00f0ff" },
                { label: "Premium", value: stats.planBreakdown.premium, color: "#ffaa00" },
              ].map((p) => {
                const pct = totalPlanUsers > 0 ? Math.round((p.value / totalPlanUsers) * 100) : 0;
                return (
                  <div key={p.label}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full inline-block" style={{ background: p.color }} />
                        <span className="text-xs font-medium" style={{ color: "var(--u2-text-secondary)" }}>{p.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold" style={{ color: p.color }}>{p.value.toLocaleString()}</span>
                        <span className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>{pct}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--u2-surface-overlay)" }}>
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${pct}%`, background: p.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Activity summary — 3 cols */}
        <div
          className="lg:col-span-3 rounded-xl p-5"
          style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
            Recent Activity
          </h2>
          <div className="space-y-2">
            {activity.length === 0 ? (
              <p className="text-xs text-center py-4" style={{ color: "var(--u2-text-muted)" }}>No recent activity</p>
            ) : // eslint-disable-next-line @typescript-eslint/no-explicit-any
            activity.map((entry: any, i: number) => {
              const actionColor = entry.action?.includes("login") ? "#00f0ff"
                : entry.action?.includes("payment") || entry.action?.includes("subscription") ? "#ffaa00"
                : entry.action?.includes("ban") || entry.action?.includes("error") ? "#ff3366"
                : entry.action?.includes("register") || entry.action?.includes("signup") ? "#a855f7"
                : "#00ff88";
              const icon = entry.action?.includes("login") ? "▶"
                : entry.action?.includes("complete") || entry.action?.includes("success") ? "✓"
                : "◆";
              const msg = entry.description ?? entry.action ?? "System event";
              const time = entry.createdAt
                ? new Date(entry.createdAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
                : "";
              return (
                <div key={entry.id ?? i} className="flex items-start gap-3 py-2" style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}>
                  <span className="text-[10px] font-mono mt-0.5 w-3 shrink-0" style={{ color: actionColor }}>{icon}</span>
                  <span className="text-xs flex-1 truncate" style={{ color: "var(--u2-text-secondary)" }}>{msg}</span>
                  <span className="text-[10px] font-mono shrink-0" style={{ color: "var(--u2-text-muted)" }}>{time}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Business Metrics (from /api/admin/metrics, auto-refresh 60s) */}
      {metrics && (
        <div className="mb-8">
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
            Business Metrics
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Strategies" value={metrics.strategies_total ?? 0} accent="#00f0ff"
              icon={<svg className="w-4 h-4 text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" /></svg>} />
            <StatCard label="Backtests" value={metrics.backtests_total ?? 0} accent="#a855f7"
              icon={<svg className="w-4 h-4 text-[#a855f7]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" /></svg>} />
            <StatCard label="Signals Today" value={metrics.signals_today ?? 0} accent="#00ff88"
              icon={<svg className="w-4 h-4 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9.348 14.651a3.75 3.75 0 010-5.303m5.304 0a3.75 3.75 0 010 5.303m-7.425 2.122a6.75 6.75 0 010-9.546m9.546 0a6.75 6.75 0 010 9.546M5.106 18.894c-3.808-3.808-3.808-9.98 0-13.789m13.788 0c3.808 3.808 3.808 9.981 0 13.79M12 12h.008v.007H12V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" /></svg>} />
            <StatCard label="Newsletter Subs" value={metrics.newsletter_subscribers ?? 0} accent="#ffaa00"
              icon={<svg className="w-4 h-4 text-[#ffaa00]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" /></svg>} />
          </div>
        </div>
      )}

      {/* Quick Links */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
          Quick Navigation
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg flex items-start gap-3"
              style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
            >
              <div
                className="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center transition-colors"
                style={{ background: `${item.accent}12`, color: item.accent, border: `1px solid ${item.accent}20` }}
              >
                {item.icon}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold mb-0.5 group-hover:text-[var(--u2-text-primary)] transition-colors" style={{ color: "var(--u2-text-primary)" }}>
                  {item.label}
                </div>
                <div className="text-xs leading-relaxed" style={{ color: "var(--u2-text-muted)" }}>{item.desc}</div>
              </div>
              <svg className="w-4 h-4 ml-auto flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: item.accent }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
