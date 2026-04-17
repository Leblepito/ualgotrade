"use client";

import { useEffect, useState } from "react";
import { engine, type EngineStats, type Trade } from "@/lib/api";
import BattlefieldChart from "@/components/BattlefieldChart";
import SwarmMonitor from "@/components/SwarmMonitor";
import TerminalFeed from "@/components/TerminalFeed";
import KillSwitch from "@/components/KillSwitch";

export default function CockpitPage() {
  const [stats, setStats] = useState<EngineStats | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    const poll = async () => {
      const data = await engine.getStats();
      if (data) {
        setStats(data);
        setIsOnline(true);
      } else {
        setIsOnline(false);
      }

      const tradeData = await engine.getTrades();
      if (tradeData) setTrades(tradeData.slice(0, 10));
    };

    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="h-screen flex flex-col p-3 gap-3">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold font-space text-neon-green">
            uAlgoTrade
          </h1>
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${isOnline ? "pulse-green bg-neon-green" : "pulse-red bg-neon-red"}`}
            />
            <span className="text-xs text-muted font-mono">
              {isOnline ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {stats && (
            <div className="flex gap-2">
              <StatPill label="Uptime" value={stats.uptime} colorClass="text-neon-blue" />
              <StatPill label="Trades" value={String(stats.total_trades)} colorClass="text-neon-green" />
              <StatPill
                label="PnL"
                value={`$${stats.total_pnl.toFixed(2)}`}
                colorClass={stats.total_pnl >= 0 ? "text-neon-green" : "text-neon-red"}
              />
              <StatPill label="Win Rate" value={`${stats.win_rate.toFixed(1)}%`} colorClass="text-neon-yellow" />
              <StatPill label="Open" value={String(stats.open_trades)} colorClass="text-neon-blue" />
              <StatPill label="Pending" value={String(stats.pending_signals)} colorClass="text-muted" />
            </div>
          )}
          <KillSwitch />
        </div>
      </header>

      <div className="flex-1 grid grid-cols-[1fr_280px] gap-3 min-h-0">
        <div className="flex flex-col gap-3 min-h-0">
          <div className="flex-1 p-3 min-h-0 card-main">
            <BattlefieldChart />
          </div>

          <div className="p-3 card-main overflow-auto max-h-[180px]">
            <h2 className="text-sm font-semibold tracking-wider uppercase mb-2 text-neon-yellow font-space">
              Recent Trades
            </h2>
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="text-muted">
                  <th className="text-left pb-1">Symbol</th>
                  <th className="text-left pb-1">Side</th>
                  <th className="text-right pb-1">Price</th>
                  <th className="text-right pb-1">PnL</th>
                  <th className="text-right pb-1">Status</th>
                  <th className="text-right pb-1">Time</th>
                </tr>
              </thead>
              <tbody>
                {trades.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-4 text-muted">
                      No trades yet
                    </td>
                  </tr>
                ) : (
                  trades.map((t) => (
                    <tr key={t.id} className="border-t border-main">
                      <td className="py-1">{t.symbol.replace("USDT", "")}</td>
                      <td
                        className={`py-1 font-bold ${t.side === "BUY" ? "text-neon-green" : "text-neon-red"}`}
                      >
                        {t.side}
                      </td>
                      <td className="py-1 text-right">${t.entry_price.toFixed(2)}</td>
                      <td
                        className={`py-1 text-right ${t.pnl != null ? (t.pnl >= 0 ? "text-neon-green" : "text-neon-red") : "text-muted"
                          }`}
                      >
                        {t.pnl != null ? `$${t.pnl.toFixed(2)}` : "-"}
                      </td>
                      <td className="py-1 text-right">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${t.status === "open"
                            ? "bg-blue-500/15 text-neon-blue"
                            : t.status === "closed"
                              ? "bg-green-500/15 text-neon-green"
                              : "bg-gray-500/15 text-muted"
                            }`}
                        >
                          {t.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-1 text-right text-muted">
                        {new Date(t.created_at).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col gap-3 min-h-0">
          <div className="p-3 card-main">
            <SwarmMonitor />
          </div>

          <div className="flex-1 p-3 min-h-0 card-main">
            <TerminalFeed />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatPill({ label, value, colorClass }: { label: string; value: string; colorClass: string }) {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-tertiary border-main font-mono">
      <span className="text-muted">{label}:</span>
      <span className={`font-semibold ${colorClass}`}>{value}</span>
    </div>
  );
}
