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
    title: "Correlation & Diversification",
    content: `Correlation measures how two assets move relative to each other, ranging from -1 to +1.

**Correlation coefficients:**
- +1.0: Perfect positive (move together exactly)
- 0: No relationship
- -1.0: Perfect negative (move opposite)

Crypto example: BTC and ETH correlation ≈ 0.85 (high positive).
BTC and Gold ≈ 0.1-0.3 (low positive, sometimes negative).

**Diversification benefit**: combining assets with low correlation reduces portfolio variance without proportionally reducing expected return.

True diversification means holding assets that don't all crash together. In crypto, most alts correlate heavily with BTC during crashes — this is "correlation convergence to 1" in crisis.`,
  },
  {
    title: "Sharpe Ratio",
    content: `Sharpe Ratio measures risk-adjusted return — how much excess return you earn per unit of risk.

**Sharpe = (Portfolio Return - Risk-Free Rate) / Portfolio Standard Deviation**

Example: 25% annual return, 3% risk-free rate, 20% stdev:
Sharpe = (0.25 - 0.03) / 0.20 = 1.10

Interpretation:
- < 0.5: Poor
- 0.5-1.0: Acceptable
- 1.0-2.0: Good
- > 2.0: Excellent (verify — may be overfitting)

**Sortino Ratio** is similar but only penalizes downside deviation (more relevant for trading since upside volatility is good).

In backtesting: if Sharpe > 2 on historical data, be skeptical — likely overfitted or look-ahead bias.`,
  },
  {
    title: "Portfolio Construction",
    content: `Modern Portfolio Theory (MPT) finds the "efficient frontier" — maximum return for each level of risk.

**Key principles:**
1. **Asset allocation > stock picking**: 90% of portfolio variance comes from allocation, not individual trades
2. **Rebalancing**: periodically return to target weights. Forces buy-low, sell-high
3. **Risk budgeting**: allocate risk, not just capital

**Crypto portfolio example:**
- 50% BTC (low volatility anchor)
- 25% ETH (smart contracts exposure)
- 15% large-cap alts (SOL, BNB — sector diversification)
- 10% stablecoins (dry powder for dips)

**Max allocation rule**: no single asset > 25% of portfolio.
**Correlation check**: if adding an asset increases portfolio correlation above 0.7, the diversification benefit is minimal.`,
  },
];

const QUIZ: Question[] = [
  { question: "What does a correlation of -0.5 between BTC and an asset mean?", options: ["They tend to move in opposite directions", "They move together", "No relationship", "Perfect inverse"], correctIndex: 0, explanation: "-0.5 = moderate negative correlation. They tend to move opposite, but not perfectly." },
  { question: "Sharpe Ratio of 1.5 with 10% stdev means the excess return is:", options: ["15%", "10%", "1.5%", "5%"], correctIndex: 0, explanation: "Sharpe × Stdev = Excess Return. 1.5 × 10% = 15% excess return (above risk-free rate)." },
  { question: "During a market crash, crypto correlations tend to:", options: ["Converge toward 1.0", "Drop to 0", "Become negative", "Stay the same"], correctIndex: 0, explanation: "In crisis, correlations converge to 1 — everything sells together. This is why 'diversified' crypto portfolios still crash." },
  { question: "What percentage of portfolio variance is explained by asset allocation?", options: ["90%", "50%", "10%", "75%"], correctIndex: 0, explanation: "Brinson, Hood, Beebower study: ~90% of portfolio variance comes from allocation, not individual security selection." },
  { question: "Sortino Ratio differs from Sharpe by using:", options: ["Downside deviation only", "Total variance", "Maximum drawdown", "Win rate"], correctIndex: 0, explanation: "Sortino only penalizes downside volatility. Upside deviation (good thing) isn't penalized." },
  { question: "A Sharpe Ratio of 3.0 in a backtest most likely indicates:", options: ["Overfitting or data snooping", "Exceptional strategy", "Low volatility", "Perfect risk management"], correctIndex: 0, explanation: "Sharpe > 2 in backtests is suspicious. Real-world strategies rarely sustain > 2 long-term." },
  { question: "Rebalancing a portfolio forces you to:", options: ["Buy low, sell high", "Buy high, sell low", "Hold forever", "Add more risk"], correctIndex: 0, explanation: "Rebalancing sells winners (high) and buys underperformers (low), mechanically enforcing mean reversion." },
  { question: "Maximum single-asset allocation recommended is:", options: ["25%", "50%", "10%", "75%"], correctIndex: 0, explanation: "No single asset should exceed 25% of portfolio. Concentration risk = single point of failure." },
  { question: "Adding a high-correlation (0.9) asset to your portfolio provides:", options: ["Minimal diversification benefit", "Maximum diversification", "Risk reduction of 50%", "Zero correlation benefit"], correctIndex: 0, explanation: "0.9 correlation means the asset moves almost identically. Minimal diversification — almost just adding more of the same risk." },
  { question: "Risk budgeting allocates what instead of just capital?", options: ["Risk contribution per asset", "Dollar amounts", "Number of trades", "Time in market"], correctIndex: 0, explanation: "Risk budgeting ensures each asset contributes a target amount of risk, not just capital. Prevents volatile assets from dominating." },
];

export default function PortfolioTheoryPage() {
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
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-sm font-bold text-white">PT</div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-blue-400/80">Module 9</p>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">Portfolio Theory</h1>
              </div>
            </div>
            <p className="text-sm text-slate-300">Correlation, diversification, Sharpe ratio, and building portfolios that survive.</p>
          </section>

          <div className="flex gap-2 flex-wrap">
            {LESSONS.map((l, i) => (
              <button key={i} type="button" onClick={() => { setActiveLesson(i); setShowQuiz(false); }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${activeLesson === i && !showQuiz ? "bg-blue-500/20 text-blue-300 border border-blue-500/30" : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"}`}>
                {l.title}
              </button>
            ))}
            <button type="button" onClick={() => setShowQuiz(true)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${showQuiz ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30" : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"}`}>
              Quiz (10 Questions)
            </button>
          </div>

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
            </section>
          )}

          {showQuiz && (
            <QuizEngine
              title="Portfolio Theory Quiz"
              questions={QUIZ}
              onRequestHint={handleRequestHint}
              suggestedNextModule={{ title: "MACD Mastery", href: "/modules/macd-mastery" }}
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
