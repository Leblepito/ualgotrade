"use client";

import { useState, useMemo } from "react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type TabKey = "season" | "alltime" | "mystats";

interface RankEntry {
  rank: number;
  name: string;
  breed: string;
  elo: number;
  wins: number;
  losses: number;
  tier: TierKey;
  rankChange: "up" | "down" | "same";
  isCurrentUser?: boolean;
}

interface RecentMatch {
  opponent: string;
  result: "win" | "loss";
  eloChange: number;
}

type TierKey = "bronze" | "silver" | "gold" | "platinum" | "diamond" | "champion";

interface TierInfo {
  label: string;
  color: string;
  bg: string;
  border: string;
  emoji: string;
  minElo: number;
}

interface RankingBoardProps {
  onClose: () => void;
}

/* ------------------------------------------------------------------ */
/*  Tier system                                                        */
/* ------------------------------------------------------------------ */

const TIERS: Record<TierKey, TierInfo> = {
  bronze:   { label: "Bronze",   color: "text-amber-700",   bg: "bg-amber-900/20",   border: "border-amber-700/30",   emoji: "\uD83E\uDD49", minElo: 0 },
  silver:   { label: "Silver",   color: "text-slate-300",   bg: "bg-slate-600/20",   border: "border-slate-400/30",   emoji: "\uD83E\uDD48", minElo: 1200 },
  gold:     { label: "Gold",     color: "text-yellow-400",  bg: "bg-yellow-600/20",  border: "border-yellow-500/30",  emoji: "\uD83E\uDD47", minElo: 1400 },
  platinum: { label: "Platinum", color: "text-emerald-300", bg: "bg-emerald-700/20", border: "border-emerald-400/30", emoji: "\uD83D\uDC8E", minElo: 1600 },
  diamond:  { label: "Diamond",  color: "text-cyan-300",    bg: "bg-cyan-700/20",    border: "border-cyan-400/30",    emoji: "\uD83D\uDC8E", minElo: 1800 },
  champion: { label: "Champion", color: "text-red-400",     bg: "bg-red-700/20",     border: "border-red-400/30",     emoji: "\uD83D\uDC51", minElo: 2000 },
};

const TIER_ORDER: TierKey[] = ["bronze", "silver", "gold", "platinum", "diamond", "champion"];

function _getTierForElo(elo: number): TierKey {
  if (elo >= 2000) return "champion";
  if (elo >= 1800) return "diamond";
  if (elo >= 1600) return "platinum";
  if (elo >= 1400) return "gold";
  if (elo >= 1200) return "silver";
  return "bronze";
}

/* ------------------------------------------------------------------ */
/*  Mock data                                                          */
/* ------------------------------------------------------------------ */

const MOCK_RANKINGS: RankEntry[] = [
  { rank: 1,  name: "DragonFury",    breed: "\uD83D\uDC09", elo: 2180, wins: 342, losses: 58,  tier: "champion", rankChange: "same" },
  { rank: 2,  name: "PhoenixKing",   breed: "\uD83D\uDC26\u200D\uD83D\uDD25", elo: 2090, wins: 298, losses: 72,  tier: "champion", rankChange: "up" },
  { rank: 3,  name: "IronBeak",      breed: "\u2694\uFE0F", elo: 1980, wins: 264, losses: 86,  tier: "diamond",  rankChange: "down" },
  { rank: 4,  name: "StormFeather",  breed: "\u26A1", elo: 1920, wins: 231, losses: 99,  tier: "diamond",  rankChange: "up" },
  { rank: 5,  name: "GoldenSpur",    breed: "\uD83C\uDF1F", elo: 1870, wins: 210, losses: 110, tier: "diamond",  rankChange: "same" },
  { rank: 6,  name: "CrimsonBeak",   breed: "\uD83D\uDD34", elo: 1810, wins: 195, losses: 125, tier: "diamond",  rankChange: "up" },
  { rank: 7,  name: "NightWing",     breed: "\uD83C\uDF19", elo: 1750, wins: 180, losses: 130, tier: "platinum", rankChange: "down" },
  { rank: 8,  name: "ShadowClaw",    breed: "\uD83D\uDC13", elo: 1690, wins: 175, losses: 145, tier: "platinum", rankChange: "same", isCurrentUser: true },
  { rank: 9,  name: "BlazeTalon",    breed: "\uD83D\uDD25", elo: 1640, wins: 160, losses: 150, tier: "platinum", rankChange: "up" },
  { rank: 10, name: "ThunderClaw",   breed: "\u26A1", elo: 1590, wins: 155, losses: 155, tier: "gold",     rankChange: "down" },
  { rank: 11, name: "FrostWing",     breed: "\u2744\uFE0F", elo: 1540, wins: 148, losses: 162, tier: "gold",     rankChange: "same" },
  { rank: 12, name: "VenomStrike",   breed: "\uD83D\uDC0D", elo: 1500, wins: 140, losses: 170, tier: "gold",     rankChange: "up" },
  { rank: 13, name: "SilverSpur",    breed: "\uD83C\uDF15", elo: 1460, wins: 132, losses: 178, tier: "gold",     rankChange: "down" },
  { rank: 14, name: "WindRider",     breed: "\uD83C\uDF2C\uFE0F", elo: 1420, wins: 125, losses: 185, tier: "gold",     rankChange: "same" },
  { rank: 15, name: "RubyTalon",     breed: "\uD83D\uDC8E", elo: 1380, wins: 118, losses: 192, tier: "silver",   rankChange: "up" },
  { rank: 16, name: "DarkFeather",   breed: "\uD83E\uDD89", elo: 1340, wins: 110, losses: 200, tier: "silver",   rankChange: "down" },
  { rank: 17, name: "AcidBeak",      breed: "\u2622\uFE0F", elo: 1300, wins: 104, losses: 206, tier: "silver",   rankChange: "same" },
  { rank: 18, name: "EmberWing",     breed: "\uD83D\uDD25", elo: 1260, wins: 98,  losses: 212, tier: "silver",   rankChange: "up" },
  { rank: 19, name: "StoneClaw",     breed: "\uD83E\uDEA8", elo: 1220, wins: 92,  losses: 218, tier: "silver",   rankChange: "down" },
  { rank: 20, name: "RookieRoo",     breed: "\uD83D\uDC23", elo: 1180, wins: 85,  losses: 225, tier: "bronze",   rankChange: "same" },
];

const MOCK_RECENT_MATCHES: RecentMatch[] = [
  { opponent: "BlazeTalon",   result: "win",  eloChange: 18 },
  { opponent: "NightWing",    result: "loss", eloChange: -22 },
  { opponent: "VenomStrike",  result: "win",  eloChange: 15 },
  { opponent: "FrostWing",    result: "win",  eloChange: 16 },
  { opponent: "GoldenSpur",   result: "loss", eloChange: -12 },
  { opponent: "ThunderClaw",  result: "win",  eloChange: 14 },
  { opponent: "CrimsonBeak",  result: "loss", eloChange: -20 },
  { opponent: "SilverSpur",   result: "win",  eloChange: 13 },
  { opponent: "WindRider",    result: "win",  eloChange: 17 },
  { opponent: "DarkFeather",  result: "win",  eloChange: 12 },
];

const TIER_DISTRIBUTION: Record<TierKey, number> = {
  bronze: 35,
  silver: 28,
  gold: 18,
  platinum: 11,
  diamond: 6,
  champion: 2,
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function RankingBoard({ onClose }: RankingBoardProps) {
  const [tab, setTab] = useState<TabKey>("season");

  const currentUser = useMemo(
    () => MOCK_RANKINGS.find((e) => e.isCurrentUser) ?? MOCK_RANKINGS[7],
    [],
  );

  const winRate = Math.round((currentUser.wins / (currentUser.wins + currentUser.losses)) * 100);
  const currentTier = TIERS[currentUser.tier];
  const nextTierKey = TIER_ORDER[TIER_ORDER.indexOf(currentUser.tier) + 1] as TierKey | undefined;
  const nextTier = nextTierKey ? TIERS[nextTierKey] : null;
  const tierProgress = nextTier
    ? Math.round(((currentUser.elo - currentTier.minElo) / (nextTier.minElo - currentTier.minElo)) * 100)
    : 100;

  /* ---------------------------------------------------------------- */
  /*  Tabs                                                             */
  /* ---------------------------------------------------------------- */

  const tabs: { key: TabKey; label: string }[] = [
    { key: "season", label: "Season Ranking" },
    { key: "alltime", label: "All-Time" },
    { key: "mystats", label: "My Stats" },
  ];

  /* ---------------------------------------------------------------- */
  /*  Podium                                                           */
  /* ---------------------------------------------------------------- */

  const renderPodium = () => {
    const top3 = MOCK_RANKINGS.slice(0, 3);
    const podiumOrder = [top3[1], top3[0], top3[2]]; // 2nd, 1st, 3rd
    const podiumSizes = ["h-28", "h-36", "h-24"];
    const podiumColors = [
      "from-slate-400/20 to-slate-500/10 border-slate-400/30",
      "from-yellow-500/20 to-amber-500/10 border-yellow-500/30",
      "from-amber-700/20 to-amber-800/10 border-amber-700/30",
    ];
    const medals = ["\uD83E\uDD48", "\uD83E\uDD47", "\uD83E\uDD49"];

    return (
      <div className="flex items-end justify-center gap-3 pt-4 pb-2">
        {podiumOrder.map((entry, i) => (
          <div key={entry.rank} className="flex flex-col items-center gap-2">
            {/* Player info */}
            <span className="text-2xl">{entry.breed}</span>
            <p className="text-white font-bold text-sm">{entry.name}</p>
            <p className="text-yellow-400 text-xs font-semibold">ELO {entry.elo}</p>
            <p className="text-slate-500 text-xs">{entry.wins}W / {entry.losses}L</p>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${TIERS[entry.tier].bg} ${TIERS[entry.tier].color} border ${TIERS[entry.tier].border}`}>
              {TIERS[entry.tier].emoji} {TIERS[entry.tier].label}
            </span>

            {/* Podium block */}
            <div
              className={`w-24 ${podiumSizes[i]} rounded-t-xl bg-gradient-to-t ${podiumColors[i]} border border-b-0 flex items-start justify-center pt-2`}
            >
              <span className="text-2xl">{medals[i]}</span>
            </div>
          </div>
        ))}
      </div>
    );
  };

  /* ---------------------------------------------------------------- */
  /*  Ranking table                                                    */
  /* ---------------------------------------------------------------- */

  const renderTable = () => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-white/[0.06]">
            <th className="py-2 px-2 text-left">#</th>
            <th className="py-2 px-2 text-left">Player</th>
            <th className="py-2 px-2 text-left">Breed</th>
            <th className="py-2 px-2 text-right">ELO</th>
            <th className="py-2 px-2 text-right">W/L</th>
            <th className="py-2 px-2 text-right">Win%</th>
            <th className="py-2 px-2 text-center">Tier</th>
          </tr>
        </thead>
        <tbody>
          {MOCK_RANKINGS.slice(3).map((entry) => {
            const wr = Math.round((entry.wins / (entry.wins + entry.losses)) * 100);
            const tier = TIERS[entry.tier];
            const changeIcon =
              entry.rankChange === "up"
                ? "\u25B2"
                : entry.rankChange === "down"
                  ? "\u25BC"
                  : "\u25CF";
            const changeColor =
              entry.rankChange === "up"
                ? "text-emerald-400"
                : entry.rankChange === "down"
                  ? "text-red-400"
                  : "text-slate-400";

            return (
              <tr
                key={entry.rank}
                className={`border-b border-white/[0.03] transition-colors ${
                  entry.isCurrentUser
                    ? "bg-cyan-500/[0.06] border-l-2 border-l-cyan-400"
                    : "hover:bg-white/[0.02]"
                }`}
              >
                <td className="py-2.5 px-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] ${changeColor}`}>{changeIcon}</span>
                    <span className={`font-medium ${entry.isCurrentUser ? "text-cyan-400" : "text-slate-400"}`}>
                      {entry.rank}
                    </span>
                  </div>
                </td>
                <td className={`py-2.5 px-2 font-medium ${entry.isCurrentUser ? "text-cyan-300" : "text-white"}`}>
                  {entry.name}
                  {entry.isCurrentUser && (
                    <span className="ml-1.5 text-[10px] text-cyan-500 font-normal">(you)</span>
                  )}
                </td>
                <td className="py-2.5 px-2">{entry.breed}</td>
                <td className="py-2.5 px-2 text-right text-yellow-400 font-semibold">{entry.elo}</td>
                <td className="py-2.5 px-2 text-right text-slate-400">
                  <span className="text-emerald-400">{entry.wins}</span>
                  <span className="text-slate-400">/</span>
                  <span className="text-red-400">{entry.losses}</span>
                </td>
                <td className="py-2.5 px-2 text-right text-slate-300">{wr}%</td>
                <td className="py-2.5 px-2 text-center">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${tier.bg} ${tier.color} border ${tier.border}`}>
                    {tier.emoji} {tier.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  /* ---------------------------------------------------------------- */
  /*  My Stats tab                                                     */
  /* ---------------------------------------------------------------- */

  const winStreak = 3;
  const bestStreak = 8;
  const totalMatches = currentUser.wins + currentUser.losses;

  const renderMyStats = () => (
    <div className="space-y-6">
      {/* Big stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Current ELO", value: currentUser.elo.toString(), color: "text-yellow-400" },
          { label: "Rank", value: `#${currentUser.rank}`, color: "text-cyan-400" },
          { label: "Win Rate", value: `${winRate}%`, color: winRate >= 50 ? "text-emerald-400" : "text-red-400" },
          { label: "Total Matches", value: totalMatches.toString(), color: "text-white" },
          { label: "Win Streak", value: winStreak.toString(), color: "text-emerald-400" },
          { label: "Best Streak", value: bestStreak.toString(), color: "text-yellow-400" },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 text-center"
          >
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-slate-500 text-xs mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Rank progress */}
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`text-sm font-semibold ${currentTier.color}`}>
              {currentTier.emoji} {currentTier.label}
            </span>
          </div>
          {nextTier && (
            <div className="flex items-center gap-2">
              <span className={`text-sm font-semibold ${nextTier.color}`}>
                {nextTier.emoji} {nextTier.label}
              </span>
            </div>
          )}
        </div>
        <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all"
            style={{ width: `${Math.min(tierProgress, 100)}%` }}
          />
        </div>
        <p className="text-center text-slate-500 text-xs">
          {nextTier
            ? `${nextTier.minElo - currentUser.elo} ELO to ${nextTier.label}`
            : "Max tier reached!"}
        </p>
      </div>

      {/* Tier distribution */}
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 space-y-3">
        <h3 className="text-white font-bold text-sm">Tier Distribution</h3>
        <div className="space-y-2">
          {TIER_ORDER.map((tk) => {
            const ti = TIERS[tk];
            const pct = TIER_DISTRIBUTION[tk];
            const isUserTier = tk === currentUser.tier;
            return (
              <div key={tk} className="flex items-center gap-2">
                <span className={`w-20 text-xs font-medium ${ti.color}`}>
                  {ti.emoji} {ti.label}
                </span>
                <div className="flex-1 h-3 bg-white/[0.04] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${isUserTier ? "bg-cyan-500" : "bg-white/10"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-slate-500 text-xs w-8 text-right">{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent matches */}
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 space-y-3">
        <h3 className="text-white font-bold text-sm">Recent Matches</h3>
        <div className="space-y-1">
          {MOCK_RECENT_MATCHES.map((m, i) => (
            <div
              key={i}
              className={`flex items-center justify-between py-2 px-3 rounded-lg ${
                m.result === "win" ? "bg-emerald-500/[0.04]" : "bg-red-500/[0.04]"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`text-xs font-bold w-6 text-center ${
                    m.result === "win" ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {m.result === "win" ? "W" : "L"}
                </span>
                <span className="text-white text-sm">vs {m.opponent}</span>
              </div>
              <span
                className={`text-sm font-semibold ${
                  m.eloChange > 0 ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {m.eloChange > 0 ? "+" : ""}{m.eloChange}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  /* ---------------------------------------------------------------- */
  /*  Main render                                                      */
  /* ---------------------------------------------------------------- */

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#0a0a0f] border border-white/[0.08] rounded-xl shadow-2xl shadow-black/60">
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-30 w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
        >
          {"\u2715"}
        </button>

        <div className="p-6 space-y-6">
          {/* Header */}
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-extrabold bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-500 bg-clip-text text-transparent">
              Arena Rankings
            </h1>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
              Season 1
            </span>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 bg-white/[0.03] rounded-xl p-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                  tab === t.key
                    ? "bg-white/[0.08] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Content */}
          {(tab === "season" || tab === "alltime") && (
            <>
              {renderPodium()}
              {renderTable()}
            </>
          )}
          {tab === "mystats" && renderMyStats()}
        </div>
      </div>
    </div>
  );
}
