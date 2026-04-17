"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
const Footer = dynamic(
  () => import("@/components/Footer").then((m) => m.Footer),
  { ssr: true },
);
import {
  X,
  TrendingUp,
  Target,
  Trophy,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  Crosshair,
  Rocket,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface PortfolioAsset {
  name: string;
  symbol: string;
  allocation: number;
  value: number;
  color: string;
}

interface Trade {
  id: string;
  symbol: string;
  side: "LONG" | "SHORT";
  entry: number;
  exit: number;
  pnl: number;
  time: string;
  status: "closed";
}

interface ActivePosition {
  id: string;
  symbol: string;
  side: "LONG" | "SHORT";
  entry: number;
  current: number;
  unrealized: number;
  unrealizedPct: number;
  sl: number;
  tp: number;
}

/* ------------------------------------------------------------------ */
/*  Mock Data                                                          */
/* ------------------------------------------------------------------ */

const PORTFOLIO_ASSETS: PortfolioAsset[] = [
  { name: "Bitcoin", symbol: "BTC", allocation: 40, value: 4338.93, color: "#F0B90B" },
  { name: "Ethereum", symbol: "ETH", allocation: 30, value: 3254.20, color: "#627EEA" },
  { name: "Solana", symbol: "SOL", allocation: 20, value: 2169.46, color: "#00FFA3" },
  { name: "Cash", symbol: "USDT", allocation: 10, value: 1084.73, color: "#94a3b8" },
];

const TOTAL_VALUE = 10847.32;
const TOTAL_PNL = 847.32;
const TOTAL_PNL_PCT = 8.47;

const RECENT_TRADES: Trade[] = [
  { id: "t1", symbol: "BTCUSDT", side: "LONG", entry: 65200, exit: 67450, pnl: 234.5, time: "2h ago", status: "closed" },
  { id: "t2", symbol: "ETHUSDT", side: "SHORT", entry: 3520, exit: 3480, pnl: 89.2, time: "5h ago", status: "closed" },
  { id: "t3", symbol: "SOLUSDT", side: "LONG", entry: 145.8, exit: 142.3, pnl: -52.1, time: "8h ago", status: "closed" },
  { id: "t4", symbol: "BTCUSDT", side: "LONG", entry: 64800, exit: 66100, pnl: 312.8, time: "1d ago", status: "closed" },
  { id: "t5", symbol: "ETHUSDT", side: "LONG", entry: 3380, exit: 3350, pnl: -45.6, time: "1d ago", status: "closed" },
];

const ACTIVE_POSITIONS: ActivePosition[] = [
  { id: "p1", symbol: "BTCUSDT", side: "LONG", entry: 67200, current: 67850, unrealized: 130.0, unrealizedPct: 0.97, sl: 66100, tp: 69500 },
  { id: "p2", symbol: "SOLUSDT", side: "LONG", entry: 148.5, current: 147.2, unrealized: -26.0, unrealizedPct: -0.87, sl: 144.0, tp: 155.0 },
];

const STATS = {
  totalPnl: TOTAL_PNL,
  winRate: 68.4,
  bestTrade: { value: 234.5, symbol: "BTCUSDT" },
  totalTrades: 23,
};

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatUsd(n: number, showSign = false): string {
  const prefix = showSign && n >= 0 ? "+" : "";
  return `${prefix}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatPrice(n: number): string {
  if (n >= 1000) return `$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pnlColor(n: number): string {
  return n >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";
}

/* ------------------------------------------------------------------ */
/*  Pie Chart (CSS conic-gradient)                                     */
/* ------------------------------------------------------------------ */

function PieChart({ assets }: { assets: PortfolioAsset[] }) {
  const gradient = useMemo(() => {
    let cumulativeDeg = 0;
    const stops: string[] = [];
    for (const asset of assets) {
      const startDeg = cumulativeDeg;
      const endDeg = cumulativeDeg + (asset.allocation / 100) * 360;
      stops.push(`${asset.color} ${startDeg}deg ${endDeg}deg`);
      cumulativeDeg = endDeg;
    }
    return `conic-gradient(${stops.join(", ")})`;
  }, [assets]);

  return (
    <div className="relative mx-auto w-52 h-52 sm:w-60 sm:h-60">
      {/* Outer ring */}
      <div
        className="absolute inset-0 rounded-full"
        style={{ background: gradient }}
      />
      {/* Inner hole */}
      <div className="absolute inset-6 sm:inset-7 rounded-full bg-[#0a0a1a] flex flex-col items-center justify-center">
        <span className="text-white font-bold text-lg sm:text-xl leading-tight">
          {formatUsd(TOTAL_VALUE)}
        </span>
        <span className="text-[#00ff88] text-xs sm:text-sm font-medium mt-0.5">
          {formatUsd(TOTAL_PNL, true)} (+{TOTAL_PNL_PCT}%)
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function DemoBanner({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="relative w-full bg-gradient-to-r from-[#ffaa00]/20 via-[#ffaa00]/10 to-[#ffaa00]/20 border-b border-[#ffaa00]/20">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-lg shrink-0" aria-hidden="true">
            🎮
          </span>
          <div className="min-w-0">
            <span className="text-white font-semibold text-sm sm:text-base">
              Demo Mode — $10,000 Virtual Balance
            </span>
            <span className="hidden sm:inline text-slate-400 text-sm ml-2">
              Practice trading risk-free. Your demo resets every 30 days.
            </span>
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="shrink-0 p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          aria-label="Dismiss banner"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
  icon: Icon,
  sub,
}: {
  label: string;
  value: string;
  color: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  sub?: string;
}) {
  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 sm:p-5">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={16} className="text-slate-500" />
        <span className="text-slate-400 text-xs uppercase tracking-wider font-medium">
          {label}
        </span>
      </div>
      <p className={`text-xl sm:text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-slate-500 text-xs mt-1">{sub}</p>}
    </div>
  );
}

function SideBadge({ side }: { side: "LONG" | "SHORT" }) {
  return side === "LONG" ? (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#00ff88]/10 text-[#00ff88] uppercase tracking-wider">
      <ArrowUpRight size={10} /> Long
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#ff3366]/10 text-[#ff3366] uppercase tracking-wider">
      <ArrowDownRight size={10} /> Short
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export function PageClient() {
  const [showBanner, setShowBanner] = useState<boolean>(true);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#050510" }}>
      <Navbar />

      {/* Demo Banner */}
      {showBanner && <DemoBanner onDismiss={() => setShowBanner(false)} />}

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-20">
        {/* Page Title */}
        <div className="mb-10">
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
            Demo Trading
          </h1>
          <p className="text-slate-400 text-sm sm:text-base">
            Practice with virtual funds. Test strategies before risking real capital.
          </p>
        </div>

        {/* -------------------------------------------------------- */}
        {/*  Portfolio Overview — 2 columns on desktop                */}
        {/* -------------------------------------------------------- */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
          {/* Left — Pie Chart + Legend */}
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6">
            <h2 className="text-white font-semibold text-sm uppercase tracking-wider mb-6">
              Portfolio Allocation
            </h2>

            <PieChart assets={PORTFOLIO_ASSETS} />

            {/* Legend */}
            <div className="mt-6 grid grid-cols-2 gap-3">
              {PORTFOLIO_ASSETS.map((a) => (
                <div key={a.symbol} className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: a.color }}
                  />
                  <div className="min-w-0">
                    <p className="text-white text-sm font-medium leading-tight">
                      {a.name}{" "}
                      <span className="text-slate-500 text-xs">
                        {a.allocation}%
                      </span>
                    </p>
                    <p className="text-slate-400 text-xs">
                      {formatUsd(a.value)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right — Performance Summary 2x2 */}
          <div className="grid grid-cols-2 gap-4 content-start">
            <StatCard
              label="Total PnL"
              value={formatUsd(STATS.totalPnl, true)}
              color="text-[#00ff88]"
              icon={TrendingUp}
            />
            <StatCard
              label="Win Rate"
              value={`${STATS.winRate}%`}
              color="text-[#00f0ff]"
              icon={Target}
            />
            <StatCard
              label="Best Trade"
              value={formatUsd(STATS.bestTrade.value, true)}
              color="text-[#00ff88]"
              icon={Trophy}
              sub={STATS.bestTrade.symbol}
            />
            <StatCard
              label="Total Trades"
              value={String(STATS.totalTrades)}
              color="text-white"
              icon={Crosshair}
            />
          </div>
        </section>

        {/* -------------------------------------------------------- */}
        {/*  Active Positions                                         */}
        {/* -------------------------------------------------------- */}
        <section className="mb-10">
          <h2 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">
            Active Positions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ACTIVE_POSITIONS.map((pos) => (
              <div
                key={pos.id}
                className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 sm:p-5"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-white font-semibold text-sm">
                      {pos.symbol}
                    </span>
                    <SideBadge side={pos.side} />
                  </div>
                  <span className={`text-sm font-bold ${pnlColor(pos.unrealized)}`}>
                    {formatUsd(pos.unrealized, true)} ({(pos.unrealizedPct ?? 0) >= 0 ? "+" : ""}
                    {(pos.unrealizedPct ?? 0).toFixed(2)}%)
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block mb-0.5">Entry</span>
                    <span className="text-white font-medium">
                      {formatPrice(pos.entry)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-0.5">Current</span>
                    <span className="text-white font-medium">
                      {formatPrice(pos.current)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-0.5">SL</span>
                    <span className="text-[#ff3366] font-medium">
                      {formatPrice(pos.sl)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-0.5">TP</span>
                    <span className="text-[#00ff88] font-medium">
                      {formatPrice(pos.tp)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* -------------------------------------------------------- */}
        {/*  Recent Trades Table                                      */}
        {/* -------------------------------------------------------- */}
        <section className="mb-10">
          <h2 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">
            Recent Trades
          </h2>

          {/* Desktop table */}
          <div className="hidden sm:block bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Time", "Symbol", "Side", "Entry", "Exit", "PnL", "Status"].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-left text-slate-500 text-xs uppercase tracking-wider font-medium px-4 py-3"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {RECENT_TRADES.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-white/[0.04] last:border-b-0 hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-4 py-3 text-slate-400">{t.time}</td>
                    <td className="px-4 py-3 text-white font-medium">
                      {t.symbol}
                    </td>
                    <td className="px-4 py-3">
                      <SideBadge side={t.side} />
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {formatPrice(t.entry)}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {formatPrice(t.exit)}
                    </td>
                    <td className={`px-4 py-3 font-semibold ${pnlColor(t.pnl)}`}>
                      {formatUsd(t.pnl, true)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/[0.06] text-slate-400 uppercase tracking-wider">
                        Closed
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="sm:hidden space-y-3">
            {RECENT_TRADES.map((t) => (
              <div
                key={t.id}
                className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-white font-semibold text-sm">
                      {t.symbol}
                    </span>
                    <SideBadge side={t.side} />
                  </div>
                  <span className="text-slate-500 text-xs">{t.time}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {formatPrice(t.entry)} → {formatPrice(t.exit)}
                  </span>
                  <span className={`font-bold ${pnlColor(t.pnl)}`}>
                    {formatUsd(t.pnl, true)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* -------------------------------------------------------- */}
        {/*  CTA Section                                              */}
        {/* -------------------------------------------------------- */}
        <section className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-8 sm:p-12 text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#0080ff]/20 flex items-center justify-center">
              <Rocket size={24} className="text-[#00f0ff]" />
            </div>
          </div>
          <h2 className="text-white text-xl sm:text-2xl font-bold mb-3">
            Ready for Real Trading?
          </h2>
          <p className="text-slate-400 text-sm sm:text-base max-w-lg mx-auto mb-6">
            Your demo results show you&apos;re ready. Upgrade to Pro for live bot
            deployment with real exchange connections.
          </p>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 transition-all shadow-lg shadow-[#00f0ff]/10"
          >
            <ShieldCheck size={16} />
            Upgrade Now
          </Link>
          <p className="text-slate-500 text-xs mt-5">
            Demo mode resets every 30 days. Current cycle:{" "}
            <span className="text-slate-400 font-medium">Day 12 of 30</span>.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
