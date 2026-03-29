"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { placeBotBet, getActiveBotBets, getBotBetHistory } from "@/lib/api";
import type { BotBet } from "@/lib/types";
import BetHistory from "@/components/games/BetHistory";
import { vibrate } from "@/lib/touch";
import { recordGamePlay } from "@/lib/progression";

const AMOUNTS = [100, 500, 1000, 5000];

export default function BotBetPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const [activeBets, setActiveBets] = useState<BotBet[]>([]);
  const [historyBets, setHistoryBets] = useState<BotBet[]>([]);

  const [tradeId, setTradeId] = useState("");
  const [prediction, setPrediction] = useState<"WIN" | "LOSS" | null>(null);
  const [amount, setAmount] = useState(AMOUNTS[1]);
  const [customAmount, setCustomAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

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

  const refreshBets = async () => {
    try {
      const [active, history] = await Promise.all([
        getActiveBotBets(),
        getBotBetHistory(1, 50),
      ]);
      setActiveBets(active.bets);
      setHistoryBets(history.bets);
    } catch {}
  };

  useEffect(() => {
    if (!me) return;
    refreshBets();
  }, [me]);

  const stats = useMemo(() => {
    const settled = historyBets.filter((b) => b.status === "won" || b.status === "lost");
    const wins = settled.filter((b) => b.status === "won");
    const totalWagered = settled.reduce((sum, b) => sum + b.amount, 0);
    const totalWon = wins.reduce((sum, b) => sum + (b.payoutAmount ?? 0), 0);
    const netPnl = totalWon - totalWagered;
    const winRate = settled.length > 0 ? Math.round((wins.length / settled.length) * 100) : 0;
    return { total: settled.length, wins: wins.length, winRate, totalWagered, totalWon, netPnl };
  }, [historyBets]);

  const handleSubmit = async () => {
    if (!prediction || !tradeId.trim()) return;
    const betAmount = Math.min(50000, customAmount ? parseInt(customAmount, 10) || 0 : amount);
    if (betAmount < 100) return;
    if (betAmount > (wallet?.balance ?? 0)) {
      setResult({ ok: false, msg: "Insufficient balance." });
      return;
    }
    setSubmitting(true);
    setResult(null);
    try {
      await placeBotBet({ tradeId: tradeId.trim(), prediction, amount: betAmount });
      setResult({ ok: true, msg: `Bot bet placed! ${prediction} on trade ${tradeId.slice(0, 8)}...` });
      vibrate(20);
      recordGamePlay("bot_bet");
      setPrediction(null);
      setTradeId("");
      setCustomAmount("");
      await Promise.all([refreshBalance(), refreshBets()]);
    } catch (err) {
      setResult({ ok: false, msg: err instanceof Error ? err.message : "Failed to place bet." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setMe(null);
  };

  const userLabel = me?.displayName || me?.email || null;
  const betAmount = Math.min(50000, customAmount ? parseInt(customAmount, 10) || 0 : amount);
  const potentialWin = Math.floor(betAmount * 2.0);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNav userLabel={null} />
        <main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main>
        <SiteFooter />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNav userLabel={null} />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-slate-300 mb-4">Please sign in to play.</p>
            <Link href="/" className="text-cyan-400 hover:text-cyan-300 underline">Go to Home</Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={handleSignOut} />

      <main className="flex-1">
        <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          {/* Header */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">
              &larr; Back to Games
            </Link>
            <p className="text-xs uppercase tracking-[0.2em] text-purple-300/80 mb-2">Bot Trade Betting</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
              Predict <span className="text-gradient">Bot Trade Outcomes</span>
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Will the bot&apos;s trade be a winner or loser? Bet on the outcome and win 2.0x your stake.
              <span className="text-slate-500"> (u2Coin — sanal para)</span>
            </p>
          </section>

          {/* Stats Bar */}
          {stats.total > 0 && (
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="glass-card rounded-xl p-3">
                <p className="text-xs text-slate-400">Win Rate</p>
                <p className={`text-xl font-bold tabular-nums ${stats.winRate >= 50 ? "text-emerald-300" : "text-rose-300"}`}>
                  {stats.winRate}%
                </p>
                <p className="text-[11px] text-slate-500">{stats.wins}/{stats.total} bets</p>
              </div>
              <div className="glass-card rounded-xl p-3">
                <p className="text-xs text-slate-400">Total Wagered</p>
                <p className="text-xl font-bold text-white tabular-nums">{stats.totalWagered.toLocaleString()}</p>
                <p className="text-[11px] text-slate-500">u2Coin</p>
              </div>
              <div className="glass-card rounded-xl p-3">
                <p className="text-xs text-slate-400">Total Won</p>
                <p className="text-xl font-bold text-emerald-300 tabular-nums">{stats.totalWon.toLocaleString()}</p>
                <p className="text-[11px] text-slate-500">u2Coin</p>
              </div>
              <div className="glass-card rounded-xl p-3">
                <p className="text-xs text-slate-400">Net P&L</p>
                <p className={`text-xl font-bold tabular-nums ${stats.netPnl >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                  {stats.netPnl >= 0 ? "+" : ""}{stats.netPnl.toLocaleString()}
                </p>
                <p className="text-[11px] text-slate-500">u2Coin</p>
              </div>
            </section>
          )}

          {/* Bet Form */}
          <section className="glass-panel rounded-2xl p-5 sm:p-7">
            {/* Trade ID */}
            <div className="mb-5">
              <p className="text-xs text-slate-400 mb-2">Trade ID</p>
              <input
                type="text"
                placeholder="Enter bot trade ID"
                value={tradeId}
                onChange={(e) => setTradeId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
              />
            </div>

            {/* Prediction */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              <button
                type="button"
                onClick={() => { vibrate(10); setPrediction("WIN"); }}
                className={`min-h-[52px] py-4 rounded-xl text-lg font-bold transition-all active:scale-95 ${
                  prediction === "WIN"
                    ? "bg-emerald-500/30 border-2 border-emerald-400 text-emerald-300 shadow-lg shadow-emerald-500/20"
                    : "bg-slate-800/40 border border-white/10 text-slate-300 hover:border-emerald-500/30 hover:text-emerald-300"
                }`}
              >
                WIN
              </button>
              <button
                type="button"
                onClick={() => { vibrate(10); setPrediction("LOSS"); }}
                className={`py-4 rounded-xl text-lg font-bold transition-all ${
                  prediction === "LOSS"
                    ? "bg-rose-500/30 border-2 border-rose-400 text-rose-300 shadow-lg shadow-rose-500/20"
                    : "bg-slate-800/40 border border-white/10 text-slate-300 hover:border-rose-500/30 hover:text-rose-300"
                }`}
              >
                LOSS
              </button>
            </div>

            {/* Amount */}
            <div className="mb-5">
              <p className="text-xs text-slate-400 mb-2">Amount (u2Coin)</p>
              <div className="flex flex-wrap gap-2 mb-2">
                {AMOUNTS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => { setAmount(a); setCustomAmount(""); }}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                      !customAmount && amount === a
                        ? "bg-yellow-500/20 text-yellow-200 border border-yellow-500/30"
                        : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"
                    }`}
                  >
                    {a.toLocaleString()}
                  </button>
                ))}
              </div>
              <input
                type="number"
                placeholder="Custom amount (100-50,000)"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                min={100}
                max={50000}
                className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
              />
            </div>

            {/* Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-white/5">
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-xs text-slate-400">Payout</p>
                  <p className="text-lg font-bold text-yellow-300">2.0x</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Potential Win</p>
                  <p className="text-lg font-bold text-emerald-300 tabular-nums">{potentialWin.toLocaleString()} u2C</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Balance</p>
                  <p className="text-lg font-bold text-white tabular-nums">{(wallet?.balance ?? 0).toLocaleString()}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || !prediction || !tradeId.trim() || betAmount < 100}
                className="inline-flex justify-center rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-3 text-sm font-bold text-white hover:from-purple-400 hover:to-pink-400 transition-colors disabled:opacity-50"
              >
                {submitting ? "Placing..." : "Place Bot Bet"}
              </button>
            </div>
            {result && (
              <p className={`mt-3 text-sm ${result.ok ? "text-emerald-300" : "text-rose-300"}`}>{result.msg}</p>
            )}
          </section>

          {/* Active Bets */}
          {activeBets.length > 0 ? (
            <section className="glass-panel rounded-2xl p-4 sm:p-5">
              <h2 className="text-lg font-semibold text-white mb-3">Active Bot Bets</h2>
              <div className="space-y-2">
                {activeBets.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/40 border border-white/5 px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${b.prediction === "WIN" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>
                        {b.prediction}
                      </span>
                      <span className="text-sm font-medium text-white">#{b.tradeId.slice(0, 8)}</span>
                      <span className="text-xs text-slate-400">{b.amount.toLocaleString()} u2C</span>
                    </div>
                    <span className="text-xs text-yellow-400">{b.payoutMultiplier}x</span>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <section className="glass-panel rounded-2xl p-5 text-center">
              <p className="text-slate-400 text-sm">No active bot bets. Place your first bet above!</p>
            </section>
          )}

          {/* History */}
          {historyBets.length > 0 && (
            <section className="glass-panel rounded-2xl p-4 sm:p-5">
              <h2 className="text-lg font-semibold text-white mb-3">Bot Bet History</h2>
              <BetHistory predictions={[]} botBets={historyBets} />
            </section>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
