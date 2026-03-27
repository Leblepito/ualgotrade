"use client";

import { useMemo } from "react";

/* ═══════════════════════════════════════════════════════════
   Marketing Analytics Dashboard — SEO & campaign analytics
   All mock data — no real API calls
   ═══════════════════════════════════════════════════════════ */

/* ── Types ── */

interface LandingPage {
  path: string;
  views: number;
  bounceRate: string;
  avgTime: string;
  trend: "up" | "down" | "flat";
}

interface Campaign {
  name: string;
  platform: string;
  platformColor: string;
  spend: string;
  conversions: number;
  roas: string;
  roasUp: boolean;
}

interface CoreWebVital {
  metric: string;
  value: string;
  threshold: string;
  status: "good" | "needs-improvement" | "poor";
}

/* ── Mock Data ── */

const MOCK_LANDING_PAGES: LandingPage[] = [
  { path: "/", views: 18420, bounceRate: "28.4%", avgTime: "4:12", trend: "up" },
  { path: "/indicators", views: 9810, bounceRate: "21.7%", avgTime: "6:45", trend: "up" },
  { path: "/education", views: 6340, bounceRate: "35.2%", avgTime: "3:28", trend: "flat" },
  { path: "/pricing", views: 5230, bounceRate: "44.1%", avgTime: "2:58", trend: "up" },
  { path: "/backtest", views: 4110, bounceRate: "18.9%", avgTime: "7:33", trend: "up" },
  { path: "/blog", views: 3670, bounceRate: "52.0%", avgTime: "2:14", trend: "down" },
  { path: "/signals", views: 2890, bounceRate: "31.6%", avgTime: "4:51", trend: "flat" },
  { path: "/how-it-works", views: 1730, bounceRate: "39.8%", avgTime: "3:05", trend: "down" },
];

const MOCK_CAMPAIGNS: Campaign[] = [
  {
    name: "BTC Trading Signals — EN",
    platform: "Google Ads",
    platformColor: "#4285f4",
    spend: "$1,240",
    conversions: 89,
    roas: "3.8x",
    roasUp: true,
  },
  {
    name: "Elliott Wave EA — TR",
    platform: "Meta Ads",
    platformColor: "#1877f2",
    spend: "$680",
    conversions: 47,
    roas: "2.9x",
    roasUp: false,
  },
  {
    name: "Crypto Strategy Builder",
    platform: "Twitter/X",
    platformColor: "#1da1f2",
    spend: "$420",
    conversions: 31,
    roas: "4.2x",
    roasUp: true,
  },
  {
    name: "Yandex — RU / KZ Trading",
    platform: "Yandex Direct",
    platformColor: "#ff0000",
    spend: "$310",
    conversions: 22,
    roas: "2.4x",
    roasUp: false,
  },
];

const MOCK_VITALS: CoreWebVital[] = [
  { metric: "LCP", value: "1.8s", threshold: "< 2.5s", status: "good" },
  { metric: "INP", value: "145ms", threshold: "< 200ms", status: "good" },
  { metric: "CLS", value: "0.07", threshold: "< 0.1", status: "good" },
];

const TRAFFIC_SOURCES = [
  { label: "Organic", value: 62, color: "#00ff88" },
  { label: "Direct", value: 18, color: "#00f0ff" },
  { label: "Social", value: 12, color: "#a855f7" },
  { label: "Referral", value: 8, color: "#ffaa00" },
];

/* ═══════════════════════════════════════════════════════════
   SUB-COMPONENTS
   ═══════════════════════════════════════════════════════════ */

function KpiCard({
  label,
  value,
  sub,
  accent,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  accent: string;
  icon: React.ReactNode;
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
        {sub && (
          <p className="text-xs mt-1" style={{ color: "var(--u2-text-muted)" }}>{sub}</p>
        )}
      </div>
    </div>
  );
}

function TrafficSourceChart() {
  const total = TRAFFIC_SOURCES.reduce((s, t) => s + t.value, 0);

  const trafficWithOffset = useMemo(() =>
    TRAFFIC_SOURCES.reduce<Array<{ label: string; value: number; color: string; pct: number; offset: number }>>((acc, src) => {
      const pct = (src.value / total) * 100;
      const prevEnd = acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].pct : 0;
      acc.push({ ...src, pct, offset: prevEnd });
      return acc;
    }, []),
  [total]);

  return (
    <div
      className="rounded-xl p-5 h-full"
      style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
    >
      <h2 className="text-xs font-semibold uppercase tracking-wider mb-5" style={{ color: "var(--u2-text-muted)" }}>
        Traffic Sources
      </h2>

      {/* Stacked bar */}
      <div className="flex h-3 rounded-full overflow-hidden gap-0.5 mb-5">
        {TRAFFIC_SOURCES.map((src) => (
          <div
            key={src.label}
            className="h-full rounded-full"
            style={{ width: `${(src.value / total) * 100}%`, background: src.color }}
          />
        ))}
      </div>

      {/* Donut-style visual (CSS) */}
      <div className="flex items-center justify-center mb-5">
        <div className="relative w-24 h-24">
          <svg viewBox="0 0 36 36" className="w-24 h-24 -rotate-90">
            {trafficWithOffset.map((src) => {
              const circumference = 2 * Math.PI * 15.9155;
              const strokeDasharray = `${(src.pct / 100) * circumference} ${circumference}`;
              const strokeDashoffset = -((src.offset / 100) * circumference);
              return (
                <circle
                  key={src.label}
                  cx="18"
                  cy="18"
                  r="15.9155"
                  fill="transparent"
                  stroke={src.color}
                  strokeWidth="3.5"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold font-mono" style={{ color: "var(--u2-text-primary)" }}>
              45.2K
            </span>
            <span className="text-[9px] uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>
              visitors
            </span>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="space-y-2.5">
        {TRAFFIC_SOURCES.map((src) => (
          <div key={src.label} className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: src.color }} />
            <span className="flex-1 text-xs" style={{ color: "var(--u2-text-secondary)" }}>{src.label}</span>
            <div className="w-16 h-1 rounded-full overflow-hidden" style={{ background: "var(--u2-surface-overlay)" }}>
              <div
                className="h-full rounded-full"
                style={{ width: `${src.value}%`, background: src.color }}
              />
            </div>
            <span className="text-xs font-mono font-bold w-8 text-right" style={{ color: src.color }}>
              {src.value}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TrendIcon({ trend }: { trend: LandingPage["trend"] }) {
  if (trend === "up") {
    return (
      <svg className="w-3.5 h-3.5 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
      </svg>
    );
  }
  if (trend === "down") {
    return (
      <svg className="w-3.5 h-3.5 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 4.5l15 15m0 0V8.25m0 11.25H8.25" />
      </svg>
    );
  }
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} style={{ color: "var(--u2-text-muted)" }}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
    </svg>
  );
}

function VitalStatusDot({ status }: { status: CoreWebVital["status"] }) {
  const colors = { good: "#00ff88", "needs-improvement": "#ffaa00", poor: "#ff3366" };
  return (
    <span
      className="inline-block h-2 w-2 rounded-full flex-shrink-0"
      style={{ background: colors[status] }}
    />
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN CLIENT COMPONENT
   ═══════════════════════════════════════════════════════════ */

export function MarketingAnalyticsClient() {
  return (
    <div className="p-6 lg:p-8 max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/5 px-3 py-1 text-[11px] font-semibold text-amber-400 mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
          SEO & Analytics
        </div>
        <h1 className="text-2xl font-bold font-display mb-1" style={{ color: "var(--u2-text-primary)" }}>
          Marketing Dashboard
        </h1>
        <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>
          SEO metrics, campaign analytics, and site health — mock data
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <KpiCard
          label="Total Visitors"
          value="45.2K"
          sub="last 30 days"
          accent="#00f0ff"
          icon={
            <svg className="w-4 h-4 text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
            </svg>
          }
        />
        <KpiCard
          label="Organic Traffic"
          value="28.1K"
          sub="+12.4% vs last month"
          accent="#00ff88"
          icon={
            <svg className="w-4 h-4 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
          }
        />
        <KpiCard
          label="Bounce Rate"
          value="34.2%"
          sub="-2.1% improvement"
          accent="#a855f7"
          icon={
            <svg className="w-4 h-4 text-[#a855f7]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7.5L7.5 3m0 0L12 7.5M7.5 3v13.5m13.5 0L16.5 21m0 0L12 16.5m4.5 4.5V7.5" />
            </svg>
          }
        />
        <KpiCard
          label="Avg Session"
          value="3:42"
          sub="minutes per visit"
          accent="#ffaa00"
          icon={
            <svg className="w-4 h-4 text-[#ffaa00]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
            </svg>
          }
        />
      </div>

      {/* Traffic Sources + Top Landing Pages */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-8">
        {/* Traffic sources — 2 cols */}
        <div className="lg:col-span-2">
          <TrafficSourceChart />
        </div>

        {/* Top Landing Pages — 3 cols */}
        <div className="lg:col-span-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
            Top Landing Pages
          </h2>
          <div
            className="rounded-xl overflow-hidden"
            style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
          >
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-overlay)" }}>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Page</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Views</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-wider hidden sm:table-cell" style={{ color: "var(--u2-text-muted)" }}>Bounce</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-wider hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>Avg Time</th>
                  <th className="px-4 py-3 w-8" />
                </tr>
              </thead>
              <tbody>
                {MOCK_LANDING_PAGES.map((page, i) => (
                  <tr
                    key={page.path}
                    className="transition-colors hover:bg-[var(--u2-surface-overlay)]"
                    style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
                  >
                    <td className="px-4 py-2.5">
                      <span className="text-xs font-mono" style={{ color: "var(--u2-text-primary)" }}>
                        {page.path}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span className="text-xs font-mono font-semibold" style={{ color: "var(--u2-text-secondary)" }}>
                        {page.views.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right hidden sm:table-cell">
                      <span
                        className="text-xs font-mono"
                        style={{ color: parseFloat(page.bounceRate) > 45 ? "#ff3366" : parseFloat(page.bounceRate) > 35 ? "#ffaa00" : "#00ff88" }}
                      >
                        {page.bounceRate}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right hidden md:table-cell">
                      <span className="text-xs font-mono" style={{ color: "var(--u2-text-muted)" }}>
                        {page.avgTime}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 flex items-center justify-center">
                      <TrendIcon trend={page.trend} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Campaign Performance */}
      <div className="mb-8">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
          Campaign Performance
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {MOCK_CAMPAIGNS.map((campaign) => (
            <div
              key={campaign.name}
              className="rounded-xl p-4 flex flex-col gap-3 relative overflow-hidden"
              style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
            >
              <div
                className="absolute inset-0 opacity-[0.03] pointer-events-none"
                style={{ background: `radial-gradient(ellipse at top left, ${campaign.platformColor}, transparent 70%)` }}
              />
              {/* Platform badge */}
              <div className="flex items-center gap-2 relative z-10">
                <span
                  className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                  style={{
                    color: campaign.platformColor,
                    borderColor: `${campaign.platformColor}30`,
                    background: `${campaign.platformColor}12`,
                  }}
                >
                  {campaign.platform}
                </span>
              </div>
              {/* Name */}
              <p className="text-xs font-semibold leading-tight relative z-10" style={{ color: "var(--u2-text-primary)" }}>
                {campaign.name}
              </p>
              {/* Metrics */}
              <div className="grid grid-cols-3 gap-2 relative z-10">
                <div>
                  <p className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: "var(--u2-text-muted)" }}>Spend</p>
                  <p className="text-xs font-mono font-bold" style={{ color: "var(--u2-text-secondary)" }}>{campaign.spend}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: "var(--u2-text-muted)" }}>Conv.</p>
                  <p className="text-xs font-mono font-bold" style={{ color: "#00f0ff" }}>{campaign.conversions}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: "var(--u2-text-muted)" }}>ROAS</p>
                  <p className={`text-xs font-mono font-bold ${campaign.roasUp ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                    {campaign.roas}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SEO Health */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
          SEO Health
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Core Web Vitals */}
          <div
            className="rounded-xl p-5"
            style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
          >
            <div className="flex items-center gap-2 mb-4">
              <svg className="w-4 h-4 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>Core Web Vitals</h3>
            </div>
            <div className="space-y-3">
              {MOCK_VITALS.map((vital) => (
                <div
                  key={vital.metric}
                  className="flex items-center gap-4 px-3 py-3 rounded-lg"
                  style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)" }}
                >
                  <VitalStatusDot status={vital.status} />
                  <span className="text-sm font-mono font-bold w-10" style={{ color: "var(--u2-text-primary)" }}>
                    {vital.metric}
                  </span>
                  <span
                    className="text-sm font-mono font-bold flex-1"
                    style={{ color: vital.status === "good" ? "#00ff88" : vital.status === "needs-improvement" ? "#ffaa00" : "#ff3366" }}
                  >
                    {vital.value}
                  </span>
                  <span className="text-xs" style={{ color: "var(--u2-text-muted)" }}>
                    threshold: {vital.threshold}
                  </span>
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize"
                    style={{
                      color: vital.status === "good" ? "#00ff88" : vital.status === "needs-improvement" ? "#ffaa00" : "#ff3366",
                      borderColor: vital.status === "good" ? "#00ff8830" : vital.status === "needs-improvement" ? "#ffaa0030" : "#ff336630",
                      background: vital.status === "good" ? "#00ff8812" : vital.status === "needs-improvement" ? "#ffaa0012" : "#ff336612",
                    }}
                  >
                    {vital.status === "needs-improvement" ? "needs work" : vital.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Site health checklist */}
          <div
            className="rounded-xl p-5"
            style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
          >
            <div className="flex items-center gap-2 mb-4">
              <svg className="w-4 h-4 text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
              </svg>
              <h3 className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>Site Health Checklist</h3>
            </div>
            <div className="space-y-2">
              {[
                { label: "Sitemap submitted & indexed", status: true, detail: "46 pages indexed" },
                { label: "Hreflang tags (6 languages)", status: true, detail: "en, tr, th, ar, ru, zh" },
                { label: "Canonical URLs consistent", status: true, detail: "No conflicts detected" },
                { label: "robots.txt — admin paths excluded", status: true, detail: "/admin/* blocked" },
                { label: "Structured data (JSON-LD)", status: true, detail: "MedicalProcedure, WebSite" },
                { label: "Open Graph / Twitter Cards", status: false, detail: "Missing og:image on 3 pages" },
                { label: "HTTPS / SSL valid", status: true, detail: "Cert expires 2026-09-14" },
                { label: "Mobile-first viewport", status: true, detail: "All pages responsive" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors hover:bg-[var(--u2-surface-overlay)]"
                >
                  {item.status ? (
                    <svg className="w-4 h-4 text-[#00ff88] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 text-[#ffaa00] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                    </svg>
                  )}
                  <div className="flex-1 min-w-0">
                    <span
                      className="text-xs"
                      style={{ color: item.status ? "var(--u2-text-secondary)" : "#ffaa00" }}
                    >
                      {item.label}
                    </span>
                  </div>
                  <span className="text-[10px] shrink-0" style={{ color: "var(--u2-text-muted)" }}>
                    {item.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
