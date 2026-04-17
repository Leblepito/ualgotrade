"use client";

import { useState } from "react";
import Link from "next/link";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { BotStatusCard } from "@/components/trading/BotStatusCard";

/* ------------------------------------------------------------------ */
/*  Mock Data                                                           */
/* ------------------------------------------------------------------ */

type BotStatus = "running" | "paused" | "stopped";

interface BotMock {
  id: string;
  name: string;
  status: BotStatus;
  pnl: number;
  pnlPercent: number;
  todayPnl: number;
  winRate: number;
  totalTrades: number;
  sparklineData: number[];
  recentTrades: Array<{ symbol: string; side: "BUY" | "SELL"; pnl: number; time: string }>;
}

function makeSpark(seed: number, trend: number) {
  return Array.from(
    { length: 30 },
    (_, i) => seed + Math.sin(i * 0.4 + seed * 0.01) * (seed * 0.15) + i * trend + (Math.random() - 0.3) * 40,
  );
}

const BOTS: BotMock[] = [
  {
    id: "ew-smc-alpha",
    name: "EW-SMC Alpha",
    status: "running",
    pnl: 2847.32,
    pnlPercent: 14.23,
    todayPnl: 432.18,
    winRate: 73.2,
    totalTrades: 156,
    sparklineData: makeSpark(1000, 15),
    recentTrades: [
      { symbol: "BTCUSDT", side: "BUY", pnl: 234.5, time: "2m ago" },
      { symbol: "ETHUSDT", side: "SELL", pnl: -45.2, time: "18m ago" },
      { symbol: "SOLUSDT", side: "BUY", pnl: 87.3, time: "1h ago" },
      { symbol: "BTCUSDT", side: "BUY", pnl: 156.8, time: "2h ago" },
      { symbol: "BNBUSDT", side: "SELL", pnl: -23.1, time: "3h ago" },
    ],
  },
  {
    id: "grid-master",
    name: "Grid Master",
    status: "running",
    pnl: 1234.50,
    pnlPercent: 8.12,
    todayPnl: 112.40,
    winRate: 68.5,
    totalTrades: 89,
    sparklineData: makeSpark(700, 10),
    recentTrades: [
      { symbol: "ETHUSDT", side: "BUY", pnl: 112.0, time: "5m ago" },
      { symbol: "BTCUSDT", side: "SELL", pnl: -32.4, time: "25m ago" },
      { symbol: "AVAXUSDT", side: "BUY", pnl: 45.8, time: "2h ago" },
    ],
  },
  {
    id: "dca-accumulator",
    name: "DCA Accumulator",
    status: "paused",
    pnl: 567.00,
    pnlPercent: 4.52,
    todayPnl: 0,
    winRate: 71.0,
    totalTrades: 42,
    sparklineData: makeSpark(400, 5),
    recentTrades: [
      { symbol: "BTCUSDT", side: "BUY", pnl: 78.0, time: "1d ago" },
      { symbol: "ETHUSDT", side: "BUY", pnl: 34.2, time: "2d ago" },
    ],
  },
  {
    id: "momentum-scalper",
    name: "Momentum Scalper",
    status: "stopped",
    pnl: -234.00,
    pnlPercent: -3.12,
    todayPnl: 0,
    winRate: 45.2,
    totalTrades: 67,
    sparklineData: makeSpark(600, -5),
    recentTrades: [
      { symbol: "SOLUSDT", side: "SELL", pnl: -56.3, time: "3d ago" },
      { symbol: "BTCUSDT", side: "BUY", pnl: -28.1, time: "3d ago" },
      { symbol: "DOGEUSDT", side: "BUY", pnl: 12.4, time: "4d ago" },
    ],
  },
  {
    id: "bb-squeeze-pro",
    name: "BB Squeeze Pro",
    status: "stopped",
    pnl: 890.00,
    pnlPercent: 6.78,
    todayPnl: 0,
    winRate: 62.8,
    totalTrades: 53,
    sparklineData: makeSpark(500, 8),
    recentTrades: [
      { symbol: "BTCUSDT", side: "BUY", pnl: 145.0, time: "5d ago" },
      { symbol: "ETHUSDT", side: "SELL", pnl: -22.3, time: "5d ago" },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Tabs                                                                */
/* ------------------------------------------------------------------ */

type TabKey = "all" | "running" | "paused" | "stopped";

const TABS: { key: TabKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "running", label: "Running" },
  { key: "paused", label: "Paused" },
  { key: "stopped", label: "Stopped" },
];

function countByStatus(status: BotStatus): number {
  return BOTS.filter((b) => b.status === status).length;
}

function tabCount(key: TabKey): number {
  if (key === "all") return BOTS.length;
  return countByStatus(key);
}

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export default function BotShowcaseClient() {
  const [activeTab, setActiveTab] = useState<TabKey>("all");

  const filteredBots =
    activeTab === "all" ? BOTS : BOTS.filter((b) => b.status === activeTab);

  return (
    <PlatformShell>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-white">My Bots</h1>
          <Link
            href="/strategies/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
          >
            + Create New Bot
          </Link>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-1 bg-white/[0.03] rounded-xl p-1 border border-white/[0.06] w-fit">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-150 ${
                activeTab === key
                  ? "bg-[#00f0ff]/15 text-[#00f0ff]"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {label}{" "}
              <span
                className={`ml-1 text-[10px] px-1.5 py-0.5 rounded-full ${
                  activeTab === key
                    ? "bg-[#00f0ff]/20 text-[#00f0ff]"
                    : "bg-white/[0.04] text-slate-400"
                }`}
              >
                {tabCount(key)}
              </span>
            </button>
          ))}
        </div>

        {/* Bot grid */}
        {filteredBots.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredBots.map((bot) => (
              <BotStatusCard
                key={bot.id}
                botName={bot.name}
                status={bot.status}
                pnl={bot.pnl}
                pnlPercent={bot.pnlPercent}
                todayPnl={bot.todayPnl}
                winRate={bot.winRate}
                totalTrades={bot.totalTrades}
                sparklineData={bot.sparklineData}
                recentTrades={bot.recentTrades}
              />
            ))}
          </div>
        ) : (
          /* Empty state */
          <div className="flex flex-col items-center justify-center py-16 rounded-xl border border-white/[0.06] bg-white/[0.02]">
            <div className="w-14 h-14 rounded-xl border border-white/[0.06] bg-white/[0.03] flex items-center justify-center mb-4">
              <span className="text-slate-400 text-2xl">—</span>
            </div>
            <p className="text-sm text-slate-500 font-medium">
              No bots match the selected filter.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className="mt-3 text-xs font-bold text-[#00f0ff] hover:underline"
            >
              Show all bots
            </button>
          </div>
        )}
      </div>
    </PlatformShell>
  );
}
