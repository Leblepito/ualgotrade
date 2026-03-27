"use client";

import { useState } from "react";
import { Crown, TrendingUp, TrendingDown, Minus, Trophy } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

interface LeaderboardEntry {
  rank: number;
  previousRank: number;
  avatar: string;
  username: string;
  xp: number;
  winRate: number;
  streak: number;
  level: number;
  isCurrentUser?: boolean;
}

interface LeaderboardTableProps {
  title?: string;
  entries: LeaderboardEntry[];
  period: "daily" | "weekly" | "monthly" | "alltime";
  onPeriodChange?: (period: string) => void;
  currentUserId?: string;
}

/* ------------------------------------------------------------------ */
/*  Mock data (15 entries, #7 is current user)                         */
/* ------------------------------------------------------------------ */

export const MOCK_LEADERBOARD_ENTRIES: LeaderboardEntry[] = [
  { rank: 1, previousRank: 2, avatar: "🐺", username: "CryptoWolf",     xp: 45200, winRate: 74, streak: 21, level: 38 },
  { rank: 2, previousRank: 1, avatar: "🌙", username: "MoonTrader",     xp: 41800, winRate: 68, streak: 14, level: 35 },
  { rank: 3, previousRank: 3, avatar: "🌊", username: "ElliottMaster",  xp: 38500, winRate: 72, streak: 9,  level: 33 },
  { rank: 4, previousRank: 6, avatar: "🦁", username: "BullishKing",    xp: 34100, winRate: 61, streak: 5,  level: 29 },
  { rank: 5, previousRank: 4, avatar: "🔥", username: "FlameTrade",     xp: 30900, winRate: 58, streak: 12, level: 27 },
  { rank: 6, previousRank: 5, avatar: "⚡", username: "LightningBuy",   xp: 27300, winRate: 55, streak: 3,  level: 24 },
  { rank: 7, previousRank: 9, avatar: "🎯", username: "SniperEntry",    xp: 23600, winRate: 63, streak: 7,  level: 21, isCurrentUser: true },
  { rank: 8, previousRank: 7, avatar: "🐉", username: "DragonChart",    xp: 20100, winRate: 47, streak: 2,  level: 19 },
  { rank: 9, previousRank: 8, avatar: "🦊", username: "FoxSignals",     xp: 17400, winRate: 52, streak: 6,  level: 17 },
  { rank: 10, previousRank: 10, avatar: "🌟", username: "StarPattern",  xp: 14800, winRate: 44, streak: 1,  level: 15 },
  { rank: 11, previousRank: 13, avatar: "🔮", username: "CrystalCross",  xp: 12200, winRate: 41, streak: 4,  level: 13 },
  { rank: 12, previousRank: 11, avatar: "🐋", username: "WhaleCatcher",  xp: 9900,  winRate: 38, streak: 0,  level: 11 },
  { rank: 13, previousRank: 12, avatar: "🦅", username: "EagleEye",      xp: 7600,  winRate: 35, streak: 2,  level: 9  },
  { rank: 14, previousRank: 14, avatar: "🌀", username: "VortexFlow",    xp: 5100,  winRate: 31, streak: 0,  level: 6  },
  { rank: 15, previousRank: 15, avatar: "🐢", username: "SlowAndSteady", xp: 2400,  winRate: 28, streak: 1,  level: 3  },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

const PERIOD_LABELS: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  alltime: "All Time",
};

function formatXP(xp: number): string {
  return xp.toLocaleString("en-US");
}

function getRankChange(current: number, previous: number) {
  if (previous > current) return "up";
  if (previous < current) return "down";
  return "same";
}

function getLevelColor(level: number): string {
  if (level >= 31) return "text-purple-400 border-purple-400/30 bg-purple-400/10";
  if (level >= 21) return "text-blue-400 border-blue-400/30 bg-blue-400/10";
  if (level >= 11) return "text-[#00ff88] border-[#00ff88]/30 bg-[#00ff88]/10";
  return "text-slate-400 border-slate-400/30 bg-slate-400/10";
}

function getWinRateColor(rate: number): string {
  if (rate > 60) return "text-[#00ff88]";
  if (rate >= 40) return "text-[#ffaa00]";
  return "text-[#ff3366]";
}

function getStreakSize(streak: number): string {
  if (streak >= 14) return "text-base font-bold";
  if (streak >= 7) return "text-sm font-semibold";
  return "text-xs font-medium";
}

/* ------------------------------------------------------------------ */
/*  Podium Card                                                         */
/* ------------------------------------------------------------------ */

interface PodiumCardProps {
  entry: LeaderboardEntry;
  position: 1 | 2 | 3;
}

function PodiumCard({ entry, position }: PodiumCardProps) {
  const styles = {
    1: {
      border: "border-[#FFD700]/40",
      shadow: "shadow-[0_0_20px_rgba(255,215,0,0.15)]",
      glow: "bg-[#FFD700]/5",
      rankText: "text-[#FFD700]",
      medal: "#FFD700",
      scale: "scale-105 z-10",
      height: "pt-4 pb-6",
    },
    2: {
      border: "border-[#C0C0C0]/40",
      shadow: "shadow-[0_0_12px_rgba(192,192,192,0.10)]",
      glow: "bg-[#C0C0C0]/5",
      rankText: "text-[#C0C0C0]",
      medal: "#C0C0C0",
      scale: "z-0",
      height: "pt-3 pb-4",
    },
    3: {
      border: "border-[#CD7F32]/40",
      shadow: "shadow-[0_0_12px_rgba(205,127,50,0.10)]",
      glow: "bg-[#CD7F32]/5",
      rankText: "text-[#CD7F32]",
      medal: "#CD7F32",
      scale: "z-0",
      height: "pt-3 pb-4",
    },
  }[position];

  return (
    <div
      className={`
        flex flex-col items-center rounded-xl border ${styles.border} ${styles.shadow} ${styles.glow}
        ${styles.scale} ${styles.height} px-4 flex-1 relative transition-transform duration-200
      `}
    >
      {position === 1 && (
        <Crown
          className="absolute -top-3 w-6 h-6"
          style={{ color: styles.medal }}
          strokeWidth={1.5}
        />
      )}

      <div className="text-3xl mb-1">{entry.avatar}</div>

      <div
        className={`text-xs font-black mb-1 ${styles.rankText}`}
        aria-label={`Rank ${position}`}
      >
        #{position}
      </div>

      <div className="text-white font-semibold text-xs text-center leading-tight max-w-[80px] truncate">
        {entry.username}
      </div>

      {entry.isCurrentUser && (
        <span className="text-[9px] text-[#00f0ff] font-bold mt-0.5">(You)</span>
      )}

      <div className="mt-2 text-[10px] text-slate-400">
        <span className="font-bold text-white">{formatXP(entry.xp)}</span>
        <span className="ml-0.5">XP</span>
      </div>

      <div className={`text-[10px] font-semibold mt-0.5 ${getWinRateColor(entry.winRate)}`}>
        {entry.winRate}% WR
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                      */
/* ------------------------------------------------------------------ */

export default function LeaderboardTable({
  title = "Leaderboard",
  entries = MOCK_LEADERBOARD_ENTRIES,
  period,
  onPeriodChange,
}: LeaderboardTableProps) {
  const [activePeriod, setActivePeriod] = useState<string>(period);

  function handlePeriodClick(p: string) {
    setActivePeriod(p);
    onPeriodChange?.(p);
  }

  const top3 = entries.filter((e) => e.rank <= 3);
  const rest = entries.filter((e) => e.rank > 3);
  const currentUserEntry = entries.find((e) => e.isCurrentUser);

  // Order podium: 2, 1, 3 for visual pyramid effect
  const podiumOrder = [
    top3.find((e) => e.rank === 2),
    top3.find((e) => e.rank === 1),
    top3.find((e) => e.rank === 3),
  ].filter(Boolean) as LeaderboardEntry[];

  return (
    <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] overflow-hidden">
      {/* ---- Header ---- */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#ffaa00]" strokeWidth={1.5} />
          <h2 className="text-sm font-bold text-white">{title}</h2>
        </div>

        {/* Period tabs */}
        <div className="flex items-center gap-0.5 overflow-x-auto scrollbar-none">
          {(["daily", "weekly", "monthly", "alltime"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handlePeriodClick(p)}
              className={`
                relative px-2.5 py-1 text-[10px] font-semibold rounded-lg transition-all whitespace-nowrap
                ${activePeriod === p
                  ? "text-[#00f0ff]"
                  : "text-slate-500 hover:text-slate-300"
                }
              `}
            >
              {PERIOD_LABELS[p]}
              {activePeriod === p && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4/5 h-px bg-[#00f0ff] rounded-full" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ---- Podium (top 3) ---- */}
      {podiumOrder.length > 0 && (
        <div className="px-4 pt-6 pb-4 border-b border-white/[0.06]">
          <div className="flex items-end gap-2 justify-center">
            {podiumOrder.map((entry) => (
              <PodiumCard
                key={entry.rank}
                entry={entry}
                position={entry.rank as 1 | 2 | 3}
              />
            ))}
          </div>
        </div>
      )}

      {/* ---- Table (rank 4+) ---- */}
      {rest.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px]">
            <thead>
              <tr className="border-b border-white/[0.06]">
                <th className="text-left text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-4 py-2 w-14">
                  Rank
                </th>
                <th className="text-left text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-2 py-2">
                  Player
                </th>
                <th className="text-right text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-2 py-2">
                  XP
                </th>
                <th className="text-right text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-2 py-2 hidden sm:table-cell">
                  Win Rate
                </th>
                <th className="text-right text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-2 py-2">
                  Streak
                </th>
                <th className="text-right text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-4 py-2 hidden sm:table-cell">
                  Level
                </th>
              </tr>
            </thead>
            <tbody>
              {rest.map((entry) => {
                const rankChange = getRankChange(entry.rank, entry.previousRank);
                const isMe = entry.isCurrentUser === true;

                return (
                  <tr
                    key={entry.rank}
                    className={`
                      group relative border-b border-white/[0.03] last:border-0 transition-colors
                      hover:bg-white/[0.03]
                      ${isMe ? "bg-[#00f0ff]/[0.04] sticky bottom-0" : ""}
                    `}
                  >
                    {/* Left cyan border for current user */}
                    {isMe && (
                      <td
                        aria-hidden="true"
                        className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#00f0ff] rounded-r"
                      />
                    )}

                    {/* Rank */}
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-300 tabular-nums w-5 text-right">
                          {entry.rank}
                        </span>
                        {rankChange === "up" && (
                          <TrendingUp
                            className="w-3 h-3 text-[#00ff88] shrink-0"
                            strokeWidth={2}
                          />
                        )}
                        {rankChange === "down" && (
                          <TrendingDown
                            className="w-3 h-3 text-[#ff3366] shrink-0"
                            strokeWidth={2}
                          />
                        )}
                        {rankChange === "same" && (
                          <Minus
                            className="w-3 h-3 text-slate-400 shrink-0"
                            strokeWidth={2}
                          />
                        )}
                      </div>
                    </td>

                    {/* Player */}
                    <td className="px-2 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base leading-none shrink-0">{entry.avatar}</span>
                        <span
                          className={`text-xs font-semibold truncate max-w-[120px] ${
                            isMe ? "text-[#00f0ff]" : "text-white"
                          }`}
                        >
                          {entry.username}
                        </span>
                        {isMe && (
                          <span className="text-[9px] font-bold text-[#00f0ff] bg-[#00f0ff]/10 border border-[#00f0ff]/20 rounded-full px-1.5 py-0.5 shrink-0">
                            You
                          </span>
                        )}
                      </div>
                    </td>

                    {/* XP */}
                    <td className="px-2 py-2.5 text-right">
                      <span className="text-xs font-bold text-white tabular-nums">
                        {formatXP(entry.xp)}
                      </span>
                    </td>

                    {/* Win Rate — hidden on mobile */}
                    <td className="px-2 py-2.5 text-right hidden sm:table-cell">
                      <span className={`text-xs font-semibold tabular-nums ${getWinRateColor(entry.winRate)}`}>
                        {entry.winRate}%
                      </span>
                    </td>

                    {/* Streak */}
                    <td className="px-2 py-2.5 text-right">
                      {entry.streak > 0 ? (
                        <span className={`tabular-nums ${getStreakSize(entry.streak)} text-orange-400`}>
                          🔥{entry.streak}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>

                    {/* Level — hidden on mobile */}
                    <td className="px-4 py-2.5 text-right hidden sm:table-cell">
                      <span
                        className={`
                          inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-md border tabular-nums
                          ${getLevelColor(entry.level)}
                        `}
                      >
                        Lv.{entry.level}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ---- Sticky current user footer (shown when scrolled out of view on small screens) ---- */}
      {currentUserEntry && currentUserEntry.rank > 3 && (
        <div className="sm:hidden border-t border-white/[0.06] bg-[#00f0ff]/[0.04] px-4 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold text-slate-400 tabular-nums">
                #{currentUserEntry.rank}
              </span>
              <span className="text-base">{currentUserEntry.avatar}</span>
              <span className="text-xs font-semibold text-[#00f0ff] truncate">
                {currentUserEntry.username}
              </span>
              <span className="text-[9px] font-bold text-[#00f0ff] bg-[#00f0ff]/10 border border-[#00f0ff]/20 rounded-full px-1.5 py-0.5 shrink-0">
                You
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-bold text-white tabular-nums">
                {formatXP(currentUserEntry.xp)} XP
              </span>
              {currentUserEntry.streak > 0 && (
                <span className="text-xs font-semibold text-orange-400">
                  🔥{currentUserEntry.streak}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
