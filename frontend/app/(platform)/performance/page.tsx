"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EquityCurveLarge } from "@/components/EquityCurveLarge";
import { getPerformance } from "@/lib/swarm";
import type { PerformanceData, PortfolioSnapshot } from "@/types/swarm";

const PERIODS = [
  { label: "30D", days: 30 },
  { label: "60D", days: 60 },
  { label: "90D", days: 90 },
  { label: "180D", days: 180 },
];

function computeProfitFactor(data: PortfolioSnapshot[]): number | null {
  if (data.length < 2) return null;
  let grossProfit = 0;
  let grossLoss = 0;
  for (let i = 1; i < data.length; i++) {
    const daily = data[i].total_pnl_pct - data[i - 1].total_pnl_pct;
    if (daily > 0) grossProfit += daily;
    else if (daily < 0) grossLoss += Math.abs(daily);
  }
  if (grossLoss === 0) return null;
  return grossProfit / grossLoss;
}

function computeCalmarRatio(periodReturn: number, maxDrawdown: number | null): number | null {
  if (!maxDrawdown || maxDrawdown === 0) return null;
  return periodReturn / Math.abs(maxDrawdown * 100);
}

interface DailyStats {
  bestDay: PortfolioSnapshot | null;
  worstDay: PortfolioSnapshot | null;
  totalPnlUsd: number;
  winDays: number;
  lossDays: number;
  longestWinStreak: number;
  longestLossStreak: number;
  avgDailyReturn: number;
}

function computeDailyStats(data: PortfolioSnapshot[]): DailyStats {
  if (data.length < 2) {
    return { bestDay: null, worstDay: null, totalPnlUsd: 0, winDays: 0, lossDays: 0, longestWinStreak: 0, longestLossStreak: 0, avgDailyReturn: 0 };
  }

  let bestDay: PortfolioSnapshot | null = null;
  let worstDay: PortfolioSnapshot | null = null;
  let winDays = 0;
  let lossDays = 0;
  let currentStreak = 0;
  let longestWinStreak = 0;
  let currentLossStreak = 0;
  let longestLossStreak = 0;
  let totalReturn = 0;

  for (let i = 1; i < data.length; i++) {
    const daily = data[i].total_pnl_pct - data[i - 1].total_pnl_pct;
    totalReturn += daily;

    if (!bestDay || daily > (data[bestDay ? data.indexOf(bestDay) : 0]?.total_pnl_pct ?? 0)) {
      bestDay = data[i];
    }
    if (!worstDay || daily < (data[worstDay ? data.indexOf(worstDay) : 0]?.total_pnl_pct ?? 0)) {
      worstDay = data[i];
    }

    if (daily > 0) {
      winDays++;
      currentStreak++;
      currentLossStreak = 0;
      longestWinStreak = Math.max(longestWinStreak, currentStreak);
    } else if (daily < 0) {
      lossDays++;
      currentLossStreak++;
      currentStreak = 0;
      longestLossStreak = Math.max(longestLossStreak, currentLossStreak);
    }
  }

  const totalPnlUsd = data.length > 0
    ? (data[data.length - 1].total_value - data[0].total_value)
    : 0;

  return {
    bestDay,
    worstDay,
    totalPnlUsd,
    winDays,
    lossDays,
    longestWinStreak,
    longestLossStreak,
    avgDailyReturn: (data.length - 1) > 0 ? totalReturn / (data.length - 1) : 0,
  };
}

function PerformanceSkeleton() {
  return (
    <div className="space-y-4 mt-4 animate-pulse">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-16 rounded-lg bg-white/[0.04]" />
        ))}
      </div>
      <div className="h-64 rounded-xl bg-white/[0.04]" />
      <div className="h-40 rounded-lg bg-white/[0.04]" />
    </div>
  );
}

export default function PerformancePage() {
  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState(90);
  const [tableRows, setTableRows] = useState(10);

  const fetchData = useCallback(async (days: number) => {
    setLoading(true);
    try {
      const data = await getPerformance(days);
      setPerformance(data);
    } catch (err) {
      console.error("Failed to fetch performance:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(period);
  }, [fetchData, period]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = performance?.data || [];
  const latest = data.length ? data[data.length - 1] : null;
  const first = data.length ? data[0] : null;

  const periodReturn = first && latest && first.total_value > 0
    ? ((latest.total_value - first.total_value) / first.total_value * 100)
    : 0;

  const profitFactor = useMemo(() => computeProfitFactor(data), [data]);
  const calmarRatio = useMemo(
    () => computeCalmarRatio(periodReturn, latest?.max_drawdown ?? null),
    [periodReturn, latest]
  );
  const dailyStats = useMemo(() => computeDailyStats(data), [data]);

  const bestDayReturn = useMemo(() => {
    if (data.length < 2) return null;
    let best = -Infinity;
    for (let i = 1; i < data.length; i++) {
      const d = data[i].total_pnl_pct - data[i - 1].total_pnl_pct;
      if (d > best) best = d;
    }
    return best === -Infinity ? null : best;
  }, [data]);

  const worstDayReturn = useMemo(() => {
    if (data.length < 2) return null;
    let worst = Infinity;
    for (let i = 1; i < data.length; i++) {
      const d = data[i].total_pnl_pct - data[i - 1].total_pnl_pct;
      if (d < worst) worst = d;
    }
    return worst === Infinity ? null : worst;
  }, [data]);

  return (
    <div className="min-h-screen bg-[var(--u2-surface-base)] bot-grid-bg text-[var(--u2-text-primary)]">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header + Period Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold font-display">Performance Analysis</h1>
            <p className="text-sm text-[var(--u2-text-secondary)] mt-1">
              {period}-day portfolio performance overview
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                onClick={() => setPeriod(p.days)}
                className={`px-3 py-1.5 rounded text-xs font-bold font-display border transition-all ${
                  period === p.days
                    ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                    : "hover:opacity-80"
                }`}
                style={period !== p.days ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" } : undefined}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <PerformanceSkeleton />
        ) : data.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-xl border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] flex items-center justify-center text-3xl mb-4">
              📊
            </div>
            <h3 className="text-lg font-bold font-display mb-2">No performance data yet</h3>
            <p className="text-sm text-[var(--u2-text-muted)] max-w-sm">
              Start the bot and run some trades to see your portfolio performance here.
            </p>
          </div>
        ) : (
          <>
            {/* ── Hero Summary Cards ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {/* Total PnL */}
              <div className={`rounded-xl border p-4 ${dailyStats.totalPnlUsd >= 0 ? "border-[#00ff88]/20 bg-[#00ff88]/[0.03]" : "border-[#ff3366]/20 bg-[#ff3366]/[0.03]"}`}>
                <p className="text-[9px] uppercase tracking-widest font-display mb-1" style={{ color: "var(--u2-text-muted)" }}>
                  Total P&L ({period}D)
                </p>
                <p className={`text-2xl font-bold font-mono-nums ${dailyStats.totalPnlUsd >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                  {dailyStats.totalPnlUsd >= 0 ? "+" : ""}${Math.abs(dailyStats.totalPnlUsd).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className={`text-[11px] font-mono-nums mt-0.5 ${periodReturn >= 0 ? "text-[#00ff88]/70" : "text-[#ff3366]/70"}`}>
                  {periodReturn >= 0 ? "+" : ""}{periodReturn.toFixed(2)}% return
                </p>
              </div>

              {/* Win Rate */}
              <div className="rounded-xl border p-4" style={{ borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
                <p className="text-[9px] uppercase tracking-widest font-display mb-1" style={{ color: "var(--u2-text-muted)" }}>Win Rate</p>
                <p className={`text-2xl font-bold font-mono-nums ${(latest?.win_rate ?? 0) >= 0.5 ? "text-[#00ff88]" : "text-[#ffaa00]"}`}>
                  {latest?.win_rate != null ? `${(latest.win_rate * 100).toFixed(1)}%` : "--"}
                </p>
                <p className="text-[11px] font-mono-nums mt-0.5" style={{ color: "var(--u2-text-muted)" }}>
                  {dailyStats.winDays}W / {dailyStats.lossDays}L days
                </p>
              </div>

              {/* Best Day */}
              <div className="rounded-xl border border-[#00ff88]/15 bg-[#00ff88]/[0.02] p-4">
                <p className="text-[9px] uppercase tracking-widest font-display mb-1 text-[#00ff88]/60">Best Day</p>
                <p className="text-2xl font-bold font-mono-nums text-[#00ff88]">
                  {bestDayReturn != null ? `+${bestDayReturn.toFixed(2)}%` : "--"}
                </p>
                <p className="text-[11px] font-mono-nums mt-0.5 text-[#00ff88]/50">
                  Streak: {dailyStats.longestWinStreak}d
                </p>
              </div>

              {/* Worst Day */}
              <div className="rounded-xl border border-[#ff3366]/15 bg-[#ff3366]/[0.02] p-4">
                <p className="text-[9px] uppercase tracking-widest font-display mb-1 text-[#ff3366]/60">Worst Day</p>
                <p className="text-2xl font-bold font-mono-nums text-[#ff3366]">
                  {worstDayReturn != null ? `${worstDayReturn.toFixed(2)}%` : "--"}
                </p>
                <p className="text-[11px] font-mono-nums mt-0.5 text-[#ff3366]/50">
                  Max DD: {latest?.max_drawdown != null ? `${(latest.max_drawdown * 100).toFixed(2)}%` : "--"}
                </p>
              </div>
            </div>

            {/* ── Risk Metrics Row ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 mb-8">
              <MetricCard
                label="Sharpe Ratio"
                value={latest?.sharpe_ratio != null ? latest.sharpe_ratio.toFixed(2) : "--"}
                color={latest?.sharpe_ratio != null ? (latest.sharpe_ratio >= 2 ? "text-[#00ff88]" : latest.sharpe_ratio >= 1 ? "text-[#ffaa00]" : "text-[#ff3366]") : undefined}
                tooltip="Risk-adjusted return. >2 is excellent, >1 is good."
              />
              <MetricCard
                label="Profit Factor"
                value={profitFactor != null ? profitFactor.toFixed(2) : "--"}
                color={profitFactor != null ? (profitFactor >= 1.5 ? "text-[#00ff88]" : profitFactor >= 1 ? "text-[#ffaa00]" : "text-[#ff3366]") : undefined}
                tooltip="Gross profit / gross loss. >1.5 is strong."
              />
              <MetricCard
                label="Calmar Ratio"
                value={calmarRatio != null ? calmarRatio.toFixed(2) : "--"}
                color={calmarRatio != null ? (calmarRatio >= 2 ? "text-[#00ff88]" : calmarRatio >= 1 ? "text-[#ffaa00]" : "text-[#ff3366]") : undefined}
                tooltip="Period return / max drawdown."
              />
              <MetricCard
                label="Avg Daily"
                value={dailyStats.avgDailyReturn !== 0 ? `${dailyStats.avgDailyReturn >= 0 ? "+" : ""}${dailyStats.avgDailyReturn.toFixed(3)}%` : "--"}
                color={dailyStats.avgDailyReturn >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}
              />
              <MetricCard
                label="Portfolio Now"
                value={latest?.total_value != null ? `$${latest.total_value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : "--"}
                color="text-[#00f0ff]"
              />
            </div>

            {/* Equity Curve */}
            <EquityCurveLarge data={data} />

            {/* Daily breakdown table */}
            {data.length > 0 && (
              <div className="mt-8">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display">
                    Daily Snapshots
                  </h2>
                  <span className="text-[10px] font-mono-nums" style={{ color: "var(--u2-text-muted)" }}>
                    {Math.min(tableRows, data.length)} of {data.length} shown
                  </span>
                </div>
                <div className="bg-[var(--u2-surface-raised)] border border-[var(--u2-border-subtle)] rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--u2-border-subtle)]">
                        <th className="text-left px-4 py-2.5 text-xs text-[var(--u2-text-muted)] font-medium font-display">Date</th>
                        <th className="text-right px-4 py-2.5 text-xs text-[var(--u2-text-muted)] font-medium font-display">Value</th>
                        <th className="text-right px-4 py-2.5 text-xs text-[var(--u2-text-muted)] font-medium font-display">Daily Chg</th>
                        <th className="text-right px-4 py-2.5 text-xs text-[var(--u2-text-muted)] font-medium font-display">Cumul PnL %</th>
                        <th className="text-right px-4 py-2.5 text-xs text-[var(--u2-text-muted)] font-medium font-display hidden sm:table-cell">Win Rate</th>
                        <th className="text-right px-4 py-2.5 text-xs text-[var(--u2-text-muted)] font-medium font-display hidden md:table-cell">Drawdown</th>
                        <th className="text-right px-4 py-2.5 text-xs text-[var(--u2-text-muted)] font-medium font-display hidden lg:table-cell">Sharpe</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.slice(-tableRows).reverse().map((d, i, arr) => {
                        const prevValue = arr[i + 1]?.total_value ?? d.total_value;
                        const dailyChg = prevValue > 0 ? ((d.total_value - prevValue) / prevValue * 100) : 0;
                        const isFirst = i === arr.length - 1;
                        return (
                          <tr key={i} className="border-b border-[var(--u2-border-subtle)] last:border-0 hover:bg-[#00f0ff]/[0.02] transition-colors group">
                            <td className="px-4 py-2.5 text-[var(--u2-text-secondary)] font-mono-nums text-xs">{d.date}</td>
                            <td className="px-4 py-2.5 text-right text-[var(--u2-text-primary)] font-bold font-mono-nums text-xs">
                              ${d.total_value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                            </td>
                            <td className={`px-4 py-2.5 text-right font-bold font-mono-nums text-xs ${isFirst ? "text-[var(--u2-text-muted)]" : dailyChg >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                              {isFirst ? "--" : `${dailyChg >= 0 ? "+" : ""}${dailyChg.toFixed(2)}%`}
                            </td>
                            <td className={`px-4 py-2.5 text-right font-bold font-mono-nums text-xs ${d.total_pnl_pct >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                              {d.total_pnl_pct >= 0 ? "+" : ""}{d.total_pnl_pct.toFixed(2)}%
                            </td>
                            <td className="px-4 py-2.5 text-right text-[var(--u2-text-secondary)] font-mono-nums text-xs hidden sm:table-cell">
                              {d.win_rate != null ? `${(d.win_rate * 100).toFixed(1)}%` : "--"}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono-nums text-xs text-[#ff3366]/70 hidden md:table-cell">
                              {d.max_drawdown != null ? `${(d.max_drawdown * 100).toFixed(2)}%` : "--"}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono-nums text-xs hidden lg:table-cell" style={{ color: "var(--u2-text-muted)" }}>
                              {d.sharpe_ratio != null ? d.sharpe_ratio.toFixed(2) : "--"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {data.length > tableRows && (
                  <button
                    type="button"
                    onClick={() => setTableRows((n) => n + 20)}
                    className="mt-3 w-full py-2 text-[10px] font-bold font-display border border-[var(--u2-border-subtle)] rounded-lg hover:border-[#00f0ff]/20 hover:text-[#00f0ff] transition-all"
                    style={{ color: "var(--u2-text-muted)", background: "var(--u2-surface-raised)" }}
                  >
                    Load more ({data.length - tableRows} remaining)
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  color = "text-[var(--u2-text-primary)]",
  tooltip,
}: {
  label: string;
  value: string;
  color?: string;
  tooltip?: string;
}) {
  return (
    <div
      className="bg-[var(--u2-surface-raised)] border border-[var(--u2-border-subtle)] rounded-lg p-3 transition-colors hover:border-[#00f0ff]/10"
      title={tooltip}
    >
      <p className="text-xs text-[var(--u2-text-muted)] mb-1 font-display leading-tight">{label}</p>
      <p className={`text-lg font-bold font-mono-nums ${color}`}>{value}</p>
      {tooltip && (
        <p className="text-[9px] mt-1 leading-relaxed" style={{ color: "var(--u2-text-muted)" }}>{tooltip}</p>
      )}
    </div>
  );
}
