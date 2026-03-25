"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { useUser } from "@/hooks/useUser";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { placeBotBet, getActiveBotBets, getBotBetHistory } from "@/lib/u2coin-api";
import type { BotBet } from "@/lib/u2coin-types";
import BetHistory from "@/components/u2coin/BetHistory";

const AMOUNTS = [100, 500, 1000, 5000];

export default function BotBetPage() {
  const { isLoading: authLoading, isLoggedIn } = useUser();
  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const [activeBets, setActiveBets] = useState<BotBet[]>([]);
  const [historyBets, setHistoryBets] = useState<BotBet[]>([]);

  const [tradeId, setTradeId] = useState("");
  const [prediction, setPrediction] = useState<"WIN" | "LOSS" | null>(null);
  const [amount, setAmount] = useState(AMOUNTS[1]);
  const [customAmount, setCustomAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const refreshBets = async () => {
    try {
      const [active, history] = await Promise.all([
        getActiveBotBets(),
        getBotBetHistory(1, 20),
      ]);
      setActiveBets(active.bets);
      setHistoryBets(history.bets);
    } catch {
      /* not authed */
    }
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    refreshBets();
  }, [isLoggedIn]);

  const handleSubmit = async () => {
    if (!prediction || !tradeId.trim()) return;
    setSubmitting(true);
    setResult(null);
    try {
      const betAmount = customAmount ? parseInt(customAmount) : amount;
      await placeBotBet({ tradeId: tradeId.trim(), prediction, amount: betAmount });
      setResult({
        ok: true,
        msg: `Bot bet placed! ${prediction} on trade ${tradeId.slice(0, 8)}...`,
      });
      setPrediction(null);
      setTradeId("");
      setCustomAmount("");
      await Promise.all([refreshBalance(), refreshBets()]);
    } catch (err) {
      setResult({
        ok: false,
        msg: err instanceof Error ? err.message : "Failed to place bet.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const betAmount = customAmount ? parseInt(customAmount) || 0 : amount;
  const potentialWin = Math.floor(betAmount * 2.0);

  return (
    <div className="min-h-screen bg-background text-white">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 py-8 sm:px-6 lg:px-8 space-y-5">
        <Link
          href="/education/games"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Trading Games
        </Link>

        {/* Header */}
        <section className="bg-gradient-to-r from-[#0d1117] to-purple-950/20 border border-purple-500/15 rounded-2xl p-5 sm:p-7 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">🤖</span>
              <p className="text-xs uppercase tracking-[0.2em] text-purple-300/80 font-bold">
                Bot Trade Betting
              </p>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              Predict{" "}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-pink-500 to-rose-500">
                Bot Trade Outcomes
              </span>
            </h1>
            <p className="mt-2 text-sm text-slate-400 max-w-lg">
              Will the bot&apos;s trade be a winner or loser? Bet on the outcome and win <span className="text-emerald-400 font-bold">2.0x</span> your stake.
            </p>
            {wallet && (
              <div className="mt-3 inline-flex items-center gap-2 bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-3 py-1.5">
                <span className="text-sm">💰</span>
                <span className="text-sm text-yellow-300 font-bold tabular-nums">{wallet.balance.toLocaleString()} u2C</span>
              </div>
            )}
          </div>
        </section>

        {authLoading ? (
          <p className="text-slate-400 py-12 text-center">Loading...</p>
        ) : !isLoggedIn ? (
          <div className="text-center py-12">
            <p className="text-slate-300 mb-4">Please sign in to play.</p>
            <Link
              href="/education/games"
              className="text-[var(--u2-edu-accent)] hover:text-[var(--u2-edu-accent)]/80 underline"
            >
              Back to Games
            </Link>
          </div>
        ) : (
          <>
            {/* Bet Form */}
            <section className="bg-[#0d1117] border border-white/[0.06] rounded-2xl p-5 sm:p-7">
              {/* Trade ID */}
              <div className="mb-5">
                <p className="text-xs text-slate-400 mb-2">Trade ID</p>
                <input
                  type="text"
                  placeholder="Enter bot trade ID"
                  value={tradeId}
                  onChange={(e) => setTradeId(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.06] bg-[#0d1117]/70 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                />
              </div>

              {/* Prediction */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <button
                  type="button"
                  onClick={() => setPrediction("WIN")}
                  className={`py-4 rounded-xl text-lg font-bold transition-all ${
                    prediction === "WIN"
                      ? "bg-emerald-500/30 border-2 border-emerald-400 text-emerald-300 shadow-lg shadow-emerald-500/20"
                      : "bg-[#161b22]/40 border border-white/[0.06] text-slate-300 hover:border-emerald-500/30 hover:text-emerald-300"
                  }`}
                >
                  WIN
                </button>
                <button
                  type="button"
                  onClick={() => setPrediction("LOSS")}
                  className={`py-4 rounded-xl text-lg font-bold transition-all ${
                    prediction === "LOSS"
                      ? "bg-rose-500/30 border-2 border-rose-400 text-rose-300 shadow-lg shadow-rose-500/20"
                      : "bg-[#161b22]/40 border border-white/[0.06] text-slate-300 hover:border-rose-500/30 hover:text-rose-300"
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
                      onClick={() => {
                        setAmount(a);
                        setCustomAmount("");
                      }}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                        !customAmount && amount === a
                          ? "bg-yellow-500/20 text-yellow-200 border border-yellow-500/30"
                          : "bg-[#161b22]/40 text-slate-300 border border-white/[0.06] hover:text-white"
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
                  className="w-full rounded-xl border border-white/[0.06] bg-[#0d1117]/70 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                />
              </div>

              {/* Summary */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center gap-4">
                  <div>
                    <p className="text-xs text-slate-400">Payout</p>
                    <p className="text-lg font-bold text-yellow-300">2.0x</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Potential Win</p>
                    <p className="text-lg font-bold text-emerald-300 tabular-nums">
                      {potentialWin.toLocaleString()} u2C
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Balance</p>
                    <p className="text-lg font-bold text-white tabular-nums">
                      {(wallet?.balance ?? 0).toLocaleString()}
                    </p>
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
                <p className={`mt-3 text-sm ${result.ok ? "text-emerald-300" : "text-rose-300"}`}>
                  {result.msg}
                </p>
              )}
            </section>

            {/* Active Bets */}
            {activeBets.length > 0 && (
              <section className="bg-[#0d1117] border border-white/[0.06] rounded-2xl p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-white mb-3">Active Bot Bets</h2>
                <div className="space-y-2">
                  {activeBets.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#161b22]/40 border border-white/[0.06] px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded ${
                            b.prediction === "WIN"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {b.prediction}
                        </span>
                        <span className="text-sm font-medium text-white">
                          #{b.tradeId.slice(0, 8)}
                        </span>
                        <span className="text-xs text-slate-400">
                          {b.amount.toLocaleString()} u2C
                        </span>
                      </div>
                      <span className="text-xs text-yellow-400">{b.payoutMultiplier}x</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* History */}
            {historyBets.length > 0 && (
              <section className="bg-[#0d1117] border border-white/[0.06] rounded-2xl p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-white mb-3">Bot Bet History</h2>
                <BetHistory predictions={[]} botBets={historyBets} />
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
