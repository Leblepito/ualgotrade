"use client";

import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import QuizEngine from "@/components/QuizEngine";
import type { Question } from "@/components/QuizEngine";
import DrWaveChat, { type DrWaveChatRef } from "@/components/DrWaveChat";
import { getMe, signOut, type MeResult } from "@/lib/auth";

const LESSONS = [
  {
    title: "Position Sizing",
    content: `Position sizing determines how much capital to risk on each trade. The core formula:

**Position Size = (Account Balance × Risk%) / |Entry Price - Stop Loss|**

Example: $10,000 account, 2% risk, entry at $100, SL at $95:
Position Size = ($10,000 × 0.02) / |$100 - $95| = $200 / $5 = 40 shares

Key rules:
- Never risk more than 2% per trade
- Adjust size based on volatility (ATR-based sizing)
- Smaller position = larger stop = more room for price noise`,
  },
  {
    title: "Maximum Drawdown",
    content: `Drawdown measures the peak-to-trough decline of your equity curve.

**Max Drawdown = (Peak Value - Trough Value) / Peak Value × 100%**

Example: Account peaks at $15,000, drops to $12,000:
Max DD = ($15,000 - $12,000) / $15,000 = 20%

Recovery math is brutal:
- 10% loss needs 11.1% gain to recover
- 20% loss needs 25% gain
- 50% loss needs 100% gain!

This is why kill switch at 15% drawdown is critical.`,
  },
  {
    title: "Kelly Criterion",
    content: `Kelly Criterion calculates the optimal bet size to maximize long-term growth.

**Kelly % = (Win Rate × Average Win - Loss Rate × Average Loss) / Average Win**

Simplified: **f = (bp - q) / b**
where b = win/loss ratio, p = win rate, q = 1 - p

Example: 55% win rate, average win $200, average loss $100:
b = 200/100 = 2, p = 0.55, q = 0.45
f = (2 × 0.55 - 0.45) / 2 = 0.325 = 32.5%

In practice, use **Half-Kelly** (16.25%) to reduce volatility.
Full Kelly is too aggressive for real trading.`,
  },
];

const QUIZ: Question[] = [
  { question: "You have a $20,000 account and risk 1% per trade. SL is $3 away from entry. How many shares?", options: ["66", "200", "100", "33"], correctIndex: 0, explanation: "($20,000 × 0.01) / $3 = $200 / $3 = 66.67, rounded down to 66 shares." },
  { question: "What is the maximum recommended risk per trade?", options: ["5%", "10%", "2%", "1%"], correctIndex: 2, explanation: "Standard risk management: max 2% of account per trade. Some aggressive traders use 3%, but 2% is the standard." },
  { question: "A 30% drawdown requires what gain to recover?", options: ["30%", "43%", "50%", "35%"], correctIndex: 1, explanation: "Recovery = 1 / (1 - DD) - 1 = 1/0.70 - 1 = 0.4286 = 42.86%, approximately 43%." },
  { question: "Kelly Criterion with 60% win rate and 1:1 risk:reward gives:", options: ["20%", "60%", "40%", "10%"], correctIndex: 0, explanation: "f = (1×0.60 - 0.40)/1 = 0.20 = 20%. Half-Kelly would be 10%." },
  { question: "Why use Half-Kelly instead of Full Kelly?", options: ["Reduces equity curve volatility", "Higher returns", "More trades per day", "Better win rate"], correctIndex: 0, explanation: "Half-Kelly gives ~75% of full Kelly growth with significantly less drawdown and volatility." },
  { question: "ATR-based position sizing uses ATR to determine:", options: ["Stop loss distance", "Entry price", "Win rate", "Timeframe"], correctIndex: 0, explanation: "ATR measures volatility. SL = Entry ± N × ATR. Wider ATR = wider SL = smaller position size." },
  { question: "Your kill switch triggers at 15% drawdown. Account was $50K, now at:", options: ["$42,500", "$45,000", "$40,000", "$47,500"], correctIndex: 0, explanation: "$50,000 × (1 - 0.15) = $50,000 × 0.85 = $42,500. Trading stops automatically." },
  { question: "Risk of ruin is highest when:", options: ["Risk per trade is too large relative to edge", "Using stop losses", "Trading trending markets", "Win rate > 60%"], correctIndex: 0, explanation: "Risk of ruin increases exponentially with position size. Even a positive edge goes to ruin with overbetting." },
  { question: "Consecutive losses with 2% risk per trade: how many to reach 20% drawdown?", options: ["10", "20", "11", "8"], correctIndex: 2, explanation: "It's not exactly 10 because each 2% loss is of the declining balance. 0.98^n = 0.80 → n ≈ 11." },
  { question: "Which factor does NOT affect position sizing?", options: ["Account balance", "Stop loss distance", "Risk percentage", "Chart timeframe"], correctIndex: 3, explanation: "Position size = (Balance × Risk%) / SL distance. Chart timeframe affects SL distance indirectly via ATR, but isn't a direct input." },
];

export default function RiskManagementPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeLesson, setActiveLesson] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [drWaveOpen, setDrWaveOpen] = useState(false);
  const drWaveRef = useRef<DrWaveChatRef>(null);

  const handleRequestHint = (question: string, wrongAnswer: string, correctAnswer: string) => {
    drWaveRef.current?.sendHint(question, wrongAnswer, correctAnswer);
  };

  useEffect(() => {
    (async () => { try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); } })();
  }, []);

  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;

  if (loading) return (<div className="min-h-screen flex flex-col"><SiteNav userLabel={userLabel} /><main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main><SiteFooter /></div>);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <a href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">&larr; Back to School</a>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-red-500 flex items-center justify-center text-sm font-bold text-white">RM</div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-amber-400/80">Module 4</p>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">Risk Management</h1>
              </div>
            </div>
            <p className="text-sm text-slate-300">Position sizing, drawdown math, Kelly Criterion. The foundation of surviving in markets.</p>
          </section>

          {/* Lesson Nav */}
          <div className="flex gap-2 flex-wrap">
            {LESSONS.map((l, i) => (
              <button key={i} type="button" onClick={() => { setActiveLesson(i); setShowQuiz(false); }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${activeLesson === i && !showQuiz ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"}`}>
                {l.title}
              </button>
            ))}
            <button type="button" onClick={() => setShowQuiz(true)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${showQuiz ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30" : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"}`}>
              Quiz (10 Questions)
            </button>
          </div>

          {/* Lesson Content */}
          {!showQuiz && (
            <section className="glass-panel rounded-2xl p-5 sm:p-7">
              <h2 className="text-lg font-bold text-white mb-4">{LESSONS[activeLesson].title}</h2>
              <div className="prose prose-invert prose-sm max-w-none">
                {LESSONS[activeLesson].content.split("\n\n").map((para, i) => (
                  <p key={i} className="text-sm text-slate-300 leading-relaxed mb-3 whitespace-pre-line">
                    {para.split("**").map((part, j) =>
                      j % 2 === 1 ? <strong key={j} className="text-white font-semibold">{part}</strong> : part
                    )}
                  </p>
                ))}
              </div>
              <div className="flex justify-between mt-6 pt-4 border-t border-white/5">
                <button type="button" onClick={() => setActiveLesson((l) => Math.max(0, l - 1))} disabled={activeLesson === 0}
                  className="text-xs text-slate-400 hover:text-white disabled:opacity-30 transition-colors">&larr; Previous</button>
                <button type="button" onClick={() => { if (activeLesson < LESSONS.length - 1) setActiveLesson((l) => l + 1); else setShowQuiz(true); }}
                  className="text-xs text-cyan-300 hover:text-cyan-200 transition-colors">{activeLesson < LESSONS.length - 1 ? "Next Lesson \u2192" : "Take Quiz \u2192"}</button>
              </div>

              {/* Game Practice Link */}
              {activeLesson === LESSONS.length - 1 && (
                <div className="glass-card rounded-xl p-4 flex items-center justify-between mt-4">
                  <div>
                    <p className="text-sm font-semibold text-white">Practice with a Game</p>
                    <p className="text-xs text-slate-400">Reinforce what you learned in an interactive game</p>
                  </div>
                  <a
                    href="https://games.u2algo.com/swing-tycoon"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-xs font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
                  >
                    Play Swing Tycoon
                  </a>
                </div>
              )}
            </section>
          )}

          {/* Quiz */}
          {showQuiz && (
            <QuizEngine
              title="Risk Management Quiz"
              questions={QUIZ}
              onRequestHint={handleRequestHint}
              suggestedNextModule={{ title: "Portfolio Theory", href: "/modules/portfolio-theory" }}
            />
          )}
        </div>
      </main>
      <DrWaveChat
        ref={drWaveRef}
        open={drWaveOpen}
        onClose={() => setDrWaveOpen(false)}
        onOpen={() => setDrWaveOpen(true)}
        userId={me?.userId}
      />
      <SiteFooter />
    </div>
  );
}
