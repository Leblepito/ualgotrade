"use client";

import { useState, useEffect } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";
import { useI18n } from "@/lib/i18n/context";
import type { SystemStats } from "@/types/admin";

const API_BASE = apiBaseUrl();

function StatCard({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div
      className="rounded-lg p-5"
      style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
    >
      <p className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--u2-text-muted)" }}>{label}</p>
      <p className={`text-3xl font-bold font-mono ${color}`}>{value}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { t } = useI18n();
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="p-8">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#ff3366]/20 bg-[#ff3366]/5 px-3 py-1 text-[11px] font-semibold text-[#ff3366] mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ff3366] animate-pulse" />
          Admin Cockpit
        </div>
        <h1 className="text-2xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_dashboard_title")}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--u2-text-muted)" }}>
          Platform health overview — {new Date().toLocaleDateString()}
        </p>
      </div>

      {loading && (
        <div className="flex items-center gap-3 text-sm" style={{ color: "var(--u2-text-muted)" }}>
          <div className="w-4 h-4 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
          Loading stats...
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[#ff3366]/20 bg-[#ff3366]/5 px-4 py-3 text-sm text-[#ff3366]">
          Failed to load stats: {error}
        </div>
      )}

      {stats && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard label={t("admin_stats_total_users")} value={stats.totalUsers.toLocaleString()} color="text-[var(--u2-text-primary)]" />
            <StatCard label={t("admin_stats_active_subs")} value={stats.activeSubscriptions.toLocaleString()} color="text-[#00ff88]" />
            <StatCard label={t("admin_stats_daily_signups")} value={stats.dailySignups.toLocaleString()} color="text-[#00f0ff]" />
            <StatCard label={t("admin_stats_banned")} value={stats.bannedUsers.toLocaleString()} color="text-[#ff3366]" />
          </div>

          {/* Plan breakdown */}
          <div
            className="rounded-lg p-6"
            style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
          >
            <h2 className="text-sm font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
              Plan Breakdown
            </h2>
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "Free", value: stats.planBreakdown.free, color: "text-[var(--u2-text-muted)]", bg: "bg-[var(--u2-surface-overlay)]" },
                { label: "Pro", value: stats.planBreakdown.pro, color: "text-[#00f0ff]", bg: "bg-[#00f0ff]/5 border border-[#00f0ff]/10" },
                { label: "Premium", value: stats.planBreakdown.premium, color: "text-[#ffaa00]", bg: "bg-[#ffaa00]/5 border border-[#ffaa00]/10" },
              ].map((p) => (
                <div key={p.label} className={`rounded-lg p-4 text-center ${p.bg}`}>
                  <div className={`text-2xl font-bold font-mono ${p.color}`}>{p.value.toLocaleString()}</div>
                  <div className="text-xs mt-1" style={{ color: "var(--u2-text-muted)" }}>{p.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div className="mt-6 grid grid-cols-2 gap-3">
            {[
              { href: "/admin/users", label: t("admin_users_title"), desc: "Manage users, roles, and bans" },
              { href: "/admin/audit", label: t("admin_audit_title"), desc: "View all platform events" },
              { href: "/admin/payments", label: t("admin_payments_title"), desc: "Manage subscriptions" },
              { href: "/admin/bots", label: t("admin_bots_title"), desc: "Monitor active bots" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg p-4 transition-colors hover:bg-[var(--u2-surface-overlay)]"
                style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
              >
                <div className="text-sm font-semibold mb-1" style={{ color: "var(--u2-text-primary)" }}>{item.label}</div>
                <div className="text-xs" style={{ color: "var(--u2-text-muted)" }}>{item.desc}</div>
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
