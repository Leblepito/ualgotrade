"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import SiteFooter from "@/components/SiteFooter";
import SiteNav from "@/components/SiteNav";
import DrWaveChat from "@/components/DrWaveChat";
import { getMe, signIn, signOut, signUp, type MeResult } from "@/lib/auth";

const lessons = [
  {
    title: "Support & Resistance",
    level: "Beginner",
    icon: "S/R",
    color: "cyan",
    items: [
      "Find valid support and resistance zones with repeatable rules.",
      "Separate bounce context from breakout context.",
      "Avoid late entries directly into key levels.",
    ],
  },
  {
    title: "Fibonacci Retracements",
    level: "Beginner",
    icon: "FIB",
    color: "yellow",
    items: [
      "Draw retracements from swing high to swing low correctly.",
      "Identify 38.2%, 50%, and 61.8% as key decision zones.",
      "Combine Fibonacci with S/R for confluence entries.",
    ],
  },
  {
    title: "Elliott Wave Essentials",
    level: "Intermediate",
    icon: "EW",
    color: "purple",
    items: [
      "Understand impulse and correction structure (1-5 and A-B-C).",
      "Recognize common Wave 5 and C completion behavior.",
      "Use practical invalidation logic to avoid weak setups.",
    ],
  },
  {
    title: "MACD & Divergence",
    level: "Intermediate",
    icon: "DIV",
    color: "emerald",
    items: [
      "Read MACD histogram and signal line crossovers.",
      "Identify regular and hidden divergence patterns.",
      "Combine divergence with trend analysis for entries.",
    ],
    href: "/modules/macd-mastery",
  },
  {
    title: "Risk Management",
    level: "Intermediate",
    icon: "RM",
    color: "yellow",
    items: [
      "Calculate position sizing with the 2% rule.",
      "Understand drawdown math and recovery requirements.",
      "Apply Kelly Criterion and Half-Kelly for bet sizing.",
    ],
    href: "/modules/risk-management",
  },
  {
    title: "How the Bot Works",
    level: "Intermediate",
    icon: "BOT",
    color: "cyan",
    items: [
      "Understand Elliott Wave + SMC dual-framework scanning.",
      "Learn the consensus mechanism: how AI agents vote on trades.",
      "Master risk management: SL/TP, position sizing, kill switch.",
    ],
    href: "/modules/bot-how-it-works",
  },
  {
    title: "Portfolio Theory",
    level: "Advanced",
    icon: "PT",
    color: "purple",
    items: [
      "Measure correlation between assets for diversification.",
      "Calculate and interpret Sharpe and Sortino ratios.",
      "Construct portfolios using risk budgeting principles.",
    ],
    href: "/modules/portfolio-theory",
  },
  {
    title: "Multi-Timeframe Analysis",
    level: "Intermediate",
    icon: "TF",
    color: "blue",
    items: [
      "Learn top-down analysis from weekly to 15-minute charts.",
      "Score timeframe alignment for high-probability setups.",
      "Time entries using higher TF trend + lower TF triggers.",
    ],
    href: "/modules/multi-timeframe",
  },
  {
    title: "Trading Psychology",
    level: "Intermediate",
    icon: "TP",
    color: "yellow",
    items: [
      "Overcome FOMO, FUD, and revenge trading patterns.",
      "Build a disciplined trading plan with strict rules.",
      "Manage loss aversion and sunk cost psychology.",
    ],
    href: "/modules/trading-psychology",
  },
  {
    title: "Advanced Strategies",
    level: "Advanced",
    icon: "AS",
    color: "rose",
    items: [
      "Mean reversion vs trend following — when to use which.",
      "Multi-indicator confluence for high-probability setups.",
      "Breakout strategies with volume confirmation + hedging.",
    ],
    href: "/modules/advanced-strategies",
  },
  {
    title: "Market Structure: MSB / OB / BB",
    level: "Advanced",
    icon: "SMC",
    color: "rose",
    items: [
      "Use market structure breaks to confirm directional bias.",
      "Read order blocks and breaker blocks in context.",
      "Combine structure with S/R for higher-quality entries.",
    ],
  },
];

const COLOR_MAP: Record<string, { badge: string; icon: string }> = {
  cyan: { badge: "border-cyan-400/40 bg-cyan-500/10 text-cyan-200", icon: "from-cyan-400 to-blue-500" },
  yellow: { badge: "border-yellow-400/40 bg-yellow-500/10 text-yellow-200", icon: "from-yellow-400 to-orange-500" },
  purple: { badge: "border-purple-400/40 bg-purple-500/10 text-purple-200", icon: "from-purple-400 to-pink-500" },
  emerald: { badge: "border-emerald-400/40 bg-emerald-500/10 text-emerald-200", icon: "from-emerald-400 to-teal-500" },
  rose: { badge: "border-rose-400/40 bg-rose-500/10 text-rose-200", icon: "from-rose-400 to-red-500" },
  blue: { badge: "border-blue-400/40 bg-blue-500/10 text-blue-200", icon: "from-blue-400 to-indigo-500" },
};

type AuthMode = "signin" | "signup";

export default function SchoolPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drWaveOpen, setDrWaveOpen] = useState(false);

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

  const isPaid = useMemo(
    () => (me?.planCode || "free") === "pro" || (me?.planCode || "free") === "premium",
    [me]
  );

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
  const planLabel = (me?.planCode || "free").toUpperCase();

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} onSignOut={me ? handleSignOut : undefined} />

      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 mb-6 sm:mb-8 animate-fade-in">
            <p className="text-xs sm:text-sm uppercase tracking-[0.2em] text-cyan-300/80 mb-2">U2Algo Academy</p>
            <h1 className="font-space text-2xl sm:text-4xl font-bold text-white leading-tight">
              Trading School: <span className="text-gradient">11 Core Modules</span>
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-3xl">
              Master support &amp; resistance, Fibonacci, Elliott Waves, divergence, risk management, portfolio theory, and Smart Money Concepts.
              Pro and Premium plans unlock all modules. Dr. Wave AI tutor is free for all users.
            </p>
          </section>

          {loading ? (
            <section className="glass-panel rounded-2xl p-5 sm:p-7 text-slate-300">Loading account...</section>
          ) : !me ? (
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
              <section className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-white font-semibold">{userLabel || "U2Algo Member"}</p>
                  <p className="text-xs sm:text-sm text-slate-400">Current plan: {planLabel}</p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href="/certificates"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 bg-white/5 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                  >
                    🎓 Certificates
                  </a>
                  <button
                    type="button"
                    onClick={() => setDrWaveOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
                  >
                    <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-bold">DW</span>
                    Ask Dr. Wave
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="sm:hidden rounded-xl border border-white/15 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-800/70 transition-colors"
                  >
                    Sign Out
                  </button>
                </div>
              </section>

              {!isPaid ? (
                <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-5">
                  <p className="font-semibold text-amber-200">Upgrade Required</p>
                  <p className="text-sm text-amber-100/80 mt-1">
                    School modules are available for Pro and Premium users. Dr. Wave AI tutor is available to all signed-in users.
                  </p>
                  <a
                    href="https://u2algo.com/pricing"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex mt-3 text-sm font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    Open pricing
                  </a>
                </section>
              ) : null}

              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {lessons.map((lesson) => {
                  const colors = COLOR_MAP[lesson.color] ?? COLOR_MAP.cyan;
                  const card = (
                    <article key={lesson.title} className={`relative glass-card rounded-2xl p-4 sm:p-5 overflow-hidden${lesson.href && isPaid ? " hover:border-white/20 transition-colors" : ""}`}>
                      {!isPaid ? (
                        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center z-10">
                          <span className="rounded-full border border-white/20 px-3 py-1 text-xs font-semibold text-slate-200">
                            Locked
                          </span>
                        </div>
                      ) : null}

                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${colors.icon} flex items-center justify-center text-[10px] font-bold text-white`}>
                            {lesson.icon}
                          </div>
                          <h2 className="text-lg sm:text-xl font-semibold text-white">{lesson.title}</h2>
                        </div>
                        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${colors.badge}`}>
                          {lesson.level}
                        </span>
                      </div>
                      <ul className="space-y-2 text-sm text-slate-300">
                        {lesson.items.map((item) => (
                          <li key={item} className="leading-relaxed flex gap-2">
                            <span className="text-slate-500 mt-0.5 shrink-0">&bull;</span>
                            {item}
                          </li>
                        ))}
                      </ul>
                      {lesson.href && isPaid ? (
                        <p className="mt-3 text-xs text-cyan-400/70">Click to start &rarr;</p>
                      ) : null}
                    </article>
                  );
                  if (lesson.href && isPaid) {
                    return <a key={lesson.title} href={lesson.href} className="block no-underline">{card}</a>;
                  }
                  return card;
                })}
              </section>
            </div>
          )}
        </div>
      </main>

      <SiteFooter />

      {/* Dr. Wave AI Tutor */}
      <DrWaveChat open={drWaveOpen} onClose={() => setDrWaveOpen(false)} userId={me?.userId} />

      {/* Floating Dr. Wave button (visible when chat is closed and user is logged in) */}
      {me && !drWaveOpen && (
        <button
          type="button"
          onClick={() => setDrWaveOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg shadow-cyan-500/30 flex items-center justify-center text-white font-bold text-sm hover:scale-110 transition-transform"
          title="Ask Dr. Wave"
        >
          DW
        </button>
      )}
    </div>
  );
}
