"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { vibrate } from "@/lib/touch";
import {
  getActiveTournaments,
  getTournamentStatus,
  getTimeRemaining,
  hasJoined,
  joinTournament,
  getMyScore,
  getMockLeaderboard,
  type Tournament,
  type LeaderboardEntry,
} from "@/lib/tournament";

export default function TournamentPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [joinMsg, setJoinMsg] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); }
    })();
  }, []);

  useEffect(() => {
    const t = getActiveTournaments();
    setTournaments(t);
    if (t.length > 0 && !selectedId) setSelectedId(t[0].id);
  }, []);

  // Countdown timer — update every 30s
  useEffect(() => {
    const update = () => {
      const times: Record<string, string> = {};
      for (const t of tournaments) times[t.id] = getTimeRemaining(t.endsAt);
      setTimeLeft(times);
    };
    update();
    const interval = setInterval(update, 30_000);
    return () => clearInterval(interval);
  }, [tournaments]);

  // Leaderboard refresh — poll 15s
  useEffect(() => {
    if (!selectedId) return;
    const refresh = () => {
      const myScore = getMyScore(selectedId);
      setLeaderboard(getMockLeaderboard(selectedId, myScore));
    };
    refresh();
    const interval = setInterval(refresh, 15_000);
    return () => clearInterval(interval);
  }, [selectedId]);

  const [joinError, setJoinError] = useState(false);

  const handleJoin = async (t: Tournament) => {
    if (t.entryFee > 0 && (wallet?.balance ?? 0) < t.entryFee) {
      setJoinMsg("Insufficient u2Coin balance.");
      setJoinError(true);
      setTimeout(() => setJoinMsg(null), 3000);
      return;
    }
    const result = await joinTournament(
      t.id,
      t.entryFee,
      t.entryFee > 0 ? async () => true : undefined, // V1: client-side, server integration later
    );
    vibrate(result.success ? 20 : 10);
    setJoinMsg(result.message);
    setJoinError(!result.success);
    if (result.success) refreshBalance();
    setTimeout(() => setJoinMsg(null), 3000);
  };

  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;
  const selected = tournaments.find((t) => t.id === selectedId);

  if (loading) return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={null} />
      <main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main>
      <SiteFooter />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          {/* Header */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">&larr; Back to Games</Link>
            <p className="text-xs uppercase tracking-[0.2em] text-yellow-300/80 mb-2">Competitive Play</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
              <span className="text-gradient">Tournaments</span>
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Compete against other traders for u2Coin prizes (sanal para). Daily and weekly challenges!
            </p>
          </section>

          {joinMsg && (
            <div className={`glass-panel rounded-xl p-3 text-sm text-center animate-fade-in ${joinError ? "text-rose-300" : "text-emerald-300"}`}>{joinMsg}</div>
          )}

          {/* Tournament Tabs */}
          <div className="flex gap-2">
            {tournaments.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`flex-1 rounded-xl p-3 sm:p-4 text-left transition-all min-h-[48px] ${
                  selectedId === t.id
                    ? "glass-panel border-cyan-500/30"
                    : "glass-card"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-white">{t.title}</p>
                    <p className="text-[10px] text-slate-500">{t.type === "daily" ? "24h" : "7 days"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-yellow-300 tabular-nums">{t.prizePool.toLocaleString()}</p>
                    <p className="text-[10px] text-slate-500">u2Coin pool</p>
                  </div>
                </div>
                <p className="text-xs text-cyan-400 mt-1">{timeLeft[t.id] ?? "..."} remaining</p>
              </button>
            ))}
          </div>

          {/* Selected Tournament Detail */}
          {selected && (
            <div className="grid gap-5 lg:grid-cols-3">
              {/* Info Panel */}
              <section className="glass-panel rounded-2xl p-5 lg:col-span-1 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">{selected.title}</h2>
                  <p className="text-sm text-slate-300 mt-1">{selected.description}</p>
                </div>

                {/* Rules */}
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Rules</p>
                  <ul className="space-y-1">
                    {selected.rules.map((r, i) => (
                      <li key={i} className="text-xs text-slate-400 flex items-start gap-2">
                        <span className="text-cyan-400 mt-0.5">-</span> {r}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Prizes */}
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Prizes</p>
                  <div className="space-y-1.5">
                    {selected.prizes.map((p) => (
                      <div key={p.rank} className="flex items-center justify-between rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                        <span className="text-sm text-white font-semibold">
                          {p.rank === 1 ? "🥇" : p.rank === 2 ? "🥈" : p.rank === 3 ? "🥉" : `#${p.rank}`}
                        </span>
                        <span className="text-sm text-yellow-300 font-bold tabular-nums">{p.amount.toLocaleString()} u2Coin</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Entry */}
                <div>
                  <p className="text-xs text-slate-500 mb-2">
                    Entry: {selected.entryFee === 0 ? "Free" : `${selected.entryFee} u2Coin (sanal para)`}
                  </p>
                  {!me ? (
                    <p className="text-xs text-slate-500">Sign in to participate</p>
                  ) : hasJoined(selected.id) ? (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-center">
                      <p className="text-sm font-bold text-emerald-300">Joined!</p>
                      <p className="text-xs text-slate-400 mt-1">Your score: <span className="text-white font-bold">{getMyScore(selected.id)}</span></p>
                      <p className="text-[10px] text-slate-500 mt-1">Play any game to submit your score</p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleJoin(selected)}
                      className="w-full rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 py-3 text-sm font-bold text-slate-950 hover:from-yellow-400 hover:to-orange-400 transition-colors min-h-[48px]"
                    >
                      {selected.entryFee === 0 ? "Join Free" : `Join (${selected.entryFee} u2Coin)`}
                    </button>
                  )}
                </div>
              </section>

              {/* Leaderboard */}
              <section className="glass-panel rounded-2xl p-5 lg:col-span-2">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-white">Live Leaderboard</h2>
                  <span className="text-[10px] text-slate-500">Updates every 15s</span>
                </div>
                {leaderboard.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-8">No entries yet. Be the first!</p>
                ) : (
                  <div className="space-y-1.5">
                    {leaderboard.map((entry) => (
                      <div
                        key={entry.rank}
                        className={`flex items-center justify-between rounded-xl px-4 py-2.5 ${
                          entry.isMe
                            ? "bg-cyan-500/10 border border-cyan-500/30"
                            : entry.rank <= 3
                              ? "bg-white/[0.03] border border-white/[0.06]"
                              : "bg-transparent"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`text-sm font-bold w-6 text-center ${
                            entry.rank === 1 ? "text-yellow-300" :
                            entry.rank === 2 ? "text-slate-300" :
                            entry.rank === 3 ? "text-orange-400" : "text-slate-500"
                          }`}>
                            {entry.rank}
                          </span>
                          <span className={`text-sm ${entry.isMe ? "text-cyan-300 font-bold" : "text-white"}`}>
                            {entry.displayName}
                          </span>
                          {entry.isMe && <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">YOU</span>}
                        </div>
                        <span className="text-sm font-bold text-yellow-300 tabular-nums">{entry.score.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
