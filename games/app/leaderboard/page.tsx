"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";

type TimeFilter = "weekly" | "monthly" | "alltime";
type LeaderEntry = {
  rank: number;
  userId: string;
  displayName: string;
  totalWins: number;
  totalBets: number;
  winRate: number;
  netProfit: number;
};

type LeaderboardData = {
  entries: LeaderEntry[];
  page: number;
  size: number;
  hasMore: boolean;
  myRank?: number;
};

const PAGE_SIZE = 20;

const MOCK_NAMES = [
  "CryptoWolf", "TradeHunter", "BullishBear", "MoonShot",
  "DiamondHands", "SwingKing", "FibMaster", "RSIGuru",
  "WaveRider", "OrderBlocker", "SmartMoney", "TrendSurfer",
  "CandleKing", "VolatilityPro", "AlphaScout", "RiskGuard",
];

function getMockLeaderboard(page: number, size: number): LeaderboardData {
  if (page > 1) return { entries: [], page, size, hasMore: false };
  const entries: LeaderEntry[] = MOCK_NAMES.map((name, i) => ({
    rank: i + 1,
    userId: `mock_${i}`,
    displayName: name,
    totalWins: 50 - i * 3 + Math.floor(i * 1.5),
    totalBets: 80 - i * 2,
    winRate: Math.max(30, 75 - i * 3),
    netProfit: Math.max(-500, 5000 - i * 400),
  }));
  return { entries, page, size, hasMore: false, myRank: undefined };
}

async function fetchLeaderboard(period: TimeFilter, page: number, size: number): Promise<LeaderboardData> {
  const token = getAccessToken();
  const res = await fetch(`${apiBaseUrl()}/api/leaderboard?period=${period}&page=${page}&size=${size}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    // Backend endpoint may not exist yet — return mock data
    return getMockLeaderboard(page, size);
  }
  return res.json();
}

export default function LeaderboardPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet } = useCoinBalance();

  const [period, setPeriod] = useState<TimeFilter>("weekly");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const account = await getMe();
        setMe(account);
      } catch {
        setMe(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const loadData = useCallback(async (p: TimeFilter, pg: number) => {
    setFetching(true);
    try {
      const result = await fetchLeaderboard(p, pg, PAGE_SIZE);
      setData(result);
    } catch {
      setData({ entries: [], page: pg, size: PAGE_SIZE, hasMore: false });
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    loadData(period, page);
  }, [period, page, loadData]);

  const handlePeriodChange = (p: TimeFilter) => {
    setPeriod(p);
    setPage(1);
  };

  const handleSignOut = async () => {
    await signOut();
    setMe(null);
  };

  const userLabel = me?.displayName || me?.email || null;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />

      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          {/* Header */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">
              &larr; Back to Games
            </Link>
            <p className="text-xs uppercase tracking-[0.2em] text-yellow-400/80 mb-2">Rankings</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
              Leader<span className="text-gradient">board</span>
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Top traders ranked by win rate and net profit (u2Coin — sanal para). Compete for the top spot.
            </p>
          </section>

          {/* My Rank */}
          {data?.myRank && (
            <section className="glass-card rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-sm font-bold text-white">
                  #{data.myRank}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Your Ranking</p>
                  <p className="text-xs text-slate-400">{period === "weekly" ? "This Week" : period === "monthly" ? "This Month" : "All Time"}</p>
                </div>
              </div>
            </section>
          )}

          {/* Time Filters */}
          <div className="flex gap-1 p-1 rounded-xl bg-white/[0.02] border border-white/5 w-fit">
            {([
              { value: "weekly" as TimeFilter, label: "Weekly" },
              { value: "monthly" as TimeFilter, label: "Monthly" },
              { value: "alltime" as TimeFilter, label: "All Time" },
            ]).map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => handlePeriodChange(f.value)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  period === f.value
                    ? "bg-cyan-500/20 text-cyan-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Table */}
          <section className="glass-panel rounded-2xl overflow-hidden" role="table" aria-label="Leaderboard rankings">
            <div className="overflow-x-auto">
            {/* Header row */}
            <div className="grid grid-cols-[48px_1fr_60px_60px_60px_80px] sm:grid-cols-[60px_1fr_80px_80px_80px_100px] gap-2 px-3 sm:px-4 py-3 border-b border-white/5 text-xs text-slate-500 font-semibold uppercase tracking-wide min-w-[420px]" role="row">
              <span role="columnheader">Rank</span>
              <span role="columnheader">Trader</span>
              <span role="columnheader" className="text-right">Wins</span>
              <span role="columnheader" className="text-right">Bets</span>
              <span role="columnheader" className="text-right">Win %</span>
              <span role="columnheader" className="text-right">Net P&L</span>
            </div>

            {fetching ? (
              <div className="px-4 py-8 text-center text-slate-400 text-sm">Loading...</div>
            ) : !data || data.entries.length === 0 ? (
              <div className="px-4 py-8 text-center text-slate-400 text-sm">
                No ranking data yet. Start playing to appear on the leaderboard!
              </div>
            ) : (
              <div className="divide-y divide-white/[0.03]">
                {data.entries.map((entry) => {
                  const isMe = me?.userId === entry.userId;
                  const rankBg =
                    entry.rank === 1 ? "bg-yellow-500/10" :
                    entry.rank === 2 ? "bg-slate-400/10" :
                    entry.rank === 3 ? "bg-amber-700/10" : "";
                  const rankColor =
                    entry.rank === 1 ? "text-yellow-300" :
                    entry.rank === 2 ? "text-slate-300" :
                    entry.rank === 3 ? "text-amber-400" : "text-slate-400";

                  return (
                    <div
                      key={entry.userId}
                      className={`grid grid-cols-[48px_1fr_60px_60px_60px_80px] sm:grid-cols-[60px_1fr_80px_80px_80px_100px] gap-2 px-3 sm:px-4 py-3 items-center min-w-[420px] ${rankBg} ${isMe ? "border-l-2 border-cyan-400" : ""}`}
                    >
                      <span className={`text-sm font-bold tabular-nums ${rankColor}`}>
                        #{entry.rank}
                      </span>
                      <span className={`text-sm truncate ${isMe ? "text-cyan-300 font-semibold" : "text-white"}`}>
                        {entry.displayName || `Trader ${entry.userId.slice(0, 6)}`}
                        {isMe && <span className="text-[10px] text-cyan-400/60 ml-1">(You)</span>}
                      </span>
                      <span className="text-sm text-emerald-300 tabular-nums text-right">{entry.totalWins}</span>
                      <span className="text-sm text-slate-300 tabular-nums text-right">{entry.totalBets}</span>
                      <span className={`text-sm font-semibold tabular-nums text-right ${entry.winRate >= 50 ? "text-emerald-300" : "text-rose-300"}`}>
                        {entry.winRate}%
                      </span>
                      <span className={`text-sm font-semibold tabular-nums text-right ${entry.netProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                        {entry.netProfit >= 0 ? "+" : ""}{entry.netProfit.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            </div>{/* close overflow-x-auto */}

            {/* Pagination */}
            {data && (data.hasMore || page > 1) && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  &larr; Previous
                </button>
                <span className="text-xs text-slate-500">Page {page}</span>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={!data.hasMore}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
