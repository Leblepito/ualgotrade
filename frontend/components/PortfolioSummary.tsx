"use client";

import type { PortfolioSnapshot } from "@/types/swarm";

interface PortfolioSummaryProps {
  latest: PortfolioSnapshot | null;
  totalSignalsToday: number;
}

export function PortfolioSummary({ latest, totalSignalsToday }: PortfolioSummaryProps) {
  const pnlColor = (latest?.total_pnl ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <StatCard
        label="Portfolio Value"
        value={latest ? `$${latest.total_value.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "$--"}
      />
      <StatCard
        label="Total PnL"
        value={latest ? `${latest.total_pnl >= 0 ? "+" : ""}${latest.total_pnl_pct.toFixed(2)}%` : "--%"}
        valueClass={pnlColor}
      />
      <StatCard
        label="Win Rate"
        value={latest?.win_rate != null ? `${(latest.win_rate * 100).toFixed(1)}%` : "--"}
      />
      <StatCard
        label="Signals Today"
        value={totalSignalsToday.toLocaleString()}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  valueClass = "text-white",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="bg-[#0d1117] border border-white/[0.06] rounded-lg p-3" aria-label={`${label}: ${value}`}>
      <p className="text-xs text-slate-600 mb-1 font-display">{label}</p>
      <p className={`text-lg font-bold font-mono-nums ${valueClass}`} aria-live="polite">{value}</p>
    </div>
  );
}
