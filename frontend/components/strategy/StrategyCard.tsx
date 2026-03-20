"use client";

import Link from "next/link";
import StrategyStatus from "./StrategyStatus";

export interface StrategyMeta {
  id: string;
  name: string;
  status: string;
  prompt: string;
  created_at: string;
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

export default function StrategyCard({ strategy }: StrategyCardProps) {
  const promptPreview =
    strategy.prompt.length > 120
      ? strategy.prompt.slice(0, 120) + "..."
      : strategy.prompt;

  const metrics = strategy.backtest_metrics;

  return (
    <Link
      href={`/strategies/${strategy.id}`}
      className="block bg-white/[0.03] border border-white/[0.06] rounded-xl p-5 hover:border-[#00f0ff]/20 hover:bg-white/[0.05] transition-all group"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <h3 className="text-white font-display font-bold text-base group-hover:text-[#00f0ff] transition-colors truncate">
          {strategy.name}
        </h3>
        <StrategyStatus status={strategy.status} />
      </div>

      <p className="text-slate-400 text-sm leading-relaxed mb-4">{promptPreview}</p>

      {metrics && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3 border-t border-white/[0.06]">
          {metrics.total_return != null && (
            <div>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider">Return</p>
              <p className={`text-sm font-bold font-mono ${metrics.total_return >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                {metrics.total_return >= 0 ? "+" : ""}{metrics.total_return.toFixed(2)}%
              </p>
            </div>
          )}
          {metrics.sharpe_ratio != null && (
            <div>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider">Sharpe</p>
              <p className="text-sm font-bold font-mono text-white">{metrics.sharpe_ratio.toFixed(2)}</p>
            </div>
          )}
          {metrics.win_rate != null && (
            <div>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider">Win Rate</p>
              <p className="text-sm font-bold font-mono text-white">{(metrics.win_rate * 100).toFixed(1)}%</p>
            </div>
          )}
          {metrics.max_drawdown != null && (
            <div>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider">Max DD</p>
              <p className="text-sm font-bold font-mono text-[#ff3366]">{metrics.max_drawdown.toFixed(2)}%</p>
            </div>
          )}
        </div>
      )}

      <p className="text-[10px] text-slate-600 mt-3">
        {new Date(strategy.created_at).toLocaleDateString()}
      </p>
    </Link>
  );
}
