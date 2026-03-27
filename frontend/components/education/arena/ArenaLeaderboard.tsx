"use client";

import { useState, useEffect } from "react";
import { Trophy } from "lucide-react";
import { fetcher } from "@/lib/fetcher";

interface LeaderboardEntry {
  rank: number;
  username: string;
  totalBets: number;
  wins: number;
  netProfit: number;
  winRate: number;
}

type Period = "week" | "month";

export default function ArenaLeaderboard() {
  const [period, setPeriod] = useState<Period>("week");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    fetcher<LeaderboardEntry[]>(`/api/education/leaderboard?period=${period}&limit=10`)
      .then((data) => setEntries(Array.isArray(data) ? data : []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [period]);

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
        <h3 className="text-sm font-bold text-white">Leaderboard</h3>
        <div className="flex gap-1">
          {(["week", "month"] as Period[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                period === p
                  ? "bg-[#ffaa00]/10 text-[#ffaa00] border border-[#ffaa00]/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {p === "week" ? "This Week" : "This Month"}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading...</div>
      ) : entries.length === 0 ? (
        <div className="py-10 text-center">
          <Trophy className="w-6 h-6 text-slate-500 mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-sm text-slate-500">No traders on the board yet.</p>
          <p className="text-xs text-slate-400 mt-1">Be the first to earn u2coin!</p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.04]">
          {entries.map((entry) => (
            <div key={entry.rank} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors">
              <div className="w-6 text-center shrink-0">
                {entry.rank <= 3 ? (
                  <Trophy className={`w-4 h-4 mx-auto ${entry.rank === 1 ? "text-yellow-400" : entry.rank === 2 ? "text-slate-300" : "text-amber-600"}`} strokeWidth={1.5} />
                ) : (
                  <span className="text-xs font-bold text-slate-400">#{entry.rank}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-white truncate">{entry.username}</div>
                <div className="text-[10px] text-slate-500">
                  {entry.totalBets} bets | {entry.wins} wins
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className={`text-sm font-bold ${entry.netProfit >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                  {entry.netProfit >= 0 ? "+" : ""}{entry.netProfit.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-500">{entry.winRate}%</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
