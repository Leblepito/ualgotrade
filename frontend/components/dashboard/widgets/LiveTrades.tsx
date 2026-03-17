"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/Badge";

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
      <div className="flex flex-col gap-2 p-1">
        <div className="grid grid-cols-5 gap-2 px-1 mb-1">
          {["Symbol", "Dir", "Entry", "Current", "PnL%"].map((h) => (
            <span key={h} className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
              {h}
            </span>
          ))}
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="grid grid-cols-5 gap-2 px-1">
            {Array.from({ length: 5 }).map((__, j) => (
              <Skeleton key={j} className="h-4 w-full" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
        No open trades
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 p-1">
      {/* Header */}
      <div className="grid grid-cols-5 gap-2 px-2 pb-1 border-b border-border/50">
        {["Symbol", "Dir", "Entry", "Current", "PnL%"].map((h) => (
          <span key={h} className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
            {h}
          </span>
        ))}
      </div>

      {/* Rows */}
      {data.map((trade) => {
        const pnlPositive = trade.pnlPct >= 0;
        return (
          <div
            key={trade.id}
            className="grid grid-cols-5 gap-2 px-2 py-1.5 rounded-md hover:bg-muted/40 transition-colors items-center"
          >
            <span className="font-mono text-xs font-semibold truncate">{trade.symbol}</span>
            <Badge
              variant={trade.direction === "LONG" ? "default" : "destructive"}
              className={`w-fit text-[10px] px-1.5 h-4 ${
                trade.direction === "LONG"
                  ? "bg-[hsl(var(--success))]/15 text-[hsl(var(--success))] border-[hsl(var(--success))]/30"
                  : ""
              }`}
            >
              {trade.direction}
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {trade.entryPrice.toFixed(2)}
            </span>
            <span className="font-mono text-xs">
              {trade.currentPrice.toFixed(2)}
            </span>
            <span
              className={`font-mono text-xs font-semibold ${
                pnlPositive ? "text-[hsl(var(--success))]" : "text-destructive"
              }`}
            >
              {pnlPositive ? "+" : ""}
              {trade.pnlPct.toFixed(2)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}
