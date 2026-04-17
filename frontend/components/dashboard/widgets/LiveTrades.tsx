"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";

interface OpenTrade {
  id: string;
  symbol: string;
  direction: "LONG" | "SHORT";
  entryPrice: number;
  currentPrice: number;
  pnlPct: number;
}

export default function LiveTrades() {
  const { data, isLoading } = useSWR<OpenTrade[]>(
    "/api/trades/open",
    getJson,
    { refreshInterval: 5000 }
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-1 p-0.5">
        <div className="grid grid-cols-5 gap-2 px-2 pb-1.5 border-b border-white/[0.04]">
          {["Symbol", "Dir", "Entry", "Current", "PnL%"].map((h) => (
            <span key={h} className="text-[9px] font-medium text-slate-400 uppercase tracking-wider">
              {h}
            </span>
          ))}
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="grid grid-cols-5 gap-2 px-2 py-1.5">
            {Array.from({ length: 5 }).map((__, j) => (
              <div key={j} className="h-3.5 rounded bg-white/[0.04] animate-pulse" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center py-6 text-[10px] text-slate-400 font-medium">
        No open trades
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0 p-0.5" aria-live="polite">
      {/* Header */}
      <div className="grid grid-cols-5 gap-2 px-2.5 pb-1.5 border-b border-white/[0.04]">
        {["Symbol", "Dir", "Entry", "Current", "PnL%"].map((h) => (
          <span key={h} className="text-[9px] font-medium text-slate-400 uppercase tracking-wider">
            {h}
          </span>
        ))}
      </div>

      {/* Rows */}
      {data.map((trade) => {
        const pnlPositive = (trade.pnlPct ?? 0) >= 0;
        return (
          <div
            key={trade.id}
            className="grid grid-cols-5 gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/[0.03] transition-colors duration-150 items-center border-b border-white/[0.02] last:border-0"
          >
            <span className="font-mono-nums text-[11px] font-semibold text-slate-200 truncate">{trade.symbol}</span>
            <span
              className={`text-[9px] font-bold px-1.5 py-0.5 rounded w-fit ${
                trade.direction === "LONG"
                  ? "bg-[#00ff88]/10 text-[#00ff88]"
                  : "bg-[#ff3366]/10 text-[#ff3366]"
              }`}
            >
              {trade.direction}
            </span>
            <span className="font-mono-nums text-[11px] text-slate-500">
              {(trade.entryPrice ?? 0).toFixed(2)}
            </span>
            <span className="font-mono-nums text-[11px] text-slate-300">
              {(trade.currentPrice ?? 0).toFixed(2)}
            </span>
            <span
              className={`font-mono-nums text-[11px] font-bold ${
                pnlPositive ? "text-[#00ff88]" : "text-[#ff3366]"
              }`}
            >
              {pnlPositive ? "+" : ""}
              {(trade.pnlPct ?? 0).toFixed(2)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}
