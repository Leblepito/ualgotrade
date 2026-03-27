"use client";

import { useState, useMemo } from "react";
import { Navbar } from "@/components/layout/Navbar";
import Link from "next/link";

type Direction = "UP" | "DOWN";
type Result = "Won" | "Lost";

interface PredictionRow {
  date: string;
  symbol: string;
  direction: Direction;
  entryPrice: number;
  exitPrice: number;
  amount: number;
  result: Result;
  payout: number;
}

const MOCK_HISTORY: PredictionRow[] = [
  { date: "2026-03-25", symbol: "BTC", direction: "UP", entryPrice: 97420, exitPrice: 99150, amount: 500, result: "Won", payout: 850 },
  { date: "2026-03-25", symbol: "ETH", direction: "DOWN", entryPrice: 3820, exitPrice: 3905, amount: 200, result: "Lost", payout: 0 },
  { date: "2026-03-24", symbol: "SOL", direction: "UP", entryPrice: 185.4, exitPrice: 192.7, amount: 300, result: "Won", payout: 510 },
  { date: "2026-03-24", symbol: "BTC", direction: "UP", entryPrice: 96800, exitPrice: 97420, amount: 400, result: "Won", payout: 680 },
  { date: "2026-03-23", symbol: "XRP", direction: "DOWN", entryPrice: 2.45, exitPrice: 2.51, amount: 150, result: "Lost", payout: 0 },
  { date: "2026-03-23", symbol: "BNB", direction: "UP", entryPrice: 695, exitPrice: 712, amount: 250, result: "Won", payout: 425 },
  { date: "2026-03-22", symbol: "ETH", direction: "UP", entryPrice: 3750, exitPrice: 3820, amount: 350, result: "Won", payout: 595 },
  { date: "2026-03-22", symbol: "DOGE", direction: "DOWN", entryPrice: 0.182, exitPrice: 0.175, amount: 100, result: "Won", payout: 170 },
  { date: "2026-03-21", symbol: "SOL", direction: "DOWN", entryPrice: 190.2, exitPrice: 185.4, amount: 200, result: "Won", payout: 340 },
  { date: "2026-03-21", symbol: "BTC", direction: "UP", entryPrice: 95200, exitPrice: 94800, amount: 600, result: "Lost", payout: 0 },
  { date: "2026-03-20", symbol: "ADA", direction: "UP", entryPrice: 0.72, exitPrice: 0.78, amount: 180, result: "Won", payout: 306 },
  { date: "2026-03-20", symbol: "AVAX", direction: "DOWN", entryPrice: 42.5, exitPrice: 43.8, amount: 120, result: "Lost", payout: 0 },
  { date: "2026-03-19", symbol: "ETH", direction: "DOWN", entryPrice: 3880, exitPrice: 3750, amount: 450, result: "Won", payout: 765 },
  { date: "2026-03-19", symbol: "DOT", direction: "UP", entryPrice: 8.9, exitPrice: 9.4, amount: 100, result: "Won", payout: 170 },
  { date: "2026-03-18", symbol: "BTC", direction: "DOWN", entryPrice: 98500, exitPrice: 95200, amount: 700, result: "Won", payout: 1190 },
  { date: "2026-03-18", symbol: "LINK", direction: "UP", entryPrice: 18.2, exitPrice: 17.8, amount: 150, result: "Lost", payout: 0 },
  { date: "2026-03-17", symbol: "SOL", direction: "UP", entryPrice: 178.5, exitPrice: 190.2, amount: 250, result: "Won", payout: 425 },
  { date: "2026-03-17", symbol: "XRP", direction: "UP", entryPrice: 2.32, exitPrice: 2.45, amount: 200, result: "Won", payout: 340 },
  { date: "2026-03-16", symbol: "BNB", direction: "DOWN", entryPrice: 710, exitPrice: 695, amount: 300, result: "Won", payout: 510 },
  { date: "2026-03-16", symbol: "ETH", direction: "UP", entryPrice: 3700, exitPrice: 3650, amount: 400, result: "Lost", payout: 0 },
];

type FilterTab = "all" | "won" | "lost";

const ITEMS_PER_PAGE = 8;

export default function ArenaHistoryPage() {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (filter === "all") return MOCK_HISTORY;
    return MOCK_HISTORY.filter((r) => r.result.toLowerCase() === filter);
  }, [filter]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  // Summary stats
  const totalBets = MOCK_HISTORY.length;
  const wins = MOCK_HISTORY.filter((r) => r.result === "Won");
  const losses = MOCK_HISTORY.filter((r) => r.result === "Lost");
  const winRate = totalBets > 0 ? Math.round((wins.length / totalBets) * 100) : 0;
  const totalPayout = wins.reduce((s, r) => s + r.payout, 0);
  const totalLost = losses.reduce((s, r) => s + r.amount, 0);
  const profitLoss = totalPayout - totalLost;

  // Best streak
  let bestStreak = 0;
  let currentStreak = 0;
  for (const row of MOCK_HISTORY) {
    if (row.result === "Won") {
      currentStreak++;
      if (currentStreak > bestStreak) bestStreak = currentStreak;
    } else {
      currentStreak = 0;
    }
  }

  const handleFilterChange = (tab: FilterTab) => {
    setFilter(tab);
    setPage(1);
  };

  const formatPrice = (price: number) => {
    if (price >= 1000) return price.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    if (price >= 1) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return price.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 4 });
  };

  return (
    <main className="min-h-screen bg-background text-white">
      <Navbar />
      <section className="max-w-5xl mx-auto px-6 py-12">
        {/* Back link */}
        <Link
          href="/education/arena"
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 mb-6 transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to Arena
        </Link>

        {/* Header */}
        <div className="mb-8">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">Prediction History</h1>
          <p className="text-slate-400 text-sm">Your complete prediction history and performance metrics.</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className="text-2xl font-bold text-white tabular-nums">{totalBets}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-1">Total Bets</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className="text-2xl font-bold text-[#00f0ff] tabular-nums">{winRate}%</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-1">Win Rate</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className={`text-2xl font-bold tabular-nums ${profitLoss >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
              {profitLoss >= 0 ? "+" : ""}{profitLoss.toLocaleString()}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-1">Total P/L</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className="text-2xl font-bold text-[#ffaa00] tabular-nums">{bestStreak}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-1">Best Streak</div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6">
          {(["all", "won", "lost"] as FilterTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => handleFilterChange(tab)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === tab
                  ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/25"
                  : "bg-white/[0.03] text-slate-400 border border-white/[0.06] hover:bg-white/[0.06] hover:text-slate-300"
              }`}
            >
              {tab === "all" ? `All (${MOCK_HISTORY.length})` : tab === "won" ? `Won (${wins.length})` : `Lost (${losses.length})`}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Date</th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Symbol</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Direction</th>
                  <th className="text-right px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Entry</th>
                  <th className="text-right px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Exit</th>
                  <th className="text-right px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Amount</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Result</th>
                  <th className="text-right px-4 py-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {paginated.map((row, i) => (
                  <tr key={`${row.date}-${row.symbol}-${i}`} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{row.date}</td>
                    <td className="px-4 py-3 text-xs font-bold text-white whitespace-nowrap">{row.symbol}</td>
                    <td className="px-4 py-3 text-xs text-center">
                      <span className={`inline-flex items-center gap-1 font-bold ${
                        row.direction === "UP" ? "text-[#00ff88]" : "text-[#ff3366]"
                      }`}>
                        {row.direction === "UP" ? (
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                          </svg>
                        ) : (
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                          </svg>
                        )}
                        {row.direction}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-right text-slate-300 tabular-nums whitespace-nowrap">
                      ${formatPrice(row.entryPrice)}
                    </td>
                    <td className="px-4 py-3 text-xs text-right text-slate-300 tabular-nums whitespace-nowrap">
                      ${formatPrice(row.exitPrice)}
                    </td>
                    <td className="px-4 py-3 text-xs text-right text-slate-300 tabular-nums whitespace-nowrap">
                      {row.amount.toLocaleString()} <span className="text-slate-400">u2c</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        row.result === "Won"
                          ? "bg-[#00ff88]/10 text-[#00ff88]"
                          : "bg-[#ff3366]/10 text-[#ff3366]"
                      }`}>
                        {row.result.toUpperCase()}
                      </span>
                    </td>
                    <td className={`px-4 py-3 text-xs text-right tabular-nums font-bold whitespace-nowrap ${
                      row.result === "Won" ? "text-[#00ff88]" : "text-slate-400"
                    }`}>
                      {row.payout > 0 ? `+${row.payout.toLocaleString()}` : "0"} <span className="text-slate-400 font-normal">u2c</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between mt-6">
          <p className="text-xs text-slate-500">
            Showing {((page - 1) * ITEMS_PER_PAGE) + 1}-{Math.min(page * ITEMS_PER_PAGE, filtered.length)} of {filtered.length} predictions
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-white/[0.06] bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-slate-300 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${
                  page === p
                    ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/25"
                    : "border border-white/[0.06] bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-slate-300"
                }`}
              >
                {p}
              </button>
            ))}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-white/[0.06] bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-slate-300 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-12 rounded-xl bg-[#ffaa00]/5 border border-[#ffaa00]/10 p-4 text-center">
          <p className="text-xs text-[#ffaa00]/70">
            u2Coin is a virtual currency for educational purposes only. No real money is involved in predictions. Past results do not guarantee future performance.
          </p>
        </div>
      </section>
    </main>
  );
}
