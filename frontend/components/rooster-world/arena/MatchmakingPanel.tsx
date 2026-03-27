"use client";

import { useState, useEffect, useCallback } from "react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type ArenaMode = "quick" | "ranked" | "tournament" | "challenge" | "spectate";

interface Opponent {
  name: string;
  breed: string;
  level: number;
  elo: number;
  rank: string;
}

interface Tournament {
  id: string;
  name: string;
  bracketSize: number;
  entryFee: number;
  prizePool: number;
  joined: number;
  maxPlayers: number;
  startsIn: string;
}

interface MatchmakingPanelProps {
  playerElo: number;
  playerLevel: number;
  playerGold: number;
  onStartMatch: (mode: "quick" | "ranked", opponent: object) => void;
  onJoinTournament: (tournamentId: string) => void;
  onClose: () => void;
}

/* ------------------------------------------------------------------ */
/*  Mock data                                                          */
/* ------------------------------------------------------------------ */

const MOCK_OPPONENTS: Opponent[] = [
  { name: "ShadowClaw", breed: "\uD83D\uDC13", level: 22, elo: 1480, rank: "Gold" },
  { name: "BlazeTalon", breed: "\uD83D\uDD25", level: 18, elo: 1320, rank: "Silver" },
  { name: "IronBeak", breed: "\u2694\uFE0F", level: 30, elo: 1650, rank: "Platinum" },
];

const MOCK_TOURNAMENTS: Tournament[] = [
  {
    id: "daily-rumble",
    name: "Daily Rumble",
    bracketSize: 8,
    entryFee: 50,
    prizePool: 400,
    joined: 6,
    maxPlayers: 8,
    startsIn: "12m",
  },
  {
    id: "weekly-championship",
    name: "Weekly Championship",
    bracketSize: 16,
    entryFee: 100,
    prizePool: 1600,
    joined: 12,
    maxPlayers: 16,
    startsIn: "2h 34m",
  },
  {
    id: "grand-phoenix-cup",
    name: "Grand Phoenix Cup",
    bracketSize: 32,
    entryFee: 200,
    prizePool: 6400,
    joined: 24,
    maxPlayers: 32,
    startsIn: "1d 6h",
  },
];

const MOCK_LIVE_MATCHES = [
  { id: "m1", p1: "StormFeather", p2: "NightTalon", viewers: 42 },
  { id: "m2", p1: "GoldenWing", p2: "CrimsonBeak", viewers: 128 },
  { id: "m3", p1: "ThunderClaw", p2: "SilverSpur", viewers: 17 },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function getRankBadge(elo: number): { label: string; color: string } {
  if (elo >= 2000) return { label: "Champion", color: "text-red-400" };
  if (elo >= 1800) return { label: "Diamond", color: "text-cyan-300" };
  if (elo >= 1600) return { label: "Platinum", color: "text-emerald-300" };
  if (elo >= 1400) return { label: "Gold", color: "text-yellow-400" };
  if (elo >= 1200) return { label: "Silver", color: "text-slate-300" };
  return { label: "Bronze", color: "text-amber-600" };
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function MatchmakingPanel({
  playerElo,
  playerLevel,
  playerGold,
  onStartMatch,
  onJoinTournament,
  onClose,
}: MatchmakingPanelProps) {
  const [selectedMode, setSelectedMode] = useState<ArenaMode | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchTime, setSearchTime] = useState(0);
  const [opponentFound, setOpponentFound] = useState<Opponent | null>(null);
  const [challengeName, setChallengeName] = useState("");
  const [joinedTournaments, setJoinedTournaments] = useState<Set<string>>(new Set());

  const rank = getRankBadge(playerElo);

  /* Search timer + fake opponent find */
  useEffect(() => {
    if (!searching) return;
    const interval = setInterval(() => setSearchTime((t) => t + 1), 1000);
    const timeout = setTimeout(() => {
      setSearching(false);
      const opp = MOCK_OPPONENTS[Math.floor(Math.random() * MOCK_OPPONENTS.length)];
      setOpponentFound(opp);
    }, 3000);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [searching]);

  const eloRange = searchTime < 1 ? 100 : searchTime < 2 ? 200 : 500;

  const startSearch = useCallback((mode: "quick" | "ranked") => {
    setSelectedMode(mode);
    setSearching(true);
    setSearchTime(0);
    setOpponentFound(null);
  }, []);

  const cancelSearch = useCallback(() => {
    setSearching(false);
    setOpponentFound(null);
    setSelectedMode(null);
    setSearchTime(0);
  }, []);

  const handleJoinTournament = useCallback(
    (tid: string) => {
      setJoinedTournaments((prev) => new Set(prev).add(tid));
      onJoinTournament(tid);
    },
    [onJoinTournament],
  );

  /* ---------------------------------------------------------------- */
  /*  Mode cards config                                                */
  /* ---------------------------------------------------------------- */

  const modes: {
    key: ArenaMode;
    icon: string;
    title: string;
    desc: string;
    accent: string;
    border: string;
  }[] = [
    {
      key: "quick",
      icon: "\u2694\uFE0F",
      title: "Quick Match",
      desc: "Casual 1v1. No ELO change.",
      accent: "text-cyan-400",
      border: "border-cyan-500/30 hover:border-cyan-400/60",
    },
    {
      key: "ranked",
      icon: "\uD83C\uDFC6",
      title: "Ranked",
      desc: "Competitive. ELO at stake.",
      accent: "text-yellow-400",
      border: "border-yellow-500/30 hover:border-yellow-400/60",
    },
    {
      key: "tournament",
      icon: "\uD83D\uDC51",
      title: "Tournament",
      desc: "Single elimination brackets.",
      accent: "text-purple-400",
      border: "border-purple-500/30 hover:border-purple-400/60",
    },
    {
      key: "challenge",
      icon: "\uD83D\uDC65",
      title: "Challenge",
      desc: "Challenge a friend.",
      accent: "text-emerald-400",
      border: "border-emerald-500/30 hover:border-emerald-400/60",
    },
    {
      key: "spectate",
      icon: "\uD83D\uDC41\uFE0F",
      title: "Spectate",
      desc: "Watch live battles.",
      accent: "text-slate-400",
      border: "border-slate-500/30 hover:border-slate-400/60",
    },
  ];

  /* ---------------------------------------------------------------- */
  /*  Render helpers                                                   */
  /* ---------------------------------------------------------------- */

  const renderSearchOverlay = () => {
    if (!searching && !opponentFound) return null;

    return (
      <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 backdrop-blur-sm rounded-xl">
        {searching ? (
          <div className="flex flex-col items-center gap-4">
            {/* Spinning ring */}
            <div className="relative w-20 h-20">
              <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-yellow-400 border-r-cyan-400 animate-spin" />
              <div className="absolute inset-2 rounded-full border-4 border-transparent border-b-red-500 border-l-purple-500 animate-spin direction-reverse" style={{ animationDirection: "reverse", animationDuration: "1.5s" }} />
              <span className="absolute inset-0 flex items-center justify-center text-2xl">{"\u2694\uFE0F"}</span>
            </div>
            <p className="text-white font-bold text-lg">Searching...</p>
            <p className="text-slate-400 text-sm">
              Looking for <span className="text-yellow-400">{"\u00B1"}{eloRange} ELO</span>...
            </p>
            <button
              onClick={cancelSearch}
              className="mt-2 px-6 py-2 rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 transition-colors text-sm"
            >
              Cancel
            </button>
          </div>
        ) : opponentFound ? (
          <div className="flex flex-col items-center gap-4 w-full max-w-xs">
            <p className="text-emerald-400 font-bold text-lg">Opponent Found!</p>

            {/* Opponent card */}
            <div className="w-full bg-white/[0.05] border border-white/10 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xl">{opponentFound.breed}</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full bg-white/10 ${getRankBadge(opponentFound.elo).color}`}>
                  {getRankBadge(opponentFound.elo).label}
                </span>
              </div>
              <p className="text-white font-bold">{opponentFound.name}</p>
              <div className="flex gap-4 text-sm text-slate-400">
                <span>Lv. <span className="text-white">{opponentFound.level}</span></span>
                <span>ELO <span className="text-yellow-400">{opponentFound.elo}</span></span>
              </div>
            </div>

            <div className="flex gap-3 w-full">
              <button
                onClick={() => onStartMatch(selectedMode as "quick" | "ranked", opponentFound)}
                className="flex-1 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-red-600 to-yellow-500 hover:from-red-500 hover:to-yellow-400 transition-all shadow-lg shadow-red-500/20 text-sm"
              >
                {"\u2694\uFE0F"} Fight!
              </button>
              <button
                onClick={cancelSearch}
                className="px-5 py-3 rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 transition-colors text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  const renderTournamentList = () => (
    <div className="space-y-3 mt-4">
      <h3 className="text-purple-400 font-bold text-sm uppercase tracking-wider">Active Tournaments</h3>
      {MOCK_TOURNAMENTS.map((t) => {
        const isJoined = joinedTournaments.has(t.id);
        const fillPct = (t.joined / t.maxPlayers) * 100;
        const canAfford = playerGold >= t.entryFee;

        return (
          <div
            key={t.id}
            className="bg-white/[0.03] border border-purple-500/20 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white font-bold">{t.name}</p>
                <p className="text-slate-500 text-xs">{t.bracketSize} players &middot; Starts in {t.startsIn}</p>
              </div>
              <div className="text-right">
                <p className="text-yellow-400 font-bold text-sm">{"\uD83C\uDFC6"} {t.prizePool.toLocaleString()} u2coin</p>
                <p className="text-slate-500 text-xs">Entry: {t.entryFee} u2coin</p>
              </div>
            </div>

            {/* Fill progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-500">
                <span>{t.joined}/{t.maxPlayers} joined</span>
                <span>{Math.round(fillPct)}%</span>
              </div>
              <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full transition-all"
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            </div>

            {isJoined ? (
              <div className="flex items-center gap-2 text-sm text-purple-300">
                <span className="inline-block w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                Waiting for lobby... Starts in {t.startsIn}
              </div>
            ) : (
              <button
                onClick={() => handleJoinTournament(t.id)}
                disabled={!canAfford}
                className={`w-full py-2 rounded-xl font-semibold text-sm transition-all ${
                  canAfford
                    ? "bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white shadow-lg shadow-purple-500/20"
                    : "bg-white/5 text-slate-400 cursor-not-allowed"
                }`}
              >
                {canAfford ? `Join — ${t.entryFee} u2coin` : "Not enough u2coin"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  const renderChallengeInput = () => (
    <div className="mt-4 space-y-3">
      <h3 className="text-emerald-400 font-bold text-sm uppercase tracking-wider">Challenge a Friend</h3>
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Enter player name..."
          value={challengeName}
          onChange={(e) => setChallengeName(e.target.value)}
          className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-slate-600 text-sm focus:outline-none focus:border-emerald-500/50 transition-colors"
        />
        <button
          disabled={!challengeName.trim()}
          className={`px-6 py-2.5 rounded-xl font-semibold text-sm transition-all ${
            challengeName.trim()
              ? "bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white"
              : "bg-white/5 text-slate-400 cursor-not-allowed"
          }`}
        >
          Send Challenge
        </button>
      </div>
    </div>
  );

  const renderSpectateList = () => (
    <div className="mt-4 space-y-3">
      <h3 className="text-slate-400 font-bold text-sm uppercase tracking-wider">Live Matches</h3>
      {MOCK_LIVE_MATCHES.map((m) => (
        <div
          key={m.id}
          className="flex items-center justify-between bg-white/[0.03] border border-white/[0.06] rounded-xl p-3"
        >
          <div className="flex items-center gap-3">
            <span className="inline-block w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-white text-sm font-medium">{m.p1}</span>
            <span className="text-slate-400 text-xs">vs</span>
            <span className="text-white text-sm font-medium">{m.p2}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-slate-500 text-xs">{"\uD83D\uDC41\uFE0F"} {m.viewers}</span>
            <button className="px-3 py-1 rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 transition-colors text-xs">
              Watch
            </button>
          </div>
        </div>
      ))}
    </div>
  );

  /* ---------------------------------------------------------------- */
  /*  Main render                                                      */
  /* ---------------------------------------------------------------- */

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#0a0a0f] border border-white/[0.08] rounded-xl shadow-2xl shadow-black/60">
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-30 w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
        >
          {"\u2715"}
        </button>

        <div className="p-6 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-500 bg-clip-text text-transparent">
                {"\uD83D\uDD25"} Phoenix Arena
              </h1>
              <p className="text-slate-500 text-sm mt-0.5">Choose your battle</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-xs font-semibold px-3 py-1 rounded-full bg-white/[0.06] ${rank.color}`}>
                {rank.label}
              </span>
              <span className="text-yellow-400 font-bold text-sm">ELO {playerElo}</span>
              <span className="text-slate-500 text-sm">Lv.{playerLevel}</span>
            </div>
          </div>

          {/* Mode grid */}
          <div className="grid grid-cols-3 gap-3">
            {modes.slice(0, 3).map((m) => (
              <button
                key={m.key}
                onClick={() => {
                  if (m.key === "quick" || m.key === "ranked") startSearch(m.key);
                  else setSelectedMode(selectedMode === m.key ? null : m.key);
                }}
                className={`relative p-4 rounded-xl border bg-white/[0.02] transition-all text-left group ${m.border} ${
                  selectedMode === m.key ? "ring-1 ring-white/20 bg-white/[0.05]" : ""
                }`}
              >
                <span className="text-2xl block mb-2">{m.icon}</span>
                <p className={`font-bold text-sm ${m.accent}`}>{m.title}</p>
                <p className="text-slate-500 text-xs mt-0.5">{m.desc}</p>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {modes.slice(3).map((m) => (
              <button
                key={m.key}
                onClick={() => setSelectedMode(selectedMode === m.key ? null : m.key)}
                className={`relative p-4 rounded-xl border bg-white/[0.02] transition-all text-left group ${m.border} ${
                  selectedMode === m.key ? "ring-1 ring-white/20 bg-white/[0.05]" : ""
                }`}
              >
                <span className="text-2xl block mb-2">{m.icon}</span>
                <p className={`font-bold text-sm ${m.accent}`}>{m.title}</p>
                <p className="text-slate-500 text-xs mt-0.5">{m.desc}</p>
              </button>
            ))}
          </div>

          {/* Sub-panels */}
          {selectedMode === "tournament" && renderTournamentList()}
          {selectedMode === "challenge" && renderChallengeInput()}
          {selectedMode === "spectate" && renderSpectateList()}
        </div>

        {/* Search overlay */}
        {renderSearchOverlay()}
      </div>
    </div>
  );
}
