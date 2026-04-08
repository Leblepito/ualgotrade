"use client";

import { useEffect, useState } from "react";
import { EquityCurveLarge } from "@/components/EquityCurveLarge";
import { getPerformance } from "@/lib/swarm";
import type { PerformanceData } from "@/types/swarm";
import { useI18n } from "@/lib/i18n/context";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";

export default function PortfolioPage() {
  const { t } = useI18n();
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
      <div className="min-h-screen trading-grid-bg flex items-center justify-center" style={{ background: "var(--u2-trade-surface, #0a0a0f)" }}>
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 border-2 border-[#00f0ff]/40 border-t-[#00f0ff] rounded-full animate-spin" />
          <span className="text-[10px] text-slate-500 uppercase tracking-widest">{t("portfolio_loading")}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen trading-grid-bg text-white" style={{ background: "var(--u2-trade-surface, #0a0a0f)" }}>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              {t("portfolio_overview").split(" ").length > 1 ? (
                <>{t("portfolio_overview").split(" ")[0]} <span className="text-[#00f0ff]">{t("portfolio_overview").split(" ").slice(1).join(" ")}</span></>
              ) : (
                <span className="text-[#00f0ff]">{t("portfolio_overview")}</span>
              )}
            </h1>
            <p className="text-[10px] text-slate-500 mt-0.5 uppercase tracking-wider">
              Performance tracking and equity curve
            </p>
          </div>
          <div className="flex gap-1.5">
            {[7, 30, 90, 365].map((d) => (
              <button
                key={d}
                onClick={() => { setDays(d); setLoading(true); }}
                className={`px-3 py-1.5 text-[10px] font-bold font-mono-nums rounded-lg border transition-all duration-150 ${
                  days === d
                    ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                    : "border-white/[0.06] bg-white/[0.03] text-slate-500 hover:text-slate-300 hover:border-white/[0.12]"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6" aria-live="polite">
          <StatBox label={t("portfolio_total_value")} value={latest ? `$${latest.total_value.toLocaleString()}` : "--"} />
          <StatBox
            label={t("portfolio_pnl")}
            value={latest ? `${(latest.total_pnl ?? 0) >= 0 ? "+" : ""}${(latest.total_pnl_pct ?? 0).toFixed(2)}%` : "--"}
            color={latest && (latest.total_pnl ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}
          />
          <StatBox label={t("portfolio_win_rate")} value={latest?.win_rate != null ? `${(latest.win_rate * 100).toFixed(1)}%` : "--"} />
          <StatBox label={t("portfolio_sharpe_ratio")} value={latest?.sharpe_ratio != null ? latest.sharpe_ratio.toFixed(2) : "--"} />
        </div>

        {/* Equity Curve */}
        <div className={cn(tw.card, "p-4 mb-4")}>
          <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">{t("portfolio_equity_curve")}</h2>
          <EquityCurveLarge data={performance?.data || []} />
        </div>

        {/* Allocation + Exposure Section */}
        {latest && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            {/* Portfolio Allocation */}
            <div className={cn(tw.card, "p-4")}>
              <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">{t("portfolio_allocation")}</h2>
              <div className="space-y-2">
                <AllocationBar label="USDT" percentage={75} color="bg-[#00f0ff]" />
                <AllocationBar label="BTC" percentage={15} color="bg-[#ffaa00]" />
                <AllocationBar label="ETH" percentage={7} color="bg-[#00ff88]" />
                <AllocationBar label="Other" percentage={3} color="bg-slate-600" />
              </div>
            </div>

            {/* Exposure vs Max */}
            <div className={cn(tw.card, "p-4")}>
              <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">{t("portfolio_exposure")}</h2>
              <div className="space-y-2">
                <ExposureBar label="BTC" current={18} max={25} />
                <ExposureBar label="ETH" current={12} max={25} />
                <ExposureBar label="SOL" current={5} max={25} />
              </div>
              <p className="text-[9px] text-slate-400 mt-3 font-mono-nums">Max per asset: 25%</p>
            </div>
          </div>
        )}

        {/* Max Drawdown */}
        {latest?.max_drawdown != null && (
          <div className={cn(tw.card, "p-4")}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{t("portfolio_max_drawdown")}</span>
              <span className="text-sm font-bold text-[#ff3366] font-mono-nums">
                {(latest.max_drawdown * 100).toFixed(2)}%
              </span>
            </div>
            {/* Drawdown bar */}
            <div className="mt-2 w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#ff3366] transition-all duration-300"
                style={{ width: `${Math.min(latest.max_drawdown * 100 / 20 * 100, 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatBox({ label, value, color = "text-white" }: { label: string; value: string; color?: string }) {
  return (
    <div className={cn(tw.card, "p-3 hover:border-white/[0.12] transition-colors duration-150")}>
      <p className="text-[10px] text-slate-500 mb-1 uppercase tracking-wider font-medium">{label}</p>
      <p className={`text-lg font-bold font-mono-nums ${color}`}>{value}</p>
    </div>
  );
}

function AllocationBar({ label, percentage, color }: { label: string; percentage: number; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] text-slate-400 font-mono-nums w-12">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className={`h-full rounded-full ${color} transition-all duration-300`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="text-[10px] text-slate-400 font-mono-nums w-10 text-right">{percentage}%</span>
    </div>
  );
}

function ExposureBar({ label, current, max }: { label: string; current: number; max: number }) {
  const pct = (current / max) * 100;
  const isOverExposed = current > max * 0.8;
  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] text-slate-400 font-mono-nums w-12">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden relative">
        <div
          className={`h-full rounded-full transition-all duration-300 ${isOverExposed ? "bg-[#ffaa00]" : "bg-[#00f0ff]"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`text-[10px] font-mono-nums w-14 text-right ${isOverExposed ? "text-[#ffaa00]" : "text-slate-400"}`}>
        {current}%/{max}%
      </span>
    </div>
  );
}
