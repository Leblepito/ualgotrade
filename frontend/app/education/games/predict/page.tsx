"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { useUser } from "@/hooks/useUser";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import {
  placePrediction,
  getActivePredictions,
  getPredictionHistory,
  getCurrentPrice,
} from "@/lib/u2coin-api";
import type { Prediction } from "@/lib/u2coin-types";
import CountdownTimer from "@/components/u2coin/CountdownTimer";
import BetHistory from "@/components/u2coin/BetHistory";

const SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT"];
const DURATIONS = [
  { value: 5, label: "5 min" },
  { value: 15, label: "15 min" },
  { value: 60, label: "1 hour" },
  { value: 240, label: "4 hours" },
];
const AMOUNTS = [100, 500, 1000, 5000];

export default function PredictPage() {
  const { isLoading: authLoading, isLoggedIn } = useUser();
  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const [activePreds, setActivePreds] = useState<Prediction[]>([]);
  const [historyPreds, setHistoryPreds] = useState<Prediction[]>([]);

  const [symbol, setSymbol] = useState(SYMBOLS[0]);
  const [direction, setDirection] = useState<"UP" | "DOWN" | null>(null);
  const [duration, setDuration] = useState(DURATIONS[0].value);
  const [amount, setAmount] = useState(AMOUNTS[1]);
  const [customAmount, setCustomAmount] = useState("");
  const [price, setPrice] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Fetch price on symbol change
  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    const fetchPrice = async () => {
      try {
        const data = await getCurrentPrice(symbol);
        if (!cancelled) setPrice(data.price);
      } catch {
        if (!cancelled) setPrice(null);
      }
    };
    fetchPrice();
    const interval = setInterval(fetchPrice, 10_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isLoggedIn, symbol]);

  // Fetch active + history
  const refreshBets = async () => {
    try {
      const [active, history] = await Promise.all([
        getActivePredictions(),
        getPredictionHistory(1, 20),
      ]);
      setActivePreds(active.predictions);
      setHistoryPreds(history.predictions);
    } catch {
      /* not authed */
    }
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshBets();
  }, [isLoggedIn]);

  const handleSubmit = async () => {
    if (!direction) return;
    setSubmitting(true);
    setResult(null);
    try {
      const betAmount = customAmount ? parseInt(customAmount) : amount;
      const res = await placePrediction({
        symbol,
        direction,
        amount: betAmount,
        durationMinutes: duration,
      });
      setResult({
        ok: true,
        msg: `Prediction placed! ${symbol} ${direction} @ ${res.entryPrice.toLocaleString()}`,
      });
      setDirection(null);
      setCustomAmount("");
      await Promise.all([refreshBalance(), refreshBets()]);
    } catch (err) {
      setResult({
        ok: false,
        msg: err instanceof Error ? err.message : "Failed to place prediction.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const betAmount = customAmount ? parseInt(customAmount) || 0 : amount;
  const potentialWin = Math.floor(betAmount * 1.85);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 py-8 sm:px-6 lg:px-8 space-y-5">
        {/* Back Link */}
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
        <section className="bg-gradient-to-r from-[#0d1117] to-cyan-950/20 border border-cyan-500/15 rounded-2xl p-5 sm:p-7 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">🔮</span>
              <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/80 font-bold">
                Price Prediction
              </p>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              Predict the{" "}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600">
                Market Direction
              </span>
            </h1>
            <p className="mt-2 text-sm text-slate-400 max-w-lg">
              Choose a symbol, predict UP or DOWN, set your duration and amount. Win <span className="text-emerald-400 font-bold">1.85x</span> if you&apos;re right.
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
              className="text-[#00f0ff] hover:text-cyan-300 underline"
            >
              Back to Games
            </Link>
          </div>
        ) : (
          <>
            {/* Prediction Form */}
            <section className="bg-[#0d1117] border border-white/[0.06] rounded-2xl p-5 sm:p-7">
              {/* Symbol Tabs */}
              <div className="flex flex-wrap gap-2 mb-5">
                {SYMBOLS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSymbol(s)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                      symbol === s
                        ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/30"
                        : "bg-[#161b22]/40 text-slate-300 border border-white/[0.06] hover:text-white"
                    }`}
                  >
                    {s.replace("USDT", "")}
                  </button>
                ))}
              </div>

              {/* Current Price */}
              <div className="mb-5 p-4 bg-slate-950/50 rounded-xl border border-white/[0.06]">
                <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Live Price</p>
                <div className="flex items-baseline gap-2">
                  <p className="text-3xl font-black text-white tabular-nums">
                    {price
                      ? `$${price.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                      : "..."}
                  </p>
                  {price && (
                    <div className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-xs text-emerald-400 font-medium">Live</span>
                    </div>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">Updates every 10 seconds</p>
              </div>

              {/* Direction — big buttons */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <button
                  type="button"
                  onClick={() => setDirection("UP")}
                  className={`py-5 rounded-xl font-black transition-all text-lg flex flex-col items-center gap-1 ${
                    direction === "UP"
                      ? "bg-emerald-500/25 border-2 border-emerald-400 text-emerald-300 shadow-xl shadow-emerald-500/20 scale-[1.02]"
                      : "bg-[#161b22]/40 border border-white/[0.06] text-slate-300 hover:border-emerald-500/30 hover:text-emerald-300 hover:bg-emerald-500/5"
                  }`}
                >
                  <span className="text-2xl">📈</span>
                  <span>UP</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDirection("DOWN")}
                  className={`py-5 rounded-xl font-black transition-all text-lg flex flex-col items-center gap-1 ${
                    direction === "DOWN"
                      ? "bg-rose-500/25 border-2 border-rose-400 text-rose-300 shadow-xl shadow-rose-500/20 scale-[1.02]"
                      : "bg-[#161b22]/40 border border-white/[0.06] text-slate-300 hover:border-rose-500/30 hover:text-rose-300 hover:bg-rose-500/5"
                  }`}
                >
                  <span className="text-2xl">📉</span>
                  <span>DOWN</span>
                </button>
              </div>

              {/* Duration */}
              <div className="mb-5">
                <p className="text-xs text-slate-400 mb-2">Duration</p>
                <div className="flex flex-wrap gap-2">
                  {DURATIONS.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => setDuration(d.value)}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                        duration === d.value
                          ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/30"
                          : "bg-[#161b22]/40 text-slate-300 border border-white/[0.06] hover:text-white"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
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

              {/* Summary + Submit */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center gap-4">
                  <div>
                    <p className="text-xs text-slate-400">Payout</p>
                    <p className="text-lg font-bold text-yellow-300">1.85x</p>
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
                  disabled={submitting || !direction || betAmount < 100}
                  className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-3 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors disabled:opacity-50"
                >
                  {submitting ? "Placing..." : "Place Prediction"}
                </button>
              </div>
              {result && (
                <p className={`mt-3 text-sm ${result.ok ? "text-emerald-300" : "text-rose-300"}`}>
                  {result.msg}
                </p>
              )}
            </section>

            {/* Active Predictions */}
            {activePreds.length > 0 && (
              <section className="bg-[#0d1117] border border-white/[0.06] rounded-2xl p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-white mb-3">Active Predictions</h2>
                <div className="space-y-2">
                  {activePreds.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#161b22]/40 border border-white/[0.06] px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded ${
                            p.direction === "UP"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {p.direction}
                        </span>
                        <span className="text-sm font-medium text-white">
                          {p.symbol.replace("USDT", "")}
                        </span>
                        <span className="text-xs text-slate-400">
                          @ {p.entryPrice.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-400">
                          {p.amount.toLocaleString()} u2C
                        </span>
                      </div>
                      <CountdownTimer
                        expiresAt={p.expiresAt}
                        onExpired={() => {
                          refreshBets();
                          refreshBalance();
                        }}
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* History */}
            {historyPreds.length > 0 && (
              <section className="bg-[#0d1117] border border-white/[0.06] rounded-2xl p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-white mb-3">Prediction History</h2>
                <BetHistory predictions={historyPreds} botBets={[]} />
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
