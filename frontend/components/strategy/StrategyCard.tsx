"use client";

import Link from "next/link";
import StrategyStatus from "./StrategyStatus";

export interface StrategyMeta {
  id: string;
  name: string;
  status: string;
  prompt: string;
  created_at: string;
  strategy_type?: string;
  backtest_metrics?: {
    total_return?: number;
    sharpe_ratio?: number;
    win_rate?: number;
    max_drawdown?: number;
  } | null;
}

interface StrategyCardProps {
  strategy: StrategyMeta;
}

const TYPE_BADGES: Record<string, { label: string; color: string; bg: string; border: string }> = {
  "trend-following": { label: "Trend Following", color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  "mean-reversion": { label: "Mean Reversion", color: "text-violet-400", bg: "bg-violet-500/10", border: "border-violet-500/20" },
  scalping: { label: "Scalping", color: "text-[#00f0ff]", bg: "bg-[#00f0ff]/10", border: "border-[#00f0ff]/20" },
  smc: { label: "SMC", color: "text-[#ff3366]", bg: "bg-[#ff3366]/10", border: "border-[#ff3366]/20" },
  elliott: { label: "Elliott Wave", color: "text-[#ffaa00]", bg: "bg-[#ffaa00]/10", border: "border-[#ffaa00]/20" },
};

function MiniSparkline({ value }: { value: number }) {
  // Simple visual bar representing return direction and magnitude
  const maxBar = 100;
  const barWidth = Math.min(Math.abs(value) * 2, maxBar);
  const isPositive = value >= 0;
  return (
    <div className="flex items-center gap-2 mt-2">
      <div className="flex-1 h-1.5 rounded-full bg-white/[0.04] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${isPositive ? "bg-[#00ff88]" : "bg-[#ff3366]"}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
      <span className={`text-[10px] font-mono font-bold ${isPositive ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
        {isPositive ? "+" : ""}{value.toFixed(1)}%
      </span>
    </div>
  );
}

export default function StrategyCard({ strategy }: StrategyCardProps) {
  const promptPreview =
    strategy.prompt.length > 100
      ? strategy.prompt.slice(0, 100) + "..."
      : strategy.prompt;

  const metrics = strategy.backtest_metrics;
  const strategyType = strategy.strategy_type || detectType(strategy.prompt);
  const typeBadge = TYPE_BADGES[strategyType] || TYPE_BADGES["trend-following"];

  return (
    <Link
      href={`/strategies/${strategy.id}`}
      className="group relative block bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden hover:border-[#00f0ff]/20 hover:bg-white/[0.05] transition-all duration-300"
    >
      {/* Top accent line */}
      <div className={`h-0.5 w-full ${
        strategyType === "smc" ? "bg-gradient-to-r from-[#ff3366] to-[#ff3366]/40"
        : strategyType === "elliott" ? "bg-gradient-to-r from-[#ffaa00] to-[#ffaa00]/40"
        : strategyType === "scalping" ? "bg-gradient-to-r from-[#00f0ff] to-[#00f0ff]/40"
        : strategyType === "mean-reversion" ? "bg-gradient-to-r from-violet-500 to-violet-500/40"
        : "bg-gradient-to-r from-blue-500 to-blue-500/40"
      }`} />

      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-2">
          <h3 className="text-white font-display font-bold text-base group-hover:text-[#00f0ff] transition-colors truncate">
            {strategy.name}
          </h3>
          <StrategyStatus status={strategy.status} />
        </div>

        {/* Type badge */}
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${typeBadge.bg} ${typeBadge.color} ${typeBadge.border}`}>
          {typeBadge.label}
        </span>

        {/* Prompt preview */}
        <p className="text-slate-500 text-xs leading-relaxed mt-3 line-clamp-2">{promptPreview}</p>

        {/* Metrics */}
        {metrics && (
          <div className="mt-4 pt-3 border-t border-white/[0.06]">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {metrics.win_rate != null && (
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">Win Rate</span>
                  <span className="text-[11px] font-bold font-mono text-white">{(metrics.win_rate * 100).toFixed(0)}%</span>
                </div>
              )}
              {metrics.sharpe_ratio != null && (
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">Sharpe</span>
                  <span className="text-[11px] font-bold font-mono text-white">{metrics.sharpe_ratio.toFixed(2)}</span>
                </div>
              )}
              {metrics.max_drawdown != null && (
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">Max DD</span>
                  <span className="text-[11px] font-bold font-mono text-[#ff3366]">{metrics.max_drawdown.toFixed(1)}%</span>
                </div>
              )}
            </div>
            {metrics.total_return != null && (
              <MiniSparkline value={metrics.total_return} />
            )}
          </div>
        )}

        {/* Date */}
        <p className="text-[10px] text-slate-400 mt-3 font-mono">
          {new Date(strategy.created_at).toLocaleDateString()}
        </p>
      </div>
    </Link>
  );
}

/** Heuristic type detection from prompt text */
function detectType(prompt: string): string {
  const p = prompt.toLowerCase();
  if (p.includes("smc") || p.includes("smart money") || p.includes("order block") || p.includes("fvg") || p.includes("efloud")) return "smc";
  if (p.includes("elliott") || p.includes("wave")) return "elliott";
  if (p.includes("scalp")) return "scalping";
  if (p.includes("mean") || p.includes("rsi") || p.includes("bollinger") || p.includes("reversion")) return "mean-reversion";
  return "trend-following";
}
