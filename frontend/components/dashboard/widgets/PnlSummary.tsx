"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/Badge";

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
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-28" />
          </div>
        ))}
      </div>
    );
  }

  const pnlPositive = data.totalPnl >= 0;
  const dailyPositive = data.dailyPnl >= 0;

  return (
    <div className="grid grid-cols-2 gap-4 p-1">
      {/* Total PnL */}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground font-medium">Total PnL</span>
        <span
          className={`text-2xl font-mono font-bold ${
            pnlPositive ? "text-[hsl(var(--success))]" : "text-destructive"
          }`}
        >
          {pnlPositive ? "+" : ""}
          {fmt(data.totalPnl)} USDT
        </span>
      </div>

      {/* Win Rate */}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground font-medium">Win Rate</span>
        <span className="text-2xl font-mono font-bold">
          {fmt(data.winRate, 1)}%
        </span>
      </div>

      {/* Balance */}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground font-medium">Balance</span>
        <span className="text-xl font-mono font-semibold">
          {fmt(data.balance)} USDT
        </span>
      </div>

      {/* Daily PnL */}
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground font-medium">Daily PnL</span>
        <Badge
          variant={dailyPositive ? "default" : "destructive"}
          className={`w-fit text-sm font-mono px-2 py-0.5 h-auto ${
            dailyPositive
              ? "bg-[hsl(var(--success))]/15 text-[hsl(var(--success))] border-[hsl(var(--success))]/30"
              : ""
          }`}
        >
          {dailyPositive ? "+" : ""}
          {fmt(data.dailyPnl)} USDT
        </Badge>
      </div>
    </div>
  );
}
