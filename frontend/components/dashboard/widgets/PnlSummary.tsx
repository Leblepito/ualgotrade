"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";

interface PortfolioSummary {
  totalPnl: number;
  winRate: number;
  balance: number;
  dailyPnl: number;
}

function fmt(n: number, decimals = 2): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export default function PnlSummary() {
  const { data, isLoading } = useSWR<PortfolioSummary>(
    "/api/portfolio/summary",
    getJson,
    { refreshInterval: 30000 }
  );

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-2 gap-3 p-1">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <div className="h-2.5 w-16 rounded bg-white/[0.04] animate-pulse" />
            <div className="h-6 w-24 rounded bg-white/[0.04] animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  const pnlPositive = data.totalPnl >= 0;
  const dailyPositive = data.dailyPnl >= 0;

  return (
    <div className="grid grid-cols-2 gap-3 p-0.5" aria-live="polite">
      {/* Total PnL */}
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Total PnL</span>
        <span
          className={`text-xl font-mono-nums font-bold leading-tight ${
            pnlPositive ? "text-[#00ff88]" : "text-[#ff3366]"
          }`}
        >
          {pnlPositive ? "+" : ""}
          {fmt(data.totalPnl)}
          <span className="text-xs ml-1 opacity-60">USDT</span>
        </span>
      </div>

      {/* Win Rate */}
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Win Rate</span>
        <span className="text-xl font-mono-nums font-bold text-white leading-tight">
          {fmt(data.winRate, 1)}%
        </span>
      </div>

      {/* Balance */}
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Balance</span>
        <span className="text-lg font-mono-nums font-semibold text-white leading-tight">
          {fmt(data.balance)}
          <span className="text-xs ml-1 opacity-40">USDT</span>
        </span>
      </div>

      {/* Daily PnL */}
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Daily PnL</span>
        <span
          className={`text-sm font-mono-nums font-bold px-2 py-0.5 rounded-md w-fit ${
            dailyPositive
              ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20"
              : "bg-[#ff3366]/10 text-[#ff3366] border border-[#ff3366]/20"
          }`}
        >
          {dailyPositive ? "+" : ""}
          {fmt(data.dailyPnl)}
        </span>
      </div>
    </div>
  );
}
