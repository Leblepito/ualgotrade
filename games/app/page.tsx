"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SiteFooter from "@/components/SiteFooter";
import SiteNav from "@/components/SiteNav";
import { getMe, signIn, signOut, signUp, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { useActiveBets } from "@/hooks/useActiveBets";
import { flushPendingXP } from "@/lib/xp";
import ActiveBets from "@/components/games/ActiveBets";
import GameGrid from "@/components/games/GameGrid";
import GameFilters, { type FilterValue } from "@/components/games/GameFilters";
import GlobalProgress from "@/components/games/GlobalProgress";
import type { GameCardData } from "@/components/games/GameCard";
import { updateDailyStreak } from "@/lib/progression";
import { checkAchievements, getNewUnlocks, type AchievementWithState } from "@/lib/achievements";
import { isTutorialCompleted } from "@/app/tutorial/page";
import ChallengeWidget from "@/components/games/ChallengeWidget";

type AuthMode = "signin" | "signup";

const BETTING_GAMES: GameCardData[] = [
  {
    href: "/predict",
    title: "Price Prediction",
    icon: "\u{1F4C8}",
    description: "Predict if BTC, ETH, SOL, or BNB will go UP or DOWN. Win 1.85x your bet.",
    badges: [
      { label: "1.85x Payout", color: "bg-cyan-500/20 text-cyan-300" },
      { label: "5min - 4hr", color: "bg-emerald-500/20 text-emerald-300" },
    ],
  },
  {
    href: "/bot-bet",
    title: "Bot Trade Betting",
    icon: "\u{1F916}",
    description: "Will the bot\u2019s trade be a winner? Predict the outcome and earn 2.0x your stake.",
    badges: [
      { label: "2.0x Payout", color: "bg-purple-500/20 text-purple-300" },
      { label: "WIN / LOSS", color: "bg-yellow-500/20 text-yellow-300" },
    ],
  },
];

const COMPETITIVE_GAMES: GameCardData[] = [
  {
    href: "/tournament",
    title: "Tournaments",
    icon: "\u{1F3C6}",
    description: "Daily & weekly tournaments with u2Coin prize pools (sanal para). Compete for top ranks!",
    badges: [
      { label: "Daily", color: "bg-yellow-500/20 text-yellow-300" },
      { label: "Weekly", color: "bg-orange-500/20 text-orange-300" },
      { label: "LIVE", color: "bg-emerald-500/20 text-emerald-300" },
    ],
  },
];

const ROOSTER_GAMES: GameCardData[] = [
  {
    href: "/rooster-arena",
    title: "Rooster Arena",
    icon: "\u{1F413}",
    iconGradient: "from-red-500 to-orange-600",
    description: "Create your rooster, customize stats, and battle AI opponents. Every move teaches a trading concept!",
    badges: [
      { label: "RPG", color: "bg-red-500/20 text-red-300" },
      { label: "Battle", color: "bg-orange-500/20 text-orange-300" },
      { label: "NEW", color: "bg-yellow-500/20 text-yellow-300" },
    ],
  },
];

const PATTERN_GAMES: GameCardData[] = [
  {
    href: "/block-master",
    title: "Block Master",
    icon: "BM",
    iconGradient: "from-rose-400 to-purple-600",
    description: "Identify Order Blocks, Fair Value Gaps, and SMC patterns from candlestick charts.",
    badges: [
      { label: "SMC", color: "bg-rose-500/20 text-rose-300" },
      { label: "5 Rounds", color: "bg-purple-500/20 text-purple-300" },
    ],
  },
  {
    href: "/bollinger-storm",
    title: "Bollinger Storm",
    icon: "BB",
    iconGradient: "from-cyan-400 to-blue-600",
    description: "Master Bollinger Band states: Squeeze, Expansion, or Normal. Read volatility like a pro.",
    badges: [
      { label: "Volatility", color: "bg-cyan-500/20 text-cyan-300" },
      { label: "5 Rounds", color: "bg-blue-500/20 text-blue-300" },
    ],
  },
  {
    href: "/fibonacci-tower",
    title: "Fibonacci Tower",
    icon: "FT",
    iconGradient: "from-purple-400 to-pink-600",
    description: "Identify Fibonacci retracement levels to build a tower. 3 wrong answers = collapse!",
    badges: [
      { label: "Fibonacci", color: "bg-purple-500/20 text-purple-300" },
      { label: "10 Rounds", color: "bg-pink-500/20 text-pink-300" },
      { label: "NEW", color: "bg-yellow-500/20 text-yellow-300" },
    ],
  },
  {
    href: "/market-pacman",
    title: "Market Pacman",
    icon: "MP",
    iconGradient: "from-yellow-400 to-orange-500",
    description: "Navigate the market maze, collect u2Coins, avoid bear ghosts. Eat bull power-ups to chase bears!",
    badges: [
      { label: "Phaser", color: "bg-yellow-500/20 text-yellow-300" },
      { label: "Arcade", color: "bg-orange-500/20 text-orange-300" },
    ],
  },
];

const TRAINING_GAMES: GameCardData[] = [
  {
    href: "/trading-arena",
    title: "Trading Arena",
    icon: "\u{1F413}",
    description: "Read market scenarios, make trading decisions, watch rooster battles. Long, Short, or Skip?",
    badges: [
      { label: "Decision Making", color: "bg-orange-500/20 text-orange-300" },
      { label: "7 Rounds", color: "bg-red-500/20 text-red-300" },
    ],
  },
  {
    href: "/swing-tycoon",
    title: "Swing Trader Tycoon",
    icon: "ST",
    iconGradient: "from-emerald-400 to-cyan-600",
    description: "Trade a simulated market — buy/sell, drag SL/TP lines, maximize profit in 5 rounds of 60 seconds!",
    badges: [
      { label: "Trading Sim", color: "bg-emerald-500/20 text-emerald-300" },
      { label: "Drag SL/TP", color: "bg-cyan-500/20 text-cyan-300" },
      { label: "NEW", color: "bg-yellow-500/20 text-yellow-300" },
    ],
  },
];

export default function GamesPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterValue>("all");
  const [newAchievements, setNewAchievements] = useState<AchievementWithState[]>([]);

  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const { predictions, botBets, refresh: refreshBets } = useActiveBets();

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
    return () => { cancelled = true; };
  }, []);

  // Tutorial redirect on first visit (wait for auth to resolve)
  useEffect(() => {
    if (loading) return;
    if (!isTutorialCompleted()) router.push("/tutorial");
  }, [loading, router]);

  // Flush any pending XP on mount + visibility change
  useEffect(() => {
    flushPendingXP();
    updateDailyStreak();
    const unlocks = getNewUnlocks();
    if (unlocks.length > 0) setNewAchievements(unlocks);
    checkAchievements();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") flushPendingXP();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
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

  const userLabel = me?.displayName || me?.email || null;

  const filteredSections = () => {
    switch (filter) {
      case "betting": return [{ title: "Betting Games", games: BETTING_GAMES }];
      case "pattern": return [{ title: "Pattern Recognition", games: PATTERN_GAMES }];
      case "training": return [{ title: "Training Games", games: TRAINING_GAMES }];
      default: return [
        { title: "Competitive", games: COMPETITIVE_GAMES },
        { title: "RPG & Battle", games: ROOSTER_GAMES },
        { title: "Training & Simulation", games: TRAINING_GAMES },
        { title: "Betting Games", games: BETTING_GAMES },
        { title: "Pattern Recognition", games: PATTERN_GAMES },
      ];
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />

      <main id="main-content" className="flex-1">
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
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                ) : null}
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  placeholder="Email"
                  required
                  className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                />
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
              {/* Global Progression + User Info */}
              <div className="grid gap-4 sm:grid-cols-2">
                <section className="glass-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div>
                      <p className="text-white font-semibold">{userLabel || "U2Algo Member"}</p>
                      <p className="text-xs text-slate-400">
                        u2Coin: <span className="text-yellow-300 font-bold">{(wallet?.balance ?? 0).toLocaleString()}</span>
                        <span className="text-slate-600 ml-1">(sanal para)</span>
                      </p>
                    </div>
                  </div>
                  <a
                    href="/wallet"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-xs font-semibold text-yellow-300 hover:bg-yellow-500/20 transition-colors"
                  >
                    Wallet
                  </a>
                </section>
                <GlobalProgress coinBalance={wallet?.balance} />
              </div>

              {/* New Achievement Notification */}
              {newAchievements.length > 0 && (
                <div className="glass-panel rounded-xl p-4 border border-yellow-500/20 bg-yellow-500/5 animate-fade-in">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-bold text-yellow-300">New Achievement{newAchievements.length > 1 ? "s" : ""} Unlocked!</p>
                    <button type="button" onClick={() => setNewAchievements([])} className="text-xs text-slate-500 hover:text-slate-300">Dismiss</button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {newAchievements.map((a) => (
                      <div key={a.id} className="flex items-center gap-2 rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                        <span className="text-xl">{a.icon}</span>
                        <div>
                          <p className="text-xs font-semibold text-white">{a.name}</p>
                          <p className="text-[10px] text-slate-400">{a.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Weekly Challenges */}
              <ChallengeWidget />

              {/* Active Bets */}
              <ActiveBets predictions={predictions} botBets={botBets} onRefresh={() => { refreshBets(); refreshBalance(); }} />

              {/* Filters */}
              <GameFilters value={filter} onChange={setFilter} />

              {/* Game Grids */}
              {filteredSections().map((section) => (
                <GameGrid key={section.title} title={section.title} games={section.games} />
              ))}

              {/* Leaderboard link */}
              <section className="glass-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between">
                <div>
                  <h3 className="text-white font-semibold">Leaderboard</h3>
                  <p className="text-xs text-slate-400">See top traders and your ranking</p>
                </div>
                <a
                  href="/leaderboard"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-xs font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
                >
                  View Rankings
                </a>
              </section>
            </div>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
