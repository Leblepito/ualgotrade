"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";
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
  const config: Record<BotStatus, { bg: string; pulse: boolean }> = {
    running: { bg: "bg-[#00ff88]", pulse: true },
    error: { bg: "bg-[#ff3366]", pulse: false },
    stopped: { bg: "bg-slate-600", pulse: false },
  };
  const c = config[status];
  return (
    <span className="relative flex h-2 w-2" title={status}>
      {c.pulse && (
        <span className={`absolute inset-0 rounded-full ${c.bg} animate-ping opacity-40`} />
      )}
      <span className={`relative inline-block w-2 h-2 rounded-full ${c.bg}`} />
    </span>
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
      <div className="flex flex-col gap-2 p-0.5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-2 px-2 py-1.5">
            <div className="w-2 h-2 rounded-full bg-white/[0.04] animate-pulse" />
            <div className="h-3.5 flex-1 rounded bg-white/[0.04] animate-pulse" />
            <div className="h-3.5 w-10 rounded bg-white/[0.04] animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-6">
        <Bot className="w-7 h-7 text-slate-500" />
        <span className="text-[10px] text-slate-400 font-medium">No active bots</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 p-0.5" aria-live="polite">
      {data.map((bot) => {
        const pnlPositive = (bot.pnl ?? 0) >= 0;
        return (
          <div
            key={bot.id}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-white/[0.03] transition-colors duration-150"
          >
            <StatusDot status={bot.status} />
            <span className="flex-1 text-xs font-medium text-slate-300 truncate">{bot.name}</span>
            <span className="text-[10px] font-mono-nums text-slate-500 border border-white/[0.06] rounded px-1.5 py-0.5 shrink-0">
              {bot.positionCount}p
            </span>
            <span
              className={`text-xs font-mono-nums font-semibold shrink-0 ${
                pnlPositive ? "text-[#00ff88]" : "text-[#ff3366]"
              }`}
            >
              {pnlPositive ? "+" : ""}
              {(bot.pnl ?? 0).toFixed(2)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
