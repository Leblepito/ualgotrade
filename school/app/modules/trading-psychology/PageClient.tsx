"use client";

import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import QuizEngine from "@/components/QuizEngine";
import type { Question } from "@/components/QuizEngine";
import DrWaveChat, { type DrWaveChatRef } from "@/components/DrWaveChat";
import { getMe, signOut, type MeResult } from "@/lib/auth";

// ─── Lesson content ────────────────────────────────────────────────────────────

const LESSONS = [
  {
    title: "Why Emotional Trading is Dangerous",
    content: `The market doesn't care about your feelings. This is the first truth every trader must accept. Your emotions — fear, greed, hope, regret — evolved to protect you in social and physical environments. Trading markets are none of those things. In markets, emotional reactions consistently produce the wrong action at the wrong time.

**FOMO (Fear Of Missing Out): chasing what already moved**
BTC pumps 15% in 1 hour. You had no position. Watching the candles fly upward, you feel urgency — "I need to get in before it goes higher." You buy at the top. Within 4 hours, it retraces 10% back to where it started. You are now down 10% on a trade you took with no setup, no plan, and no edge. FOMO trades skip the analysis and go straight to the emotion.
Fix: if you missed the entry, wait for the next setup. There is always another trade. Missing an opportunity costs you nothing. A bad trade costs you capital.

**FUD (Fear, Uncertainty, Doubt): reacting to headlines instead of data**
A negative headline drops on a major exchange. Before you can analyze the actual impact, you panic-sell your entire position at a loss. Two hours later, price recovers fully. The headline was temporary noise.
Fix: before acting on any news, check the actual data — on-chain metrics, funding rates, open interest, volume profile. Sentiment-driven price moves often reverse. Headlines are written to generate clicks, not to help you trade.

**Revenge Trading: trying to make back a loss immediately**
You lose 3% on a trade that hit your stop loss cleanly. You feel angry — "that was a bad beat." You immediately enter the next trade with doubled position size, no setup, to "make it back." You lose another 5%. You are now down 8% from two decisions made under emotional stress, not analysis.
Fix: after a loss, stop trading for at least 30 minutes. Walk away from the screen. Come back and review the trade objectively: did you follow your plan? If yes, the loss was acceptable — the market simply disagreed. If no, identify the deviation and move on.

**Overconfidence: winning streak leading to excess risk**
Five winning trades in a row. You feel invincible. "I've figured it out." On the sixth trade you increase your leverage 3x beyond normal. One trade moving against you wipes all previous gains plus 15% more. Win streaks do not predict future results. Markets are probabilistic, not deterministic.
Fix: stick to your risk rules regardless of recent results. After a winning streak, consciously check your position size — revert to base sizing if you have drifted upward.`,
  },
  {
    title: "Trading Plan and Discipline",
    content: `A trading plan is a decision made in advance, when you are calm, analytical, and objective. Discipline is the ability to execute that plan when you are in the trade, emotional, and biased. The gap between plan and execution is where most traders lose money.

**The six components of a valid trading plan**

1. **Market bias** — are you looking long, short, or staying flat today? Derived from higher-timeframe analysis. If the 4H is in a downtrend, you should not be looking for longs on the 15M — this is bias alignment.

2. **Entry trigger** — the specific, observable conditions that must occur before you enter. Not "it looks good." Specific: "RSI crosses back above 30 on the 1H after a bullish MACD crossover." If you cannot state your entry in one sentence with observable conditions, you do not have an entry trigger.

3. **Stop loss** — defined before entry, never moved further from entry. The SL level is based on market structure (swing low/high, order block) — not on how much you are willing to lose. SL first, then calculate position size.

4. **Take profit** — at minimum a 1.5:1 reward-to-risk ratio for TP1. TP2 optional at a higher R:R with partial position. Having no TP and "letting it run" sounds good; in practice it leads to giving back profits because you never define when you are done.

5. **Position size** — calculated from account balance, risk percentage, and SL distance. Formula: Position Size = (Account Balance × Risk%) / |Entry − SL|. Never adjusted upward because "you feel confident."

6. **Maximum daily trades** — a hard cap that prevents overtrading. Example: 5 trades maximum per day. After 5 trades, the session ends regardless of opportunities seen.

**"Plan the trade, trade the plan"**
Deviating from your plan mid-trade — widening the SL "just a little," moving the TP because "it looks like it will go further" — is the single most common mistake. Every deviation is a bet that your in-the-moment emotional judgment is better than your calm pre-trade analysis. It almost never is.

**The trade journal**
Every trade gets logged: entry price, SL, TP, position size, reason for entry, emotion before entry (scale 1-10 confidence, 1-10 stress), result, and post-trade note. After 50 trades, patterns emerge: "I always lose when I trade after 11 PM." "My win rate on Mondays is 30%." "I revenge trade most after a loss on BTC." The journal reveals your actual behavioral patterns — data you cannot access without records.

**The best traders are boring**
They execute the same playbook, with the same risk rules, in the same way, repeatedly. They do not improvise. They do not have creative sessions. They show up, check the plan, wait for the setup, execute if conditions are met, exit at predefined levels. Boring, consistent, profitable.`,
  },
  {
    title: "Risk Tolerance and Position Sizing Psychology",
    content: `Risk tolerance is not just a financial number — it is a psychological one. Your actual risk tolerance is the amount you can lose on a single trade without it affecting your decision-making on the next trade. If a loss changes how you feel, how you trade, or how much you risk next time, your position size was too large.

**The sleep test**
If your open position prevents you from sleeping — if you are checking your phone at 3 AM, if you wake up anxious — your position size exceeds your psychological comfort zone. This is not a sign of weakness. It is critical self-knowledge. Reduce position size until a losing trade causes mild disappointment, not distress.

**Psychological risk tiers**
The same percentage loss hits different people differently. A general framework:
- **Conservative (0.5–1% per trade):** low stress, recommended for new traders, building consistency
- **Standard (1–2% per trade):** balanced stress level, appropriate for experienced traders with a proven edge
- **Aggressive (2–3% per trade):** high stress, experienced traders only, acceptable only with documented edge over 200+ trades

Never risk money you cannot afford to lose. Trading capital should be money that, if entirely lost, does not affect your standard of living. Trading under financial pressure produces fear-based decisions. Fear-based decisions are almost always wrong.

**After a losing streak: size down, not up**
When you have lost three consecutive trades, the instinct is to increase size to recover faster. This instinct is reliably wrong. A losing streak may indicate: market conditions that do not suit your strategy, a temporary deviation in your execution, or random variance. Increasing size magnifies all three problems. The correct response is: reduce size by 50% until you string together three winning trades at the smaller size, then scale back.

**The gambler's fallacy in trading**
"I've lost 4 in a row, I'm due for a win." Each trade is an independent event. Your previous losses provide zero predictive information about the next trade's outcome. Markets do not owe you a recovery trade.

**Paper trading and demo accounts**
Before risking real money on any strategy, complete a minimum of 100 demo trades under real market conditions. Not simulated, not back-tested — forward-tested on a demo account with real-time data. 100 trades is the minimum sample for win rate, average R:R, and maximum drawdown to become statistically meaningful. Skipping this step is not boldness. It is paying the market for education you could have received for free.

**Never let a single trade define your day**
If your morning trade is a loss, the afternoon trades are not "recovery missions." They are independent events evaluated on their own merits. One bad trade does not justify taking substandard setups to compensate.`,
  },
  {
    title: "Managing Losses — Loss Aversion and Sunk Cost",
    content: `Losses are inevitable in trading. A strategy with a 55% win rate and 2:1 reward-to-risk still loses 45 out of every 100 trades. How you manage those losses — psychologically and mechanically — determines whether you survive and grow, or blow up.

**Loss aversion: why losses feel disproportionately painful**
Daniel Kahneman and Amos Tversky demonstrated that losing $100 produces approximately twice the psychological pain of the pleasure from gaining $100. This asymmetry is hardwired into human psychology. In trading, it causes two systematic errors: holding losing positions too long (hoping they will recover to avoid crystallizing the loss), and cutting winning positions too early (taking profit early to lock in the "good feeling" of a win before it disappears). Both behaviors destroy expectancy.
Fix: remove the discretion. Pre-set your SL and TP and let them execute automatically. The goal is to make the decision once, calmly, before you are in the trade — then let the market resolve it.

**The sunk cost fallacy: "I can't close now, I've already lost $500"**
The $500 loss is already real. It exists whether you close or not. The only question that matters: "If I had no position right now, would I enter this trade at the current price with the current setup?" If the honest answer is no — close it. The loss happened the moment price moved against you. Staying in the trade is not recovering that loss; it is risking additional capital to avoid acknowledging it.

**Accepting losses as business costs**
A restaurant loses money on some customers. A law firm loses some cases. Losses are a known, expected cost of operating. A trading strategy with a documented positive expectancy produces losses regularly — that is normal. The question is not whether a trade was a loss, but whether you executed your plan correctly. A loss where you followed your plan is a good trade. A win where you deviated from your plan is a dangerous trade — it reinforces bad behavior.

**Stop loss discipline: the non-negotiable rule**
Never move your stop loss further away from your entry price. This is the single most destructive habit in retail trading. When you move your SL further out because "it's almost there," you are abandoning your original analysis and replacing it with hope. Each time price approaches your SL, you feel pressure to move it again. The trade that was a controlled -2% loss becomes an uncontrolled -12% loss.
Moving SL toward entry (to breakeven after TP1 fills) is correct risk management. Moving SL away from entry is always wrong.

**Equity curve thinking: zoom out**
Individual trades are noise. Your equity curve over 100+ trades is signal. A 10-trade sample — even a bad one — is statistically meaningless. A week of losses followed by two weeks of wins is normal variance in a positive-expectancy system. Focus on: am I following my plan? Is my risk per trade consistent? Is my win rate and R:R over 100+ trades consistent with backtested expectations? If yes, continue. Do not change a working system because of a short losing streak.`,
  },
];

// ─── Quiz ──────────────────────────────────────────────────────────────────────

const QUIZ: Question[] = [
  {
    question:
      "BTC just pumped 12% in 1 hour. You had no position. What should you do?",
    options: [
      "Buy immediately — don't miss out!",
      "Wait for a pullback and proper entry setup",
      "Short it because it went up too fast",
      "Buy with maximum leverage",
    ],
    correctIndex: 1,
    explanation:
      "Chasing a pump is FOMO. The disciplined approach is waiting for a pullback to a support level and entering with a proper setup.",
  },
  {
    question: "You just lost 3 trades in a row. What's the correct response?",
    options: [
      "Double position size on next trade to recover",
      "Take a break, review trades objectively, reduce size",
      "Stop trading forever",
      "Switch to a completely different strategy",
    ],
    correctIndex: 1,
    explanation:
      "After consecutive losses: step back, review if you followed your plan, reduce position size by 50%. Never revenge trade.",
  },
  {
    question: "Your stop loss is about to get hit. You should:",
    options: [
      "Move the SL further away to give it room",
      "Cancel the SL entirely",
      "Let it execute as planned",
      "Add to the losing position",
    ],
    correctIndex: 2,
    explanation:
      "Never move SL away from entry. Your SL was set for a reason based on your analysis. Let it execute. 'Hope is not a strategy.'",
  },
  {
    question: "A trading plan should include all EXCEPT:",
    options: [
      "Entry criteria",
      "Stop loss level",
      "How you'll feel during the trade",
      "Position size calculation",
    ],
    correctIndex: 2,
    explanation:
      "A trading plan includes entry, SL, TP, and position size — all objective. Emotions are managed separately through discipline, not included in the plan.",
  },
  {
    question:
      "You've held a losing position for 3 days hoping it will recover. This is:",
    options: [
      "Patience",
      "Sunk cost fallacy",
      "Smart position management",
      "Dollar-cost averaging",
    ],
    correctIndex: 1,
    explanation:
      "Holding a loser because 'you've already lost too much to close' is the sunk cost fallacy. Ask: would you enter this trade RIGHT NOW? If no — close it.",
  },
  {
    question: "Loss aversion means:",
    options: [
      "You avoid all losses perfectly",
      "Losing feels roughly 2x worse than an equal gain",
      "You always set stop losses",
      "You never take risks",
    ],
    correctIndex: 1,
    explanation:
      "Kahneman & Tversky showed losses feel ~2x more painful than equivalent gains. This makes traders hold losers too long and cut winners too short.",
  },
  {
    question: "After 5 winning trades, you should:",
    options: [
      "Increase leverage — you're on a hot streak",
      "Maintain the same position size and risk rules",
      "Risk your entire account on the next trade",
      "Skip the next trade to lock in profits",
    ],
    correctIndex: 1,
    explanation:
      "Overconfidence after wins is dangerous. Past results don't predict future outcomes. Maintain discipline and stick to your base position size.",
  },
  {
    question: "The 'sleep test' for position sizing means:",
    options: [
      "Only trade during market hours",
      "If your position keeps you awake, it's too large",
      "Sleep 8 hours before trading",
      "Set alerts so you can sleep",
    ],
    correctIndex: 1,
    explanation:
      "If your open position causes anxiety or keeps you awake, your position size exceeds your psychological comfort zone. Reduce it.",
  },
  {
    question: "How many demo trades should you complete before going live?",
    options: ["5–10", "20–30", "50", "At least 100"],
    correctIndex: 3,
    explanation:
      "Minimum 100 demo trades gives you statistical significance about your strategy's win rate, average R:R, and drawdown before risking real money.",
  },
  {
    question:
      "A trader with a 45% win rate and 2.5:1 reward-to-risk ratio is:",
    options: [
      "Losing money overall",
      "Profitable — expectancy is positive",
      "Breaking even",
      "It depends on the market",
    ],
    correctIndex: 1,
    explanation:
      "Expectancy = (0.45 × 2.5) − (0.55 × 1) = 1.125 − 0.55 = 0.575 per unit risked. Positive expectancy = profitable over time despite losing more trades than winning.",
  },
];

// ─── Component ─────────────────────────────────────────────────────────────────

export default function TradingPsychologyClient() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeLesson, setActiveLesson] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [drWaveOpen, setDrWaveOpen] = useState(false);
  const drWaveRef = useRef<DrWaveChatRef>(null);

  const handleRequestHint = (
    question: string,
    wrongAnswer: string,
    correctAnswer: string,
  ) => {
    setDrWaveOpen(true);
    drWaveRef.current?.sendHint(question, wrongAnswer, correctAnswer);
  };

  useEffect(() => {
    (async () => {
      try {
        setMe(await getMe());
      } catch {
        setMe(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setMe(null);
  };

  const userLabel = me?.displayName || me?.email || null;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNav userLabel={userLabel} />
        <main className="flex-1 flex items-center justify-center">
          <p className="text-slate-400">Loading...</p>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">

          {/* ── Header ── */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <a
              href="/"
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block"
            >
              &larr; Back to School
            </a>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-sm font-bold text-white">
                TP
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-amber-400/80">
                  Module 7
                </p>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
                  Trading Psychology
                </h1>
              </div>
            </div>
            <p className="text-sm text-slate-300">
              Master the mental game of trading — overcome FOMO, revenge trading, and emotional
              decision-making with disciplined strategies and proven frameworks.
            </p>
          </section>

          {/* ── Lesson Nav ── */}
          <div className="flex gap-2 flex-wrap">
            {LESSONS.map((l, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setActiveLesson(i);
                  setShowQuiz(false);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  activeLesson === i && !showQuiz
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                    : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"
                }`}
              >
                {l.title}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowQuiz(true)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                showQuiz
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                  : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"
              }`}
            >
              Quiz (10 Questions)
            </button>
          </div>

          {/* ── Lesson Content ── */}
          {!showQuiz && (
            <section className="glass-panel rounded-2xl p-5 sm:p-7">
              <h2 className="text-lg font-bold text-white mb-4">
                {LESSONS[activeLesson].title}
              </h2>

              {/* Lesson text */}
              <div className="prose prose-invert prose-sm max-w-none">
                {LESSONS[activeLesson].content.split("\n\n").map((para, i) => (
                  <p
                    key={i}
                    className="text-sm text-slate-300 leading-relaxed mb-3 whitespace-pre-line"
                  >
                    {para.split("**").map((part, j) =>
                      j % 2 === 1 ? (
                        <strong key={j} className="text-white font-semibold">
                          {part}
                        </strong>
                      ) : (
                        part
                      ),
                    )}
                  </p>
                ))}
              </div>

              {/* Psychology callout — replaces chart for this module */}
              <div className="mt-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                <p className="text-xs text-amber-400/80 uppercase tracking-widest mb-2 font-semibold">
                  Key Principle
                </p>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {activeLesson === 0 &&
                    "The market doesn't care about your feelings. Every emotional reaction — FOMO, panic, revenge — is a signal to pause, not act. Your edge comes from analysis, not impulse."}
                  {activeLesson === 1 &&
                    "A plan made when you are calm is always superior to a decision made when you are in a trade. Write the plan before you enter. Execute it without deviation."}
                  {activeLesson === 2 &&
                    "Your position size must match your psychological tolerance, not just your financial tolerance. The right size is the largest size at which a loss leaves your trading behavior unchanged."}
                  {activeLesson === 3 &&
                    "Losses are a known cost of trading. A 55% win rate with 2:1 R:R is profitable — it still loses 45 out of 100 trades. Judge your trades by plan adherence, not outcome."}
                </p>
              </div>

              {/* Prev / Next navigation */}
              <div className="flex justify-between mt-6 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setActiveLesson((l) => Math.max(0, l - 1))}
                  disabled={activeLesson === 0}
                  className="text-xs text-slate-400 hover:text-white disabled:opacity-30 transition-colors"
                >
                  &larr; Previous
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeLesson < LESSONS.length - 1) {
                      setActiveLesson((l) => l + 1);
                    } else {
                      setShowQuiz(true);
                    }
                  }}
                  className="text-xs text-cyan-300 hover:text-cyan-200 transition-colors"
                >
                  {activeLesson < LESSONS.length - 1
                    ? "Next Lesson \u2192"
                    : "Take Quiz \u2192"}
                </button>
              </div>
            </section>
          )}

          {/* ── Quiz ── */}
          {showQuiz && (
            <QuizEngine
              title="Trading Psychology Quiz"
              questions={QUIZ}
              onRequestHint={handleRequestHint}
              suggestedNextModule={{
                title: "Advanced Strategies",
                href: "/modules/advanced-strategies",
              }}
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
