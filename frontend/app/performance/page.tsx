"use client";

import { useEffect, useState } from "react";
import { EquityCurveLarge } from "@/components/EquityCurveLarge";
import { getPerformance } from "@/lib/swarm";
import type { PerformanceData } from "@/types/swarm";

export default function PerformancePage() {
  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const data = await getPerformance(90);
        setPerformance(data);
      } catch (err) {
        console.error("Failed to fetch performance:", err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--u2-surface-base)] bot-grid-bg flex items-center justify-center">
        <div className="text-[#00f0ff] animate-pulse text-lg font-display">Loading Performance...</div>
      </div>
    );
  }

  const data = performance?.data || [];
  const latest = data.length ? data[data.length - 1] : null;
  const first = data.length ? data[0] : null;

  const periodReturn = first && latest && first.total_value > 0
    ? ((latest.total_value - first.total_value) / first.total_value * 100)
    : 0;

  return (
    <div className="min-h-screen bg-[var(--u2-surface-base)] bot-grid-bg text-[var(--u2-text-primary)]">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-2 font-display">Performance Analysis</h1>
        <p className="text-sm text-[var(--u2-text-secondary)] mb-8">90-day performance overview</p>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
          <MetricCard label="Period Return" value={`${periodReturn >= 0 ? "+" : ""}${periodReturn.toFixed(2)}%`} color={periodReturn >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"} />
          <MetricCard label="Win Rate" value={latest?.win_rate != null ? `${(latest.win_rate * 100).toFixed(1)}%` : "--"} />
          <MetricCard label="Sharpe Ratio" value={latest?.sharpe_ratio != null ? latest.sharpe_ratio.toFixed(2) : "--"} />
          <MetricCard label="Max Drawdown" value={latest?.max_drawdown != null ? `${(latest.max_drawdown * 100).toFixed(2)}%` : "--"} color="text-[#ff3366]" />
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
      </div>
    </div>
  );
}

function MetricCard({ label, value, color = "text-[var(--u2-text-primary)]" }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-[var(--u2-surface-raised)] border border-[var(--u2-border-subtle)] rounded-lg p-3">
      <p className="text-xs text-[var(--u2-text-muted)] mb-1 font-display">{label}</p>
      <p className={`text-lg font-bold font-mono-nums ${color}`}>{value}</p>
    </div>
  );
}
