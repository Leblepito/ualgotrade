"use client";

import { useState, useEffect, useCallback } from "react";
import { BotCard } from "./BotCard";
import { fetcher, postApi } from "@/lib/fetcher";

const BOTS = [
  {
    id: "ew-smc",
    name: "EW-SMC Trader",
    description: "Elliott Wave + Smart Money Concepts strategy",
    market: "USDT-M Futures",
    icon: "\uD83D\uDCCA",
    isCooperativeEnhancement: false,
  },
  {
    id: "hedge",
    name: "Hedge Bot",
    description: "Range-based cooperative enhancement — activates with EW-SMC in ranging markets",
    market: "USDT-M Futures (Hedge Mode)",
    icon: "\uD83D\uDEE1\uFE0F",
    isCooperativeEnhancement: true,
  },
];

interface BotStatus {
  botId: string;
  status: "running" | "stopped" | "error";
  is_running?: boolean;
  total_pnl?: number;
  total_pnl_pct?: number;
  win_rate?: number;
  active_trades?: number;
  cooperative_mode?: boolean;
}

interface BotGridProps {
  selectedBot: string;
  onSelect: (botId: string) => void;
  isAdmin: boolean;
}

export function BotGrid({ selectedBot, onSelect, isAdmin }: BotGridProps) {
  const [botStatuses, setBotStatuses] = useState<Record<string, BotStatus>>({});
  const [loading, setLoading] = useState(true);

  const fetchStatuses = useCallback(async () => {
    try {
      const data = await fetcher<{ bots?: BotStatus[] }>("/api/bot?action=list");

      const map: Record<string, BotStatus> = {};
      for (const bot of data.bots ?? []) {
        map[bot.botId] = bot;
      }
      setBotStatuses(map);
    } catch {
      // On error, mark all as error
      const map: Record<string, BotStatus> = {};
      for (const bot of BOTS) {
        map[bot.id] = { botId: bot.id, status: "error" };
      }
      setBotStatuses(map);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatuses();
    const interval = setInterval(fetchStatuses, 30_000);
    return () => clearInterval(interval);
  }, [fetchStatuses]);

  // Cooperative mode is driven by the EW-SMC bot status
  const ewSmcCooperativeMode = botStatuses["ew-smc"]?.cooperative_mode === true;

  const handleToggle = async (botId: string, currentStatus: string) => {
    const action = currentStatus === "running" ? "stop" : "start";
    try {
      await postApi(`/api/bot?action=${action}&botId=${botId}`, {});
      // Refresh statuses after toggle
      setTimeout(fetchStatuses, 1000);
    } catch {
      // ignore — will refresh on next poll
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {BOTS.map((bot) => {
        const s = botStatuses[bot.id];
        const status: "running" | "stopped" | "error" | "loading" = loading
          ? "loading"
          : s?.is_running
            ? "running"
            : s?.status === "error"
              ? "error"
              : "stopped";

        // Cooperative enhancement card: clicking the hedge card selects the EW-SMC bot
        const handleSelect = bot.isCooperativeEnhancement
          ? () => onSelect("ew-smc")
          : () => onSelect(bot.id);

        // Toggle is disabled on the hedge card when cooperative mode is active —
        // the hedge bot lifecycle is managed by EW-SMC start/stop in that case.
        const toggleDisabled = bot.isCooperativeEnhancement && ewSmcCooperativeMode;

        return (
          <BotCard
            key={bot.id}
            id={bot.id}
            name={bot.name}
            description={bot.description}
            market={bot.market}
            icon={bot.icon}
            status={status}
            totalPnl={s?.total_pnl}
            totalPnlPct={s?.total_pnl_pct}
            winRate={s?.win_rate}
            openPositions={s?.active_trades}
            isSelected={selectedBot === bot.id}
            isAdmin={isAdmin}
            isCooperativeEnhancement={bot.isCooperativeEnhancement}
            cooperativeActive={ewSmcCooperativeMode}
            toggleDisabled={toggleDisabled}
            onSelect={handleSelect}
            onToggle={toggleDisabled ? undefined : () => handleToggle(bot.id, status)}
          />
        );
      })}
    </div>
  );
}
