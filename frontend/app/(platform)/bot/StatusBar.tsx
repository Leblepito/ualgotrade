"use client";

import { useState, useEffect } from "react";
import type { EngineHealth } from "./bot-types";

interface StatusBarProps {
  engineHealth: EngineHealth;
  wsStatus: string;
  binanceStatus: string;
  isRunning: boolean;
  isTestnet?: boolean;
  lastRefresh: Date | null;
}

export function StatusBar({
  engineHealth, wsStatus, binanceStatus, isRunning, isTestnet, lastRefresh,
}: StatusBarProps) {
  const [agoText, setAgoText] = useState("—");
  const [isStale, setIsStale] = useState(false);

  useEffect(() => {
    if (!lastRefresh) return;
    const tick = () => {
      const diffMs = Date.now() - lastRefresh.getTime();
      const diffS = Math.round(diffMs / 1000);
      const newText = diffS < 2 ? "just now" : `${diffS}s ago`;
      const newStale = diffS > 10;
      setAgoText(prev => prev === newText ? prev : newText);
      setIsStale(prev => prev === newStale ? prev : newStale);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [lastRefresh]);

  return (
    <div className="mt-6 flex items-center justify-between text-[9px] text-slate-500 border-t border-white/[0.04] pt-3 font-mono-nums">
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5">
          <span className={`h-1 w-1 rounded-full ${
            engineHealth.status === "online" ? "bg-[#00ff88]" :
            engineHealth.status === "degraded" ? "bg-[#ffaa00] animate-pulse" :
            engineHealth.status === "offline" ? "bg-[#ff3366]" : "bg-slate-600"
          }`} />
          Engine: {engineHealth.status}
        </span>
        <span>WS: {wsStatus}</span>
        <span>Binance: {binanceStatus}</span>
        <span>Bot: {isRunning ? "running" : "stopped"}</span>
        {isTestnet && <span className="text-[#ffaa00]">DEMO</span>}
      </div>
      <div className="flex items-center gap-2">
        <span className={`flex items-center gap-1.5 ${isStale ? "text-[#ffaa00]" : "text-slate-400"}`}>
          <span className={`h-1 w-1 rounded-full ${isStale ? "bg-[#ffaa00] animate-pulse" : "bg-[#00ff88]"}`} />
          {isStale ? "Stale" : "Live"} · {agoText}
        </span>
      </div>
    </div>
  );
}
