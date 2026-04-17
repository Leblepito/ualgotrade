"use client";

import { useId, useState, useEffect } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { AdminKPICard } from "@/components/admin/AdminKPICard";
import { BotStatusCard } from "@/components/trading/BotStatusCard";
import { SignalCard } from "@/components/trading/SignalCard";
import { useUser } from "@/hooks/useUser";
import { useI18n } from "@/lib/i18n/context";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";
import { CardSkeleton, TableSkeleton } from "@/components/ui/CardSkeleton";

/* ------------------------------------------------------------------ */
/*  Mock Data                                                           */
/* ------------------------------------------------------------------ */

const SPARK_PNL = [800, 920, 1100, 980, 1250, 1400, 1350, 1520, 1680, 1750, 1900, 2100];
const SPARK_WR = [68, 70, 69, 72, 71, 73, 72, 74, 73, 75, 73.2, 73.2];
const SPARK_BOTS = [1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3];
const SPARK_POS = [2, 3, 4, 3, 5, 4, 6, 5, 4, 5, 5, 5];

const BOT_SPARKLINE_1 = Array.from({ length: 30 }, (_, i) => 1000 + Math.sin(i * 0.4) * 200 + i * 15 + 50);
const BOT_SPARKLINE_2 = Array.from({ length: 30 }, (_, i) => 500 + Math.sin(i * 0.3) * 100 + i * 8 - 20);

const BOT_TRADES_1 = [
  { symbol: "BTCUSDT", side: "BUY" as const, pnl: 234.5, time: "2m ago" },
  { symbol: "ETHUSDT", side: "SELL" as const, pnl: -45.2, time: "18m ago" },
  { symbol: "SOLUSDT", side: "BUY" as const, pnl: 87.3, time: "1h ago" },
  { symbol: "BTCUSDT", side: "BUY" as const, pnl: 156.8, time: "2h ago" },
  { symbol: "BNBUSDT", side: "SELL" as const, pnl: -23.1, time: "3h ago" },
];

const BOT_TRADES_2 = [
  { symbol: "ETHUSDT", side: "BUY" as const, pnl: 112.0, time: "5m ago" },
  { symbol: "BTCUSDT", side: "SELL" as const, pnl: -32.4, time: "25m ago" },
  { symbol: "AVAXUSDT", side: "BUY" as const, pnl: 45.8, time: "2h ago" },
];

const RECENT_TRADES = [
  { id: 1, symbol: "BTC/USDT", side: "BUY", entry: 87420, exit: 88150, pnl: 341.20, wr: true, time: "10m ago", bot: "EW-SMC Alpha" },
  { id: 2, symbol: "ETH/USDT", side: "SELL", entry: 3240, exit: 3195, pnl: 135.00, wr: true, time: "28m ago", bot: "Grid Master" },
  { id: 3, symbol: "SOL/USDT", side: "BUY", entry: 142.50, exit: 146.80, pnl: 215.00, wr: true, time: "1h ago", bot: "EW-SMC Alpha" },
  { id: 4, symbol: "BNB/USDT", side: "SELL", entry: 612, exit: 618, pnl: -72.00, wr: false, time: "1.5h ago", bot: "Grid Master" },
  { id: 5, symbol: "BTC/USDT", side: "BUY", entry: 86800, exit: 87100, pnl: 180.00, wr: true, time: "2h ago", bot: "EW-SMC Alpha" },
  { id: 6, symbol: "AVAX/USDT", side: "BUY", entry: 38.20, exit: 39.10, pnl: 90.00, wr: true, time: "3h ago", bot: "EW-SMC Alpha" },
  { id: 7, symbol: "ETH/USDT", side: "BUY", entry: 3180, exit: 3150, pnl: -90.00, wr: false, time: "4h ago", bot: "Grid Master" },
  { id: 8, symbol: "DOGE/USDT", side: "BUY", entry: 0.1820, exit: 0.1875, pnl: 55.00, wr: true, time: "5h ago", bot: "EW-SMC Alpha" },
  { id: 9, symbol: "BTC/USDT", side: "SELL", entry: 87900, exit: 87600, pnl: 150.00, wr: true, time: "6h ago", bot: "Grid Master" },
  { id: 10, symbol: "SOL/USDT", side: "SELL", entry: 145, exit: 147, pnl: -100.00, wr: false, time: "7h ago", bot: "EW-SMC Alpha" },
];

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export default function DashboardClient() {
  const { t } = useI18n();
  const sparkGradId = useId();
  const { user } = useUser();
  const [loading, setLoading] = useState(true);

  // Per plan: dashboard loading skeletons
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 1200);
    return () => clearTimeout(timer);
  }, []);

  const displayName = user?.displayName || user?.email?.split("@")[0] || "Trader";
  const d = new Date();
  const greeting = d.getHours() < 12 ? t("dashboard_greeting_morning") : d.getHours() < 18 ? t("dashboard_greeting_afternoon") : t("dashboard_greeting_evening");
  const dateStr = d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const nowTs = d.getTime();

  return (
    <PlatformShell>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white font-display">
              {greeting}, <span className={tw.accent}>{displayName}</span>
            </h1>
            <p className="text-sm text-slate-500 mt-1">{dateStr}</p>
          </div>
          {/* Real-time indicator */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.06]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--u2-trade-bullish)] animate-live-dot" />
            <span className="text-[10px] text-[var(--u2-trade-bullish)] font-bold">Real-time</span>
          </div>
        </div>

        {/* Account value card with sparkline */}
        {loading ? (
          <CardSkeleton className="h-[120px]" />
        ) : (
          <div className={cn(tw.card, "backdrop-blur-sm p-6 relative overflow-hidden")}>
            {/* Mini sparkline background */}
            <div className="absolute bottom-0 right-0 w-1/2 h-full opacity-20 pointer-events-none">
              <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="w-full h-full">
                <defs>
                  <linearGradient id={sparkGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00ff88" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#00ff88" stopOpacity={0} />
                  </linearGradient>
                </defs>
                {(() => {
                  const min = Math.min(...SPARK_PNL);
                  const range = Math.max(...SPARK_PNL) - min || 1;
                  const pts = SPARK_PNL.map((v, i) => `${(i / (SPARK_PNL.length - 1)) * 200},${60 - ((v - min) / range) * 55}`);
                  return (
                    <>
                      <path d={`M0,60 L${pts.join(" L")} L200,60 Z`} fill={`url(#${sparkGradId})`} />
                      <polyline points={pts.join(" ")} fill="none" stroke="#00ff88" strokeWidth="2" strokeLinecap="round" />
                    </>
                  );
                })()}
              </svg>
            </div>
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">
                  {t("dashboard_account_value")}
                </span>
                <span className="flex items-center gap-0.5 text-[10px] text-[var(--u2-trade-bullish)] font-bold">
                  ↑ 24h
                </span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-bold text-white tabular-nums font-display">$47,832.15</span>
                <span className="text-sm font-bold text-[var(--u2-trade-bullish)] tabular-nums">
                  +$2,341.20 (+5.14%)
                </span>
              </div>
            </div>
          </div>
        )}

        {/* KPI cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)
          ) : (
            <>
              <AdminKPICard
                title={t("dashboard_total_pnl")}
                value="+$12,847"
                previousValue="+$10,420"
                changePercent={23.3}
                sparklineData={SPARK_PNL}
                accentColor="#00ff88"
              />
              <AdminKPICard
                title={t("dashboard_win_rate")}
                value="73.2%"
                previousValue="71.8%"
                changePercent={1.9}
                sparklineData={SPARK_WR}
                accentColor="#00f0ff"
              />
              <AdminKPICard
                title={t("dashboard_active_bots")}
                value="3"
                previousValue="2"
                changePercent={50}
                sparklineData={SPARK_BOTS}
                accentColor="#a855f7"
              />
              <AdminKPICard
                title={t("dashboard_open_positions")}
                value="5"
                previousValue="4"
                changePercent={25}
                sparklineData={SPARK_POS}
                accentColor="#ffaa00"
              />
            </>
          )}
        </div>

        {/* 2-column: Bots + Signals */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Bots */}
          <div className="space-y-4">
            <h2 className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">
              {t("dashboard_active_bots")}
            </h2>
            {loading ? (
              <>
                <CardSkeleton className="h-[140px]" />
                <CardSkeleton className="h-[140px]" />
              </>
            ) : (
              <>
                <BotStatusCard
                  botName="EW-SMC Alpha"
                  status="running"
                  pnl={2847.32}
                  pnlPercent={14.23}
                  todayPnl={432.18}
                  winRate={73.2}
                  totalTrades={156}
                  sparklineData={BOT_SPARKLINE_1}
                  recentTrades={BOT_TRADES_1}
                />
                <BotStatusCard
                  botName="Grid Master"
                  status="paused"
                  pnl={1234.50}
                  pnlPercent={8.12}
                  todayPnl={-45.30}
                  winRate={68.5}
                  totalTrades={89}
                  sparklineData={BOT_SPARKLINE_2}
                  recentTrades={BOT_TRADES_2}
                />
              </>
            )}
          </div>

          {/* Right: Signals */}
          <div className="space-y-4">
            <h2 className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">
              {t("dashboard_latest_signals")}
            </h2>
            {loading ? (
              <>
                <CardSkeleton className="h-[100px]" />
                <CardSkeleton className="h-[100px]" />
                <CardSkeleton className="h-[100px]" />
              </>
            ) : (
              <>
                <SignalCard
                  symbol="BTCUSDT"
                  direction="long"
                  confidence={87}
                  entry={87420}
                  stopLoss={85800}
                  takeProfit={91200}
                  timeframe="4h"
                  timestamp={new Date(nowTs - 120_000).toISOString()}
                  agents={4}
                  totalAgents={5}
                />
                <SignalCard
                  symbol="ETHUSDT"
                  direction="short"
                  confidence={72}
                  entry={3240}
                  stopLoss={3380}
                  takeProfit={3050}
                  timeframe="1h"
                  timestamp={new Date(nowTs - 600_000).toISOString()}
                  agents={3}
                  totalAgents={5}
                />
                <SignalCard
                  symbol="SOLUSDT"
                  direction="long"
                  confidence={91}
                  entry={142.50}
                  stopLoss={136.00}
                  takeProfit={155.00}
                  timeframe="4h"
                  timestamp={new Date(nowTs - 1_800_000).toISOString()}
                  agents={5}
                  totalAgents={5}
                />
              </>
            )}
          </div>
        </div>

        {/* Recent trades table */}
        {loading ? (
          <TableSkeleton rows={10} />
        ) : (
          <div className={cn(tw.card, "backdrop-blur-sm overflow-hidden")}>
            <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
              <h2 className="text-sm font-bold text-white font-display">{t("dashboard_recent_trades")}</h2>
              <span className="text-[10px] text-slate-500 tabular-nums">{RECENT_TRADES.length} trades today</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.04] text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="text-left px-5 py-3 font-semibold">Symbol</th>
                    <th className="text-left px-3 py-3 font-semibold">Side</th>
                    <th className="text-right px-3 py-3 font-semibold">Entry</th>
                    <th className="text-right px-3 py-3 font-semibold">Exit</th>
                    <th className="text-right px-3 py-3 font-semibold">PnL</th>
                    <th className="text-left px-3 py-3 font-semibold">Bot</th>
                    <th className="text-right px-5 py-3 font-semibold">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {RECENT_TRADES.map((t) => (
                    <tr
                      key={t.id}
                      className="border-b border-white/[0.03] hover:bg-white/[0.04] hover:shadow-[inset_0_0_0_1px_rgba(0,240,255,0.06)] transition-all duration-150 cursor-default"
                    >
                      <td className="px-5 py-3 font-semibold text-white">{t.symbol}</td>
                      <td className="px-3 py-3">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                          style={{
                            backgroundColor:
                              t.side === "BUY" ? "rgba(0,255,136,0.15)" : "rgba(255,51,102,0.15)",
                            color: t.side === "BUY" ? "var(--u2-trade-bullish)" : "var(--u2-trade-bearish)",
                          }}
                        >
                          {t.side}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right text-slate-300 tabular-nums">
                        ${t.entry.toLocaleString()}
                      </td>
                      <td className="px-3 py-3 text-right text-slate-300 tabular-nums">
                        ${t.exit.toLocaleString()}
                      </td>
                      <td
                        className="px-3 py-3 text-right font-bold tabular-nums"
                        style={{ color: (t.pnl ?? 0) >= 0 ? "var(--u2-trade-bullish)" : "var(--u2-trade-bearish)" }}
                      >
                        {(t.pnl ?? 0) >= 0 ? "+" : ""}${Math.abs(t.pnl ?? 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-slate-400 text-xs">{t.bot}</td>
                      <td className="px-5 py-3 text-right text-slate-400 text-xs">{t.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PlatformShell>
  );
}
