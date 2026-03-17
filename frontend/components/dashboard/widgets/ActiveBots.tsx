"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/Badge";
import { Bot } from "lucide-react";

type BotStatus = "running" | "error" | "stopped";

interface BotInfo {
  id: string;
  name: string;
  status: BotStatus;
  positionCount: number;
  pnl: number;
}

function StatusDot({ status }: { status: BotStatus }) {
  const colors: Record<BotStatus, string> = {
    running: "bg-[hsl(var(--success))]",
    error: "bg-destructive",
    stopped: "bg-muted-foreground",
  };
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full shrink-0 ${colors[status]}`}
      title={status}
    />
  );
}

export default function ActiveBots() {
  const { data, isLoading } = useSWR<BotInfo[]>(
    "/api/bots/status",
    getJson,
    { refreshInterval: 10000 }
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 p-1">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="w-2 h-2 rounded-full" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-12" />
          </div>
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-6 text-muted-foreground">
        <Bot className="w-8 h-8 opacity-40" />
        <span className="text-sm">No active bots</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 p-1">
      {data.map((bot) => {
        const pnlPositive = bot.pnl >= 0;
        return (
          <div
            key={bot.id}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50 transition-colors"
          >
            <StatusDot status={bot.status} />
            <span className="flex-1 text-sm font-medium truncate">{bot.name}</span>
            <Badge variant="outline" className="text-xs font-mono shrink-0">
              {bot.positionCount}p
            </Badge>
            <span
              className={`text-xs font-mono font-semibold shrink-0 ${
                pnlPositive
                  ? "text-[hsl(var(--success))]"
                  : "text-destructive"
              }`}
            >
              {pnlPositive ? "+" : ""}
              {bot.pnl.toFixed(2)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
