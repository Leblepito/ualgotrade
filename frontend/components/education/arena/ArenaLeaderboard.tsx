"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";

interface LeaderboardEntry {
  rank: number;
  username: string;
  totalBets: number;
  wins: number;
  netProfit: number;
  winRate: number;
}

const SAMPLE_DATA: LeaderboardEntry[] = [
  { rank: 1, username: "CryptoWizard", totalBets: 142, wins: 89, netProfit: 4520, winRate: 62.7 },
  { rank: 2, username: "MoonTrader", totalBets: 98, wins: 58, netProfit: 3210, winRate: 59.2 },
  { rank: 3, username: "AlphaHunter", totalBets: 76, wins: 48, netProfit: 2890, winRate: 63.2 },
  { rank: 4, username: "DiamondHands", totalBets: 120, wins: 65, netProfit: 1750, winRate: 54.2 },
  { rank: 5, username: "WaveRider", totalBets: 55, wins: 32, netProfit: 1200, winRate: 58.2 },
];

type Period = "week" | "month";

export default function ArenaLeaderboard() {
  const [period, setPeriod] = useState<Period>("week");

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

      <div className="divide-y divide-white/[0.04]">
        {SAMPLE_DATA.map((entry) => (
          <div key={entry.rank} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors">
            <div className="w-6 text-center shrink-0">
              {entry.rank <= 3 ? (
                <Trophy className={`w-4 h-4 mx-auto ${entry.rank === 1 ? "text-yellow-400" : entry.rank === 2 ? "text-slate-300" : "text-amber-600"}`} strokeWidth={1.5} />
              ) : (
                <span className="text-xs font-bold text-slate-600">#{entry.rank}</span>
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
    </div>
  );
}
