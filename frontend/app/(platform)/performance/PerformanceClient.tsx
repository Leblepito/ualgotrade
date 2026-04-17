"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { useTradingContext } from "@/contexts/TradingContext";
import { PerformanceHeatmap } from "@/components/trading/PerformanceHeatmap";
import { useI18n } from "@/lib/i18n/context";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";
import { fetcher } from "@/lib/fetcher";
import { CardSkeleton, TableSkeleton } from "@/components/ui/CardSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

// ------------------------------------------------------------------
// Types
// ------------------------------------------------------------------
interface DayData {
  date: string;
  pnl: number;
}

interface MonthlyRow {
  month: string;
  pnl: number;
  trades: number;
  winRate: number;
}

interface TradeRow {
  date: string;
  symbol: string;
  side: "Long" | "Short";
  entry: number;
  exit: number;
  pnl: number;
}

// ------------------------------------------------------------------
// Period tabs
// ------------------------------------------------------------------
const PERIODS = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "1Y", days: 365 },
  { label: "All", days: 0 },
] as const;

// ------------------------------------------------------------------
// Fallback mock generators (used when API is unavailable)
// ------------------------------------------------------------------
function generateFallbackHeatmap(): DayData[] {
  const result: DayData[] = [];
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 364);

  for (let i = 0; i < 365; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const roll = Math.random();
    let pnl = 0;
    if (roll < 0.70) pnl = +(20 + Math.random() * 2480).toFixed(0);
    else if (roll < 0.90) pnl = -(15 + Math.random() * 1785).toFixed(0);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    result.push({ date: `${yyyy}-${mm}-${dd}`, pnl: +pnl });
  }
  return result;
}

const FALLBACK_MONTHLY: MonthlyRow[] = [
  { month: "January", pnl: 4280, trades: 87, winRate: 71.3 },
  { month: "February", pnl: -1340, trades: 74, winRate: 58.1 },
  { month: "March", pnl: 6120, trades: 92, winRate: 76.1 },
  { month: "April", pnl: 2890, trades: 81, winRate: 69.1 },
  { month: "May", pnl: -560, trades: 68, winRate: 52.9 },
  { month: "June", pnl: 8430, trades: 95, winRate: 78.9 },
  { month: "July", pnl: 3760, trades: 88, winRate: 72.7 },
  { month: "August", pnl: 1920, trades: 79, winRate: 65.8 },
  { month: "September", pnl: -2180, trades: 71, winRate: 49.3 },
  { month: "October", pnl: 5640, trades: 90, winRate: 74.4 },
  { month: "November", pnl: 4310, trades: 86, winRate: 70.9 },
  { month: "December", pnl: 2150, trades: 63, winRate: 68.3 },
];

const FALLBACK_BEST: TradeRow[] = [
  { date: "2025-06-12", symbol: "BTCUSDT", side: "Long", entry: 68420, exit: 71890, pnl: 3470 },
  { date: "2025-03-08", symbol: "ETHUSDT", side: "Long", entry: 3280, exit: 3612, pnl: 2988 },
  { date: "2025-10-19", symbol: "SOLUSDT", side: "Long", entry: 142.5, exit: 168.3, pnl: 2580 },
  { date: "2025-06-28", symbol: "BTCUSDT", side: "Short", entry: 72100, exit: 69450, pnl: 2350 },
  { date: "2025-01-15", symbol: "ETHUSDT", side: "Long", entry: 3150, exit: 3480, pnl: 2180 },
];

const FALLBACK_WORST: TradeRow[] = [
  { date: "2025-09-03", symbol: "BTCUSDT", side: "Long", entry: 65800, exit: 63120, pnl: -2680 },
  { date: "2025-05-21", symbol: "ETHUSDT", side: "Short", entry: 3420, exit: 3690, pnl: -2160 },
  { date: "2025-02-14", symbol: "SOLUSDT", side: "Long", entry: 158.4, exit: 141.2, pnl: -1720 },
  { date: "2025-09-17", symbol: "BTCUSDT", side: "Short", entry: 62500, exit: 64100, pnl: -1540 },
  { date: "2025-05-09", symbol: "BNBUSDT", side: "Long", entry: 612, exit: 589, pnl: -1380 },
];

// ------------------------------------------------------------------
// API response types
// ------------------------------------------------------------------
interface DailyPnlResponse {
  data?: Array<{ date: string; pnl: number }>;
}

interface TradeHistoryResponse {
  trades?: Array<{
    date: string;
    symbol: string;
    side: "Long" | "Short";
    entry: number;
    exit: number;
    pnl: number;
  }>;
}

interface PerformanceResponse {
  monthly_pnl?: Array<{
    month: string;
    pnl: number;
    trades: number;
    win_rate: number;
  }>;
}

// ------------------------------------------------------------------
// Custom hook: fetch performance data with fallback to mock
// ------------------------------------------------------------------
function usePerformanceData(days: number) {
  const [heatmapData, setHeatmapData] = useState<DayData[]>([]);
  const [monthlyData, setMonthlyData] = useState<MonthlyRow[]>(FALLBACK_MONTHLY);
  const [bestTrades, setBestTrades] = useState<TradeRow[]>(FALLBACK_BEST);
  const [worstTrades, setWorstTrades] = useState<TradeRow[]>(FALLBACK_WORST);
  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    let live = false;

    // Fetch daily PnL for heatmap
    try {
      const pnlRes = await fetcher<DailyPnlResponse>(
        `/api/performance/daily-pnl?days=365`
      );
      if (pnlRes?.data && pnlRes.data.length > 0) {
        setHeatmapData(pnlRes.data.map((d) => ({ date: d.date, pnl: d.pnl })));
        live = true;
      } else {
        setHeatmapData(generateFallbackHeatmap());
      }
    } catch {
      setHeatmapData(generateFallbackHeatmap());
    }

    // Fetch monthly performance
    try {
      const perfRes = await fetcher<PerformanceResponse>(
        `/api/performance?days=${days || 365}`
      );
      if (perfRes?.monthly_pnl && perfRes.monthly_pnl.length > 0) {
        setMonthlyData(
          perfRes.monthly_pnl.map((m) => ({
            month: m.month,
            pnl: m.pnl,
            trades: m.trades,
            winRate: m.win_rate,
          }))
        );
        live = true;
      }
    } catch {
      // keep fallback
    }

    // Fetch trade history for best/worst
    try {
      const tradeRes = await fetcher<TradeHistoryResponse>(
        `/api/performance/trades?page=1&size=50`
      );
      if (tradeRes?.trades && tradeRes.trades.length > 0) {
        const sorted = [...tradeRes.trades].sort((a, b) => b.pnl - a.pnl);
        setBestTrades(sorted.slice(0, 5));
        setWorstTrades(sorted.slice(-5).reverse());
        live = true;
      }
    } catch {
      // keep fallback
    }

    setIsLive(live);
    setLoading(false);
  }, [days]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { heatmapData, monthlyData, bestTrades, worstTrades, isLive, loading };
}

// ------------------------------------------------------------------
// SVG Donut component
// ------------------------------------------------------------------
function DonutChart({
  label,
  value1,
  label1,
  color1,
  value2,
  label2,
  color2,
}: {
  label: string;
  value1: number;
  label1: string;
  color1: string;
  value2: number;
  label2: string;
  color2: string;
}) {
  const total = value1 + value2;
  const pct1 = total > 0 ? (value1 / total) * 100 : 0;
  const pct2 = total > 0 ? (value2 / total) * 100 : 0;

  // SVG circle math
  const r = 32;
  const circumference = 2 * Math.PI * r;
  const dash1 = (pct1 / 100) * circumference;
  const _dash2 = (pct2 / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-3">
      <span className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">
        {label}
      </span>
      <div className="relative">
        <svg width={80} height={80} viewBox="0 0 80 80">
          {/* Background ring */}
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="8"
          />
          {/* Segment 2 (bottom layer) */}
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke={color2}
            strokeWidth="8"
            strokeDasharray={`${circumference} 0`}
            strokeDashoffset="0"
            transform="rotate(-90 40 40)"
            style={{ opacity: 0.9 }}
          />
          {/* Segment 1 (top layer) */}
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke={color1}
            strokeWidth="8"
            strokeDasharray={`${dash1} ${circumference - dash1}`}
            strokeDashoffset="0"
            transform="rotate(-90 40 40)"
            strokeLinecap="round"
          />
        </svg>
        {/* Center percentage */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-white font-bold text-sm font-mono">
            {pct1.toFixed(0)}%
          </span>
        </div>
      </div>
      {/* Legend */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full inline-block"
            style={{ backgroundColor: color1 }}
          />
          <span className="text-[11px] text-slate-400">
            {label1} <span className="font-bold text-white">{pct1.toFixed(0)}%</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full inline-block"
            style={{ backgroundColor: color2 }}
          />
          <span className="text-[11px] text-slate-400">
            {label2} <span className="font-bold text-white">{pct2.toFixed(0)}%</span>
          </span>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Main Client Component
// ------------------------------------------------------------------
export default function PerformanceClient() {
  const { t } = useI18n();
  const { botStatus } = useTradingContext();
  const [activePeriod, setActivePeriod] = useState<number>(365);

  const { heatmapData, monthlyData, bestTrades, worstTrades, isLive, loading } =
    usePerformanceData(activePeriod);

  const monthTranslations: Record<string, string> = useMemo(() => ({
    January: t("month_jan"),
    February: t("month_feb"),
    March: t("month_mar"),
    April: t("month_apr"),
    May: t("month_may"),
    June: t("month_jun"),
    July: t("month_jul"),
    August: t("month_aug"),
    September: t("month_sep"),
    October: t("month_oct"),
    November: t("month_nov"),
    December: t("month_dec"),
  }), [t]);

  // Real bot stats (fallback to 0 when no data)
  const winCount = botStatus?.win_count ?? 0;
  const lossCount = botStatus?.loss_count ?? 0;
  const totalTrades = winCount + lossCount;
  const winPct = totalTrades > 0 ? Math.round((winCount / totalTrades) * 100) : 50;
  const lossPct = 100 - winPct;

  // Compute monthly totals
  const monthlyTotal = useMemo(() => {
    const totalPnl = monthlyData.reduce((s, r) => s + r.pnl, 0);
    const totalTrades = monthlyData.reduce((s, r) => s + r.trades, 0);
    const avgWin =
      monthlyData.length > 0
        ? monthlyData.reduce((s, r) => s + r.winRate, 0) / monthlyData.length
        : 0;
    return { totalPnl, totalTrades, avgWin };
  }, [monthlyData]);

  return (
    <div
      className="min-h-screen text-white"
      style={{ background: "var(--u2-trade-surface, #0a0a0f)" }}
    >
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-8">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {t("perf_title").split(" ").length > 1 ? (
                  <>{t("perf_title").split(" ")[0]} <span className="text-[#00f0ff]">{t("perf_title").split(" ").slice(1).join(" ")}</span></>
                ) : (
                  <span className="text-[#00f0ff]">{t("perf_title")}</span>
                )}
              </h1>
              {loading ? (
                <span className="text-[10px] text-slate-500 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-500 animate-pulse" />
                  Loading...
                </span>
              ) : isLive || botStatus ? (
                <span className="text-[10px] text-[#00ff88] flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-pulse" />
                  {t("perf_live_data")}
                </span>
              ) : (
                <span className="text-[10px] text-slate-500">{t("perf_demo_data")}</span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-1 uppercase tracking-wider">
              {t("perf_subtitle")}
            </p>
          </div>

          {/* Period tabs */}
          <div className="flex items-center gap-0 border border-white/[0.06] rounded-xl overflow-hidden">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                onClick={() => setActivePeriod(p.days)}
                className={`px-4 py-2 text-[11px] font-bold font-mono transition-all duration-150 relative ${
                  activePeriod === p.days
                    ? "text-[#00f0ff] bg-[#00f0ff]/[0.08]"
                    : "text-slate-500 hover:text-slate-300 bg-white/[0.02] hover:bg-white/[0.05]"
                }`}
              >
                {p.label}
                {activePeriod === p.days && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#00f0ff]" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Live KPI Cards (from botStatus) ── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={cn(tw.card, "px-4 py-3 flex flex-col gap-2")}>
                <Skeleton className="h-2 w-16 opacity-30" />
                <Skeleton className="h-5 w-20 opacity-50" />
              </div>
            ))
          ) : (
            <>
              {[
                { label: "Win Rate", value: botStatus?.win_rate?.toFixed(1) ?? "—", suffix: "%", color: (botStatus?.win_rate ?? 0) >= 50 ? "text-[#00ff88]" : "text-[#ff3366]" },
                { label: "Profit Factor", value: botStatus?.profit_factor?.toFixed(2) ?? "—", suffix: "", color: (botStatus?.profit_factor ?? 0) >= 1 ? "text-[#00ff88]" : "text-[#ff3366]" },
                { label: "Total P&L", value: `$${botStatus?.total_pnl?.toFixed(2) ?? "0.00"}`, suffix: "", color: (botStatus?.total_pnl ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]" },
                { label: "Avg Win", value: `$${botStatus?.avg_win?.toFixed(0) ?? "0"}`, suffix: "", color: "text-[#00ff88]" },
                { label: "Avg Loss", value: `$${botStatus?.avg_loss?.toFixed(0) ?? "0"}`, suffix: "", color: "text-[#ff3366]" },
                { label: "Closed Trades", value: String(botStatus?.closed_trades ?? 0), suffix: "", color: "text-[#00f0ff]" },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className={cn(tw.card, "px-4 py-3 flex flex-col gap-1")}
                >
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider font-medium">
                    {kpi.label}
                  </span>
                  <span className={`text-lg font-bold font-mono ${kpi.color}`}>
                    {kpi.value}{kpi.suffix}
                  </span>
                </div>
              ))}
            </>
          )}
        </div>

        {/* ── Performance Heatmap ── */}
        <div className="mb-8">
          {loading ? (
            <div className={cn(tw.card, "p-6")}>
              <Skeleton className="h-4 w-40 mb-6 opacity-40" />
              <Skeleton className="h-32 w-full opacity-20" />
            </div>
          ) : (
            <PerformanceHeatmap data={heatmapData} title="Daily PnL Heatmap" />
          )}
        </div>

        {/* ── 2-column: Monthly PnL + Trade Distribution ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* LEFT: Monthly PnL Table */}
          {loading ? (
            <TableSkeleton rows={12} />
          ) : (
            <div className={cn(tw.card, "overflow-hidden")}>
              <div className="px-5 py-4 border-b border-white/[0.06]">
                <h2 className="text-sm font-bold text-white">{t("perf_monthly_pnl")}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.06]">
                      <th className="text-left px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Month
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        PnL ($)
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Trades
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Win Rate
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyData.map((row) => (
                      <tr
                        key={row.month}
                        className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors duration-150"
                      >
                        <td className="px-4 py-2.5 text-slate-300 text-xs">
                          {monthTranslations[row.month] ?? row.month}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-bold font-mono text-xs ${
                            row.pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"
                          }`}
                        >
                          {row.pnl >= 0 ? "+" : ""}
                          ${Math.abs(row.pnl).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-400 font-mono text-xs">
                          {row.trades}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-400 font-mono text-xs">
                          {row.winRate.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                    {/* Total row */}
                    <tr className="border-t border-white/[0.10] bg-white/[0.02]">
                      <td className="px-4 py-3 text-white font-bold text-xs">
                        {t("perf_total")}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold font-mono text-xs ${
                          monthlyTotal.totalPnl >= 0
                            ? "text-[#00ff88]"
                            : "text-[#ff3366]"
                        }`}
                      >
                        {monthlyTotal.totalPnl >= 0 ? "+" : ""}
                        ${Math.abs(monthlyTotal.totalPnl).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-white font-bold font-mono text-xs">
                        {monthlyTotal.totalTrades}
                      </td>
                      <td className="px-4 py-3 text-right text-white font-bold font-mono text-xs">
                        {monthlyTotal.avgWin.toFixed(1)}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* RIGHT: Trade Distribution Donuts */}
          {loading ? (
            <div className={cn(tw.card, "p-6 h-full")}>
              <Skeleton className="h-4 w-40 mb-10 opacity-40" />
              <div className="flex justify-around">
                <div className="flex flex-col items-center gap-4">
                  <Skeleton className="h-20 w-20 rounded-full opacity-30" />
                  <Skeleton className="h-3 w-24 opacity-20" />
                </div>
                <div className="flex flex-col items-center gap-4">
                  <Skeleton className="h-20 w-20 rounded-full opacity-30" />
                  <Skeleton className="h-3 w-24 opacity-20" />
                </div>
              </div>
            </div>
          ) : (
            <div className={cn(tw.card, "p-6")}>
              <h2 className="text-sm font-bold text-white mb-6">
                {t("perf_trade_distribution")}
              </h2>
              <div className="flex items-start justify-around gap-6">
                <DonutChart
                  label="Direction"
                  value1={62}
                  label1="Long"
                  color1="#00ff88"
                  value2={38}
                  label2="Short"
                  color2="#ff3366"
                />
                <DonutChart
                  label="Outcome"
                  value1={winPct}
                  label1="Won"
                  color1="#00ff88"
                  value2={lossPct}
                  label2="Lost"
                  color2="#ff3366"
                />
              </div>
            </div>
          )}
        </div>

        {/* ── Bottom: Best & Worst Trades ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Best Trades */}
          {loading ? (
            <TableSkeleton rows={5} />
          ) : (
            <div className={cn(tw.card, "overflow-hidden")}>
              <div className="px-5 py-4 border-b border-white/[0.06] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#00ff88]" />
                <h2 className="text-sm font-bold text-white">{t("perf_best_trades")}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.06]">
                      <th className="text-left px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Date
                      </th>
                      <th className="text-left px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Symbol
                      </th>
                      <th className="text-left px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Side
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Entry
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Exit
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        PnL
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {bestTrades.map((t, i) => (
                      <tr
                        key={i}
                        className="border-b border-white/[0.03] last:border-0 hover:bg-[#00ff88]/[0.03] transition-colors duration-150"
                      >
                        <td className="px-4 py-2.5 text-slate-400 font-mono text-xs">
                          {t.date}
                        </td>
                        <td className="px-4 py-2.5 text-white font-bold text-xs">
                          {t.symbol}
                        </td>
                        <td className="px-4 py-2.5 text-[#00ff88] text-xs font-medium">
                          {t.side}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-400 font-mono text-xs">
                          ${t.entry.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-400 font-mono text-xs">
                          ${t.exit.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[#00ff88] font-bold font-mono text-xs">
                          +${t.pnl.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Worst Trades */}
          {loading ? (
            <TableSkeleton rows={5} />
          ) : (
            <div className={cn(tw.card, "overflow-hidden")}>
              <div className="px-5 py-4 border-b border-white/[0.06] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#ff3366]" />
                <h2 className="text-sm font-bold text-white">{t("perf_worst_trades")}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.06]">
                      <th className="text-left px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Date
                      </th>
                      <th className="text-left px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Symbol
                      </th>
                      <th className="text-left px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Side
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Entry
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        Exit
                      </th>
                      <th className="text-right px-4 py-2.5 text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                        PnL
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {worstTrades.map((t, i) => (
                      <tr
                        key={i}
                        className="border-b border-white/[0.03] last:border-0 hover:bg-[#ff3366]/[0.03] transition-colors duration-150"
                      >
                        <td className="px-4 py-2.5 text-slate-400 font-mono text-xs">
                          {t.date}
                        </td>
                        <td className="px-4 py-2.5 text-white font-bold text-xs">
                          {t.symbol}
                        </td>
                        <td className="px-4 py-2.5 text-[#ff3366] text-xs font-medium">
                          {t.side}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-400 font-mono text-xs">
                          ${t.entry.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-400 font-mono text-xs">
                          ${t.exit.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[#ff3366] font-bold font-mono text-xs">
                          -${Math.abs(t.pnl).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
