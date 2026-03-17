"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/Badge";

interface RiskStatus {
  drawdownPct: number;
  dailyTradeCount: number;
  killSwitchActive: boolean;
}

function DrawdownColor(pct: number): string {
  if (pct >= 20) return "text-destructive";
  if (pct >= 10) return "text-[hsl(var(--warning,38_92%_50%))]";
  return "text-[hsl(var(--success))]";
}

export default function RiskMonitor() {
  const { data, isLoading } = useSWR<RiskStatus>(
    "/api/risk/status",
    getJson,
    { refreshInterval: 5000 }
  );

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-3 gap-3 p-1">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-3 p-1">
      {/* Drawdown */}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground font-medium">Drawdown</span>
        <span
          className={`text-xl font-mono font-bold ${DrawdownColor(data.drawdownPct)}`}
        >
          {data.drawdownPct.toFixed(1)}%
        </span>
      </div>

      {/* Daily Trades */}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground font-medium">Daily Trades</span>
        <span className="text-xl font-mono font-bold">
          {data.dailyTradeCount}
          <span className="text-sm text-muted-foreground font-normal">/10</span>
        </span>
      </div>

      {/* Kill Switch */}
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground font-medium">Kill Switch</span>
        <Badge
          variant={data.killSwitchActive ? "destructive" : "outline"}
          className={`w-fit text-xs ${
            !data.killSwitchActive
              ? "border-[hsl(var(--success))]/50 text-[hsl(var(--success))]"
              : ""
          }`}
        >
          {data.killSwitchActive ? "ACTIVE" : "OFF"}
        </Badge>
      </div>
    </div>
  );
}
