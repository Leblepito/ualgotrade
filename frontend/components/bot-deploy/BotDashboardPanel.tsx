"use client";

import { useState, useEffect, useCallback } from "react";
import EmergencyStop from "./EmergencyStop";
import ActivityLog from "./ActivityLog";
import Link from "next/link";
import { fetcher } from "@/lib/fetcher";

interface BotDashboardPanelProps {
  botId: string;
  isPaper: boolean;
  strategyName: string;
}

interface BotStatus {
  status: string;
  total_pnl: number;
  total_trades: number;
  win_count: number;
  loss_count: number;
  symbol: string;
  timeframe: string;
}

interface OpenPosition {
  symbol: string;
  side: string;
  entry_price: number;
  current_price: number;
  quantity: number;
  unrealized_pnl: number;
  sl: number;
  tp: number;
}

interface Trade {
  id: string;
  side: string;
  symbol: string;
  entry_price: number;
  exit_price: number | null;
  quantity: number;
  pnl: number | null;
  pnl_pct: number | null;
  is_paper: boolean;
  status: string;
  opened_at: string;
  closed_at: string | null;
}

const STATUS_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  running: { label: "Running", color: "text-[#00ff88]", bg: "bg-[#00ff88]" },
  paused: { label: "Paused", color: "text-[#ffaa00]", bg: "bg-[#ffaa00]" },
  stopped: { label: "Stopped", color: "text-[#ff3366]", bg: "bg-[#ff3366]" },
};

function StatCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
      <p className="text-[10px] text-slate-500 uppercase tracking-wider font-medium mb-1">{label}</p>
      <p className={`text-lg font-bold font-display ${color || "text-white"}`}>{value}</p>
      {sub && <p className="text-[10px] text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function BotDashboardPanel({ botId, isPaper, strategyName }: BotDashboardPanelProps) {
  const [bot, setBot] = useState<BotStatus | null>(null);
  const [positions, setPositions] = useState<OpenPosition[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [botData, tradesData] = await Promise.all([
        fetcher<BotStatus & { open_positions?: OpenPosition[] }>(`/api/bot-deploy/bots/${botId}`),
        fetcher<{ trades?: Trade[] }>(`/api/bot-deploy/bots/${botId}/trades?limit=20`),
      ]);
      setBot(botData);
      setPositions(botData.open_positions || []);
      setTrades(tradesData.trades || []);
    } catch { /* retry on next interval */ }
    finally { setLoading(false); }
  }, [botId]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10_000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const statusInfo = STATUS_STYLES[bot?.status || "stopped"] || STATUS_STYLES.stopped;
  const winRate = bot && bot.total_trades > 0
    ? Math.round((bot.win_count / bot.total_trades) * 100)
    : 0;
  const pnlColor = (bot?.total_pnl || 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-xl font-bold text-white font-display">{strategyName || "AI Bot"}</h1>
            {isPaper && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ffaa00]/10 text-[#ffaa00] border border-[#ffaa00]/20 font-bold">
                PAPER
              </span>
            )}
            <span className={`flex items-center gap-1.5 text-xs font-bold ${statusInfo.color}`}>
              <span className={`w-2 h-2 rounded-full ${statusInfo.bg} ${bot?.status === "running" ? "animate-pulse" : ""}`} />
              {statusInfo.label}
            </span>
          </div>
          {bot && (
            <p className="text-xs text-slate-500">{bot.symbol} / {bot.timeframe}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/settings/notifications"
            className="text-xs text-slate-400 hover:text-[#00f0ff] transition-colors"
          >
            Alert Settings
          </Link>
          {bot?.status === "running" && (
            <EmergencyStop botId={botId} onStopped={fetchData} />
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          label="Total P&L"
          value={`$${(bot?.total_pnl || 0) >= 0 ? "+" : ""}${(bot?.total_pnl || 0).toFixed(2)}`}
          color={pnlColor}
        />
        <StatCard label="Win Rate" value={`${winRate}%`} sub={`${bot?.win_count || 0}W / ${bot?.loss_count || 0}L`} />
        <StatCard label="Total Trades" value={String(bot?.total_trades || 0)} />
        <StatCard label="Open Positions" value={`${positions.length}`} />
      </div>

      {/* Open Positions */}
      {positions.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-white">Open Positions</h3>
          {positions.map((pos, i) => (
            <div key={i} className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  pos.side === "BUY" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
                }`}>
                  {pos.side === "BUY" ? "LONG" : "SHORT"}
                </span>
                <span className="text-sm font-bold text-white">{pos.symbol}</span>
              </div>
              <div className="flex items-center gap-6 text-xs">
                <div>
                  <span className="text-slate-500">Entry:</span>{" "}
                  <span className="text-white font-mono">${pos.entry_price.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-500">SL:</span>{" "}
                  <span className="text-[#ff3366] font-mono">${pos.sl.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-500">TP:</span>{" "}
                  <span className="text-[#00ff88] font-mono">${pos.tp.toLocaleString()}</span>
                </div>
                <div className={`font-bold ${(pos.unrealized_pnl ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                  ${(pos.unrealized_pnl ?? 0) >= 0 ? "+" : ""}{(pos.unrealized_pnl ?? 0).toFixed(2)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Activity Log */}
      <ActivityLog trades={trades} loading={loading} />
    </div>
  );
}
