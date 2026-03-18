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
  // Annualize: period return / max drawdown magnitude
  return periodReturn / Math.abs(maxDrawdown * 100);
}

export default function PerformancePage() {
  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState(90);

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
          <div className="flex items-center justify-center h-64">
            <div className="text-[#00f0ff] animate-pulse font-display">Loading...</div>
          </div>
        ) : (
          <>
            {/* Key Metrics — 7 cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 mb-8">
              <MetricCard
                label="Period Return"
                value={`${periodReturn >= 0 ? "+" : ""}${periodReturn.toFixed(2)}%`}
                color={periodReturn >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}
              />
              <MetricCard
                label="Win Rate"
                value={latest?.win_rate != null ? `${(latest.win_rate * 100).toFixed(1)}%` : "--"}
              />
              <MetricCard
                label="Sharpe Ratio"
                value={latest?.sharpe_ratio != null ? latest.sharpe_ratio.toFixed(2) : "--"}
              />
              <MetricCard
                label="Max Drawdown"
                value={latest?.max_drawdown != null ? `${(latest.max_drawdown * 100).toFixed(2)}%` : "--"}
                color="text-[#ff3366]"
              />
              <MetricCard
                label="Profit Factor"
                value={profitFactor != null ? profitFactor.toFixed(2) : "--"}
                color={profitFactor != null ? (profitFactor >= 1.5 ? "text-[#00ff88]" : profitFactor >= 1 ? "text-[#ffaa00]" : "text-[#ff3366]") : undefined}
                tooltip="Gross profit / gross loss. >1.5 is strong, >1.0 is profitable."
              />
              <MetricCard
                label="Calmar Ratio"
                value={calmarRatio != null ? calmarRatio.toFixed(2) : "--"}
                color={calmarRatio != null ? (calmarRatio >= 2 ? "text-[#00ff88]" : calmarRatio >= 1 ? "text-[#ffaa00]" : "text-[#ff3366]") : undefined}
                tooltip="Period return / max drawdown. Higher = better risk-adjusted return."
              />
              <MetricCard label="Data Points" value={data.length.toString()} />
            </div>

            {/* Equity Curve */}
            <EquityCurveLarge data={data} />

            {/* Daily breakdown table */}
            {data.length > 0 && (
              <div className="mt-8">
                <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display mb-3">
                  Daily Snapshots (Last 10)
                </h2>
                <div className="bg-[var(--u2-surface-raised)] border border-[var(--u2-border-subtle)] rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--u2-border-subtle)]">
                        <th className="text-left px-4 py-2 text-xs text-[var(--u2-text-muted)] font-medium font-display">Date</th>
                        <th className="text-right px-4 py-2 text-xs text-[var(--u2-text-muted)] font-medium font-display">Value</th>
                        <th className="text-right px-4 py-2 text-xs text-[var(--u2-text-muted)] font-medium font-display">PnL %</th>
                        <th className="text-right px-4 py-2 text-xs text-[var(--u2-text-muted)] font-medium font-display">Win Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.slice(-10).reverse().map((d, i) => (
                        <tr key={i} className="border-b border-[var(--u2-border-subtle)] last:border-0 hover:bg-[#00f0ff]/[0.02] transition-colors">
                          <td className="px-4 py-2 text-[var(--u2-text-secondary)] font-mono-nums">{d.date}</td>
                          <td className="px-4 py-2 text-right text-[var(--u2-text-primary)] font-bold font-mono-nums">
                            ${d.total_value.toLocaleString()}
                          </td>
                          <td className={`px-4 py-2 text-right font-bold font-mono-nums ${d.total_pnl_pct >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                            {d.total_pnl_pct >= 0 ? "+" : ""}{d.total_pnl_pct.toFixed(2)}%
                          </td>
                          <td className="px-4 py-2 text-right text-[var(--u2-text-secondary)] font-mono-nums">
                            {d.win_rate != null ? `${(d.win_rate * 100).toFixed(1)}%` : "--"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
      className="bg-[var(--u2-surface-raised)] border border-[var(--u2-border-subtle)] rounded-lg p-3"
      title={tooltip}
    >
      <p className="text-xs text-[var(--u2-text-muted)] mb-1 font-display leading-tight">{label}</p>
      <p className={`text-lg font-bold font-mono-nums ${color}`}>{value}</p>
    </div>
  );
}
