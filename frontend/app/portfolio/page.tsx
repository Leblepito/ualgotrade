"use client";

import { useEffect, useState } from "react";
import { EquityCurveLarge } from "@/components/EquityCurveLarge";
import { getPerformance } from "@/lib/swarm";
import type { PerformanceData } from "@/types/swarm";

export default function PortfolioPage() {
  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPerformance = async () => {
      try {
        const data = await getPerformance(days);
        setPerformance(data);
      } catch (err) {
        console.error("Failed to fetch performance:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchPerformance();
  }, [days]);

  const latest = performance?.data?.length
    ? performance.data[performance.data.length - 1]
    : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--u2-surface-base)] bot-grid-bg flex items-center justify-center">
        <div className="text-[#00f0ff] animate-pulse text-lg font-display">Loading Portfolio...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--u2-surface-base)] bot-grid-bg text-[var(--u2-text-primary)]">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold font-display">Portfolio</h1>
            <p className="text-sm text-[var(--u2-text-secondary)] mt-1">Performance tracking and equity curve</p>
          </div>
          <div className="flex gap-2">
            {[7, 30, 90, 365].map((d) => (
              <button
                key={d}
                onClick={() => { setDays(d); setLoading(true); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors font-mono-nums ${
                  days === d
                    ? "bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff]"
                    : "bg-[var(--u2-surface-raised)] border border-[var(--u2-border-subtle)] text-[var(--u2-text-secondary)] hover:border-[#00f0ff]/20"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <StatBox label="Total Value" value={latest ? `$${latest.total_value.toLocaleString()}` : "--"} />
          <StatBox
            label="PnL"
            value={latest ? `${latest.total_pnl >= 0 ? "+" : ""}${latest.total_pnl_pct.toFixed(2)}%` : "--"}
            color={latest && latest.total_pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}
          />
          <StatBox label="Win Rate" value={latest?.win_rate != null ? `${(latest.win_rate * 100).toFixed(1)}%` : "--"} />
          <StatBox label="Sharpe Ratio" value={latest?.sharpe_ratio != null ? latest.sharpe_ratio.toFixed(2) : "--"} />
        </div>

        {/* Equity Curve */}
        <EquityCurveLarge data={performance?.data || []} />

        {/* Max Drawdown */}
        {latest?.max_drawdown != null && (
          <div className="mt-4 bg-[var(--u2-surface-raised)] border border-[var(--u2-border-subtle)] rounded-lg p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--u2-text-secondary)] font-display">Max Drawdown</span>
              <span className="text-sm font-bold text-[#ff3366] font-mono-nums">
                {(latest.max_drawdown * 100).toFixed(2)}%
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatBox({ label, value, color = "text-[var(--u2-text-primary)]" }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-[var(--u2-surface-raised)] border border-[var(--u2-border-subtle)] rounded-lg p-3">
      <p className="text-xs text-[var(--u2-text-muted)] mb-1 font-display">{label}</p>
      <p className={`text-lg font-bold font-mono-nums ${color}`}>{value}</p>
    </div>
  );
}
