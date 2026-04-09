"use client";

import { useState } from "react";
import { Users, DollarSign, Bot, Radio } from "lucide-react";
import { AdminKPICard } from "@/components/admin/AdminKPICard";
import { RevenueChart } from "@/components/admin/RevenueChart";
import { UserFunnelChart } from "@/components/admin/UserFunnelChart";
import { useI18n } from "@/lib/i18n/context";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ */
/*  Mock sparkline data (12 points each)                               */
/* ------------------------------------------------------------------ */
const sparkUsers = [11200, 11450, 11680, 11900, 12050, 12180, 12320, 12410, 12530, 12640, 12750, 12847];
const sparkRevenue = [38200, 39800, 41000, 42500, 43200, 44100, 45000, 45800, 46500, 47200, 47800, 48320];
const sparkBots = [2680, 2750, 2810, 2880, 2940, 3010, 3060, 3090, 3130, 3170, 3210, 3241];
const sparkSignals = [128, 132, 140, 136, 145, 138, 148, 142, 150, 144, 152, 156];

/* ------------------------------------------------------------------ */
/*  Recent signups mock data                                           */
/* ------------------------------------------------------------------ */
interface RecentSignup {
  id: number;
  name: string;
  email: string;
  plan: "Free" | "Pro" | "Premium";
  date: string;
}

const RECENT_SIGNUPS: RecentSignup[] = [
  { id: 1, name: "Alex Johnson", email: "al***@gmail.com", plan: "Pro", date: "2026-03-26" },
  { id: 2, name: "Maria Santos", email: "ma***@outlook.com", plan: "Free", date: "2026-03-26" },
  { id: 3, name: "Kenji Tanaka", email: "ke***@yahoo.co.jp", plan: "Premium", date: "2026-03-25" },
  { id: 4, name: "Elena Volkov", email: "el***@yandex.ru", plan: "Pro", date: "2026-03-25" },
  { id: 5, name: "Omar Hassan", email: "om***@gmail.com", plan: "Free", date: "2026-03-25" },
  { id: 6, name: "Sophie Chen", email: "so***@proton.me", plan: "Pro", date: "2026-03-24" },
  { id: 7, name: "Liam Murphy", email: "li***@icloud.com", plan: "Free", date: "2026-03-24" },
  { id: 8, name: "Yuki Sato", email: "yu***@gmail.com", plan: "Premium", date: "2026-03-24" },
  { id: 9, name: "Fatima Ali", email: "fa***@hotmail.com", plan: "Free", date: "2026-03-23" },
  { id: 10, name: "Carlos Diaz", email: "ca***@gmail.com", plan: "Pro", date: "2026-03-23" },
];

/* ------------------------------------------------------------------ */
/*  Plan badge                                                         */
/* ------------------------------------------------------------------ */
function PlanBadge({ plan }: { plan: "Free" | "Pro" | "Premium" }) {
  const styles: Record<string, string> = {
    Free: "border-slate-500/30 text-slate-400 bg-slate-500/10",
    Pro: "border-[var(--u2-hero-accent)]/30 text-[var(--u2-hero-accent)] bg-[var(--u2-hero-accent)]/10",
    Premium: "border-[var(--u2-trade-neutral)]/30 text-[var(--u2-trade-neutral)] bg-[var(--u2-trade-neutral)]/10",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${styles[plan]}`}>
      {plan}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Admin Dashboard Client                                             */
/* ------------------------------------------------------------------ */
export default function AdminDashboardClient() {
  const { t } = useI18n();
  const [currentDate] = useState(() =>
    new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long", day: "numeric",
    })
  );

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--u2-hero-accent)]/20 bg-[var(--u2-hero-accent)]/[0.03] px-3 py-1 text-[11px] font-semibold text-[var(--u2-hero-accent)] mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--u2-hero-accent)] animate-pulse" />
          {t("admin_panel")}
        </div>
        <h1 className="text-2xl font-bold font-display text-white mb-1">
          {t("admin_dashboard_title")}
        </h1>
        <p className="text-sm text-slate-400" suppressHydrationWarning>
          {t("admin_health_overview")} — {currentDate}
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminKPICard
          title={t("admin_stats_total_users")}
          value="12,847"
          previousValue="11,923"
          changePercent={7.7}
          sparklineData={sparkUsers}
          icon={Users}
          accentColor="var(--u2-hero-accent)"
        />
        <AdminKPICard
          title={t("admin_monthly_revenue")}
          value="$48,320"
          previousValue="$43,020"
          changePercent={12.3}
          sparklineData={sparkRevenue}
          icon={DollarSign}
          accentColor="var(--u2-trade-bullish)"
        />
        <AdminKPICard
          title={t("admin_active_bots_count")}
          value="3,241"
          previousValue="2,928"
          changePercent={10.7}
          sparklineData={sparkBots}
          icon={Bot}
          accentColor="var(--u2-trade-neutral)"
        />
        <AdminKPICard
          title={t("admin_signals_today")}
          value="156"
          previousValue="148"
          changePercent={5.2}
          sparklineData={sparkSignals}
          icon={Radio}
          accentColor="#a855f7"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RevenueChart data={[]} />
        <UserFunnelChart />
      </div>

      {/* Recent Signups Table */}
      <div className={cn(tw.card, "overflow-hidden")}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <Users className={cn("w-4 h-4", tw.accent, "opacity-60")} />
            <h3 className="text-sm font-bold text-white">{t("admin_recent_signups")}</h3>
          </div>
          <span className="text-[11px] text-slate-500">{t("admin_last_registrations")}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/[0.06]">
                <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t("admin_table_name")}</th>
                <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t("admin_table_email")}</th>
                <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t("admin_table_plan")}</th>
                <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t("admin_table_signup_date")}</th>
              </tr>
            </thead>
            <tbody>
              {RECENT_SIGNUPS.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors"
                >
                  <td className="px-5 py-3 text-xs font-medium text-white">{row.name}</td>
                  <td className="px-5 py-3 text-xs text-slate-400 font-mono">{row.email}</td>
                  <td className="px-5 py-3">
                    <PlanBadge plan={row.plan} />
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-500 tabular-nums">{row.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
