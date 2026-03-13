"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import SiteNav from "@/components/SiteNav";
import { getMe, signIn, signOut, signUp, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { useActiveBets } from "@/hooks/useActiveBets";
import ActiveBets from "@/components/games/ActiveBets";

type AuthMode = "signin" | "signup";

export default function GamesPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const { predictions, botBets, refresh: refreshBets } = useActiveBets();

  // Training games state
  const [waveProgress, setWaveProgress] = useState<number[]>([]);
  const [srAnswer, setSrAnswer] = useState<string | null>(null);
  const [msAnswer, setMsAnswer] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const account = await getMe();
        if (!cancelled) setMe(account);
      } catch {
        if (!cancelled) setMe(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "signin") {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password, name.trim());
      }
      const account = await getMe();
      setMe(account);
      refreshBalance();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setMe(null);
  };

  const handleWavePick = (value: number) => {
    setWaveProgress((prev) => {
      const expected = prev.length + 1;
      if (value === expected) return [...prev, value];
      if (value === 1) return [1];
      return [];
    });
  };

  const waveCompleted = waveProgress.length === 5;
  const userLabel = me?.displayName || me?.email || null;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />

      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          {/* Hero */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 mb-6 sm:mb-8 animate-fade-in">
            <p className="text-xs sm:text-sm uppercase tracking-[0.2em] text-cyan-300/80 mb-2">U2Algo Prediction Arena</p>
            <h1 className="font-space text-2xl sm:text-4xl font-bold text-white leading-tight">
              Trade, Predict, <span className="text-gradient">Win u2Coin</span>
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-3xl">
              Predict market direction, bet on bot trades, and climb the leaderboard. All powered by u2Coin — your virtual currency.
            </p>
          </section>

          {loading ? (
            <section className="glass-panel rounded-2xl p-5 sm:p-7 text-slate-300">Loading account...</section>
          ) : !me ? (
            /* Auth Form */
            <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 max-w-2xl">
              <div className="inline-flex p-1 rounded-xl border border-white/10 bg-slate-900/80 mb-4">
                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    mode === "signin" ? "bg-cyan-500/20 text-cyan-200" : "text-slate-300 hover:text-white"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setMode("signup")}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    mode === "signup" ? "bg-cyan-500/20 text-cyan-200" : "text-slate-300 hover:text-white"
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleAuth} className="grid gap-3">
                {mode === "signup" ? (
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Full name"
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                ) : null}
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  placeholder="Email"
                  required
                  className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                />
                <input
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  type="password"
                  placeholder="Password"
                  required
                  className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                />
                {error ? <p className="text-sm text-rose-300">{error}</p> : null}
                <button
                  disabled={submitting}
                  type="submit"
                  className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors disabled:opacity-70"
                >
                  {submitting ? "Please wait..." : mode === "signin" ? "Sign In" : "Create Account"}
                </button>
              </form>
            </section>
          ) : (
            <div className="space-y-4 sm:space-y-5">
              {/* User Info */}
              <section className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div>
                    <p className="text-white font-semibold">{userLabel || "U2Algo Member"}</p>
                    <p className="text-xs text-slate-400">u2Coin Balance: <span className="text-yellow-300 font-bold">{(wallet?.balance ?? 0).toLocaleString()}</span></p>
                  </div>
                </div>
                <Link
                  href="/wallet"
                  className="sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-sm font-semibold text-yellow-300 hover:bg-yellow-500/20 transition-colors hidden"
                >
                  Wallet
                </Link>
              </section>

              {/* Active Bets */}
              <ActiveBets predictions={predictions} botBets={botBets} onRefresh={() => { refreshBets(); refreshBalance(); }} />

              {/* Game Cards */}
              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Price Prediction */}
                <Link href="/predict" className="block">
                  <article className="glass-card rounded-2xl p-4 sm:p-5 h-full">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">&#x1F4C8;</span>
                      <h2 className="text-lg font-semibold text-white">Price Prediction</h2>
                    </div>
                    <p className="text-sm text-slate-300 mb-3">
                      Predict if BTC, ETH, SOL, or BNB will go UP or DOWN. Win 1.85x your bet.
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 font-semibold">1.85x Payout</span>
                      <span className="text-xs px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold">5min - 4hr</span>
                    </div>
                  </article>
                </Link>

                {/* Bot Bet */}
                <Link href="/bot-bet" className="block">
                  <article className="glass-card rounded-2xl p-4 sm:p-5 h-full">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">&#x1F916;</span>
                      <h2 className="text-lg font-semibold text-white">Bot Trade Betting</h2>
                    </div>
                    <p className="text-sm text-slate-300 mb-3">
                      Will the bot&apos;s trade be a winner? Predict the outcome and earn 2.0x your stake.
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-1 rounded-lg bg-purple-500/20 text-purple-300 font-semibold">2.0x Payout</span>
                      <span className="text-xs px-2 py-1 rounded-lg bg-yellow-500/20 text-yellow-300 font-semibold">WIN / LOSS</span>
                    </div>
                  </article>
                </Link>

                {/* Tournament (Coming Soon) */}
                <article className="glass-card rounded-2xl p-4 sm:p-5 h-full opacity-60">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">&#x1F3C6;</span>
                    <h2 className="text-lg font-semibold text-white">Tournaments</h2>
                  </div>
                  <p className="text-sm text-slate-300 mb-3">
                    Weekly prediction tournaments with massive prize pools. Compete against other traders.
                  </p>
                  <span className="text-xs px-2 py-1 rounded-lg bg-slate-500/20 text-slate-400 font-semibold">Coming Soon</span>
                </article>
              </section>

              {/* Training Games */}
              <section>
                <h2 className="text-lg font-semibold text-white mb-3">Training Games</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <article className="glass-card rounded-2xl p-4 sm:p-5">
                    <h3 className="text-base font-semibold text-white">Elliott 1-5</h3>
                    <p className="mt-1 text-sm text-slate-300">Tap numbers in order to complete an impulse sequence.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => handleWavePick(value)}
                          className="rounded-lg border border-white/15 bg-slate-900/70 px-3 py-2 text-sm font-semibold text-slate-200 hover:text-white hover:border-cyan-400/40"
                        >
                          {value}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setWaveProgress([])}
                        className="rounded-lg border border-white/15 bg-slate-900/70 px-3 py-2 text-sm font-semibold text-slate-300 hover:text-white"
                      >
                        Reset
                      </button>
                    </div>
                    <p className={`mt-2 text-sm ${waveCompleted ? "text-emerald-300" : "text-slate-300"}`}>
                      {waveProgress.join(" - ") || "none"} {waveCompleted ? "-> Wave 5 done!" : ""}
                    </p>
                  </article>

                  <article className="glass-card rounded-2xl p-4 sm:p-5">
                    <h3 className="text-base font-semibold text-white">Support or Resistance</h3>
                    <p className="mt-1 text-sm text-slate-300">Price drops into a historical floor and rejects upward.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => setSrAnswer("support")} className="rounded-lg border border-white/15 bg-slate-900/70 px-3 py-2 text-sm font-semibold text-slate-200 hover:text-white hover:border-cyan-400/40">Support</button>
                      <button type="button" onClick={() => setSrAnswer("resistance")} className="rounded-lg border border-white/15 bg-slate-900/70 px-3 py-2 text-sm font-semibold text-slate-200 hover:text-white hover:border-cyan-400/40">Resistance</button>
                    </div>
                    <p className={`mt-2 text-sm ${srAnswer === "support" ? "text-emerald-300" : "text-slate-300"}`}>
                      {!srAnswer ? "Pick an answer." : srAnswer === "support" ? "Correct. Support reaction." : "Try again."}
                    </p>
                  </article>

                  <article className="glass-card rounded-2xl p-4 sm:p-5">
                    <h3 className="text-base font-semibold text-white">OB or BB</h3>
                    <p className="mt-1 text-sm text-slate-300">Price breaks up and retests the last bearish candle zone.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => setMsAnswer("bullish_ob")} className="rounded-lg border border-white/15 bg-slate-900/70 px-3 py-2 text-sm font-semibold text-slate-200 hover:text-white hover:border-cyan-400/40">Bullish OB</button>
                      <button type="button" onClick={() => setMsAnswer("bearish_bb")} className="rounded-lg border border-white/15 bg-slate-900/70 px-3 py-2 text-sm font-semibold text-slate-200 hover:text-white hover:border-cyan-400/40">Bearish BB</button>
                    </div>
                    <p className={`mt-2 text-sm ${msAnswer === "bullish_ob" ? "text-emerald-300" : "text-slate-300"}`}>
                      {!msAnswer ? "Pick an answer." : msAnswer === "bullish_ob" ? "Correct. Bullish OB revisit." : "Try again."}
                    </p>
                  </article>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
