"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";

interface RiskStatus {
  drawdownPct: number;
  dailyTradeCount: number;
  killSwitchActive: boolean;
}

function DrawdownColor(pct: number): string {
  if (pct >= 15) return "text-[#ff3366]";
  if (pct >= 10) return "text-[#ffaa00]";
  return "text-[#00ff88]";
}

function DrawdownBarColor(pct: number): string {
  if (pct >= 15) return "bg-[#ff3366]";
  if (pct >= 10) return "bg-[#ffaa00]";
  return "bg-[#00ff88]";
}

export default function RiskMonitor() {
  const { data, isLoading } = useSWR<RiskStatus>(
    "/api/risk/status",
    getJson,
    { refreshInterval: 5000 }
  );

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-3 gap-3 p-0.5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <div className="h-2.5 w-14 rounded bg-white/[0.04] animate-pulse" />
            <div className="h-5 w-16 rounded bg-white/[0.04] animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  const tradeUsage = Math.min(data.dailyTradeCount / 10 * 100, 100);

  return (
    <div className="grid grid-cols-3 gap-3 p-0.5" aria-live="polite">
      {/* Drawdown */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Drawdown</span>
        <span
          className={`text-lg font-mono-nums font-bold leading-tight ${DrawdownColor(data.drawdownPct)}`}
        >
          {(data.drawdownPct ?? 0).toFixed(1)}%
        </span>
        {/* Mini gauge */}
        <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${DrawdownBarColor(data.drawdownPct)}`}
            style={{ width: `${Math.min(data.drawdownPct / 20 * 100, 100)}%` }}
          />
        </div>
      </div>

      {/* Daily Trades */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Trades</span>
        <div className="flex items-baseline gap-0.5">
          <span className="text-lg font-mono-nums font-bold text-white leading-tight">
            {data.dailyTradeCount}
          </span>
          <span className="text-xs font-mono-nums text-slate-400">/10</span>
        </div>
        {/* Mini gauge */}
        <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${tradeUsage >= 90 ? "bg-[#ff3366]" : tradeUsage >= 70 ? "bg-[#ffaa00]" : "bg-[#00f0ff]"}`}
            style={{ width: `${tradeUsage}%` }}
          />
        </div>
      </div>

      {/* Kill Switch */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Kill Switch</span>
        {data.killSwitchActive ? (
          <span className="text-xs font-bold px-2 py-1 rounded-md bg-[#ff3366]/10 text-[#ff3366] border border-[#ff3366]/20 w-fit animate-pulse" aria-live="assertive">
            ACTIVE
          </span>
        ) : (
          <span className="text-xs font-bold px-2 py-1 rounded-md bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20 w-fit">
            OFF
          </span>
        )}
      </div>
    </div>
  );
}
