"use client";

import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import QuizEngine from "@/components/QuizEngine";
import type { Question } from "@/components/QuizEngine";
import DrWaveChat, { type DrWaveChatRef } from "@/components/DrWaveChat";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import InteractiveChart, {
  SAMPLE_CANDLES_MULTI_TF,
  SAMPLE_CANDLES_UPTREND,
} from "@/components/InteractiveChart";

// ─── Lesson data ──────────────────────────────────────────────────────────────

const LESSONS = [
  {
    title: "What is a Timeframe?",
    content: `A timeframe determines how much price data each candle represents. A 1-hour candle, for example, shows the open, high, low, and close for one full hour of trading activity.

**Common timeframes and their uses:**
- **1m, 5m:** Scalping — positions held for minutes to hours, high frequency
- **15m, 1H:** Day trading — positions held for hours, intraday moves
- **4H:** Swing trading — positions held for days, catches multi-day moves
- **1D:** Position trading — positions held for days to weeks
- **1W:** Investing — positions held for weeks to months

**Lower timeframes have more noise.** Random price fluctuations (noise) dominate short-term charts, making it harder to distinguish meaningful moves from random ones. Higher timeframes filter out this noise and reveal clearer trends.

**Higher timeframes contain lower timeframes:**
- 1 Daily candle = 6 four-hour candles = 24 one-hour candles = 96 fifteen-minute candles
- A single daily red candle might contain 10 green 1H candles and 14 red 1H candles

**Choosing the right timeframe** depends on three factors:
1. Your trading style (scalper vs. swing trader vs. investor)
2. Time available (can you watch charts all day, or just evenings?)
3. Capital (wider SL on higher TFs needs larger account buffer)

The chart below shows the same BTC price movement across three different timeframes. Notice how the Daily shows a clear uptrend, the 4H shows choppiness within that trend, and the 1H shows a recent pullback — all describing the same underlying market.`,
    showMultiTf: true,
    showCandlestick: false,
  },
  {
    title: "Top-Down Analysis",
    content: `Top-down analysis means you always start from the **highest timeframe** and work your way down — never the reverse.

**The top-down flow:**
Weekly → Daily → 4H → 1H → 15m (your entry timeframe)

**Step 1 — Weekly/Daily:** Identify the major trend direction. Is price making higher highs and higher lows (uptrend), lower highs and lower lows (downtrend), or ranging sideways?

**Step 2 — 4H:** Identify the current structure within that trend. Is price in a pullback? A continuation leg? Or showing early signs of reversal?

**Step 3 — 1H/15m:** Find entry opportunities aligned with the higher timeframe trend. Look for confirmation signals at key levels.

**The golden rule: NEVER trade against the higher timeframe trend.**
- If the Daily chart is bearish, do not take long (buy) entries on the 1H
- If the Daily chart is bullish, do not take short (sell) entries on the 1H
- Fighting the higher TF is the single most common reason traders lose money

**Exception:** Counter-trend trades at major support/resistance levels are possible but carry significantly higher risk and require advanced confirmation. Not recommended for beginners.

**Think of it this way:**
- The higher timeframe provides the **"why"** — the directional bias and context
- The lower timeframe provides the **"when"** — the precise entry timing and trigger

A trade without higher TF context is gambling. A trade that aligns with the higher TF trend is a high-probability setup with the market structure working in your favor.`,
    showMultiTf: false,
    showCandlestick: true,
  },
  {
    title: "Timeframe Alignment",
    content: `Alignment means multiple timeframes are all showing the **same directional bias** at the same time. The more timeframes agree, the higher the probability of the trade.

**The alignment scoring system:**

**A+ Setup (3/3 aligned):** Daily UP + 4H UP + 1H UP
→ All timeframes confirm the same direction. Trade full position size.

**B Setup (2/3 aligned):** Daily UP + 4H UP + 1H DOWN
→ Mixed signal on entry timeframe. Trade with 50% reduced position size, or wait for the 1H to flip bullish before entering.

**C/D Setup (1/3 or 0/3 aligned):** Daily DOWN + 4H UP + 1H UP
→ Trading against the dominant trend. Skip entirely or use minimal size with extremely tight management.

**How to determine timeframe direction:**
- Price consistently **above EMA(50)** = bullish bias
- Price consistently **below EMA(50)** = bearish bias
- EMA(50) is flat and price keeps crossing it = sideways / no clear bias

**Confluence amplifies probability.** An A+ alignment setup that also sits at a key support/resistance level, a Fibonacci retracement, or a major order block is the highest-probability setup possible. Confluence = multiple independent reasons for the same trade.

**Practical example — BTC:**
Daily: clear uptrend, price above EMA(50)
4H: pulling back to a prior resistance-turned-support level
1H: showing a bullish reversal candle (hammer or engulfing)
= A+ entry. All three timeframes aligned, at a key level, with a trigger candle.

**Risk adjustment by grade:**
- A+ (3/3): full intended position size
- B (2/3): reduce by 50%
- C (1/3): skip or max 25% size
- D (0/3): do not trade`,
    showMultiTf: true,
    showCandlestick: false,
  },
  {
    title: "Entry Timing",
    content: `With your directional bias established from higher timeframes, the lower timeframe is where you find your **precise entry trigger**.

**Higher TF = Bias. Lower TF = Trigger.**

**Common entry triggers on the lower timeframe:**
- **MACD bullish crossover** on 1H while Daily trend is bullish
- **Bullish engulfing candle** on 15m at a 4H support level
- **RSI divergence** on 1H matching the Daily trend direction
- **Break of Structure (BOS)** on 15m in the direction of the 4H trend
- **Order block reclaim** — price returns to a bullish 4H order block and shows 1H rejection

**Stop Loss placement — use the HIGHER timeframe structure:**
Place your SL below the 4H swing low (for a long), not below the 15m swing low. The lower TF swing low is too close — normal price fluctuation will stop you out before the trade has room to work. Higher TF swing lows represent genuine structural levels.
→ SL formula: **4H swing low - (1.5 × ATR)**

**Take Profit placement — use HIGHER timeframe levels:**
- **TP1:** Next 4H resistance level — close 60% of position here
- **TP2:** Daily resistance level — close remaining 40%
- **After TP1 hit:** Move SL to breakeven (entry price). The remaining position is now risk-free.

**Full walkthrough — example BTC long:**
1. **Daily:** Clear uptrend, price above EMA(50), no bearish structure
2. **4H:** Price pulls back to 0.618 Fibonacci retracement of the last impulse leg
3. **1H:** MACD bullish crossover appears, followed by a bullish engulfing candle = **ENTRY**
4. **SL:** Below the 4H swing low that defined the pullback, minus 1.5× ATR — gives structural room
5. **TP1:** Next 4H resistance (R:R 1.5:1) — close 60% of position
6. **TP2:** Daily resistance zone (R:R 3:1) — close final 40%
7. **After TP1:** SL moves to entry price — now you cannot lose on this trade

This is the complete multi-timeframe entry framework. Bias from the top, trigger from below, SL and TP anchored to structure.`,
    showMultiTf: false,
    showCandlestick: true,
  },
];

// ─── Quiz data ─────────────────────────────────────────────────────────────────

const QUIZ: Question[] = [
  {
    question: "Which timeframe pair is best for day trading?",
    options: ["Weekly + Daily", "Daily + 4H", "4H + 1H", "1m + 5m"],
    correctIndex: 2,
    explanation:
      "Day traders typically use 4H for trend direction and 1H for entries. 1m/5m is scalping, Weekly/Daily is swing/position trading.",
  },
  {
    question: "In top-down analysis, you start from:",
    options: [
      "The lowest timeframe",
      "The timeframe you trade on",
      "The highest timeframe",
      "Any timeframe",
    ],
    correctIndex: 2,
    explanation:
      "Always start from the highest timeframe to establish the major trend, then work down to find entry opportunities.",
  },
  {
    question: "Daily trend is bearish, 4H shows a bounce. You should:",
    options: [
      "Go long on the bounce",
      "Look for short entries on the bounce failure",
      "Switch to 1m for scalping",
      "Ignore all timeframes",
    ],
    correctIndex: 1,
    explanation:
      "Never trade against the higher TF. A 4H bounce in a daily downtrend is likely a pullback — look for shorts when the bounce fails.",
  },
  {
    question: "3/3 timeframe alignment means:",
    options: [
      "Use maximum leverage",
      "All analyzed TFs show the same direction — A+ setup",
      "Three different indicators agree",
      "Enter on three timeframes simultaneously",
    ],
    correctIndex: 1,
    explanation:
      "3/3 alignment = all timeframes show the same directional bias. This is the highest probability setup, warranting full position size.",
  },
  {
    question: "How do you determine if a timeframe is bullish?",
    options: [
      "Volume is increasing",
      "Price is above EMA(50)",
      "MACD is positive",
      "All of the above can indicate bullish bias",
    ],
    correctIndex: 3,
    explanation:
      "Multiple methods work: price above EMA(50), positive MACD, increasing volume. Each confirms bullish bias differently.",
  },
  {
    question: "For a 2/3 aligned setup (B grade), you should:",
    options: [
      "Trade full size",
      "Reduce position size by 50%",
      "Double position size",
      "Skip the trade entirely",
    ],
    correctIndex: 1,
    explanation:
      "B setups have lower probability due to misalignment on one TF. Reduce size by 50% to manage the extra risk.",
  },
  {
    question: "Stop loss should be placed based on:",
    options: [
      "Lower timeframe swing",
      "Higher timeframe structure",
      "Fixed dollar amount",
      "ATR of the entry timeframe",
    ],
    correctIndex: 1,
    explanation:
      "SL based on higher TF structure (e.g., below 4H swing low) gives the trade room to breathe within the larger trend.",
  },
  {
    question: "1 daily candle contains how many 4H candles?",
    options: ["4", "6", "12", "24"],
    correctIndex: 1,
    explanation:
      "24 hours / 4 hours = 6 candles. One daily candle represents the combined price action of six 4-hour candles.",
  },
  {
    question:
      "Best entry trigger on 1H when Daily trend is up and 4H is at support:",
    options: [
      "Short sell immediately",
      "Wait for 1H bullish crossover/reversal candle",
      "Buy at market open",
      "Wait for Daily candle close",
    ],
    correctIndex: 1,
    explanation:
      "With higher TFs aligned bullish and price at 4H support, wait for a lower TF confirmation signal (MACD cross, bullish candle) before entering.",
  },
  {
    question: "After TP1 is hit (60% position closed), you should:",
    options: [
      "Close the remaining position",
      "Move SL to breakeven",
      "Add to the position",
      "Remove all stop losses",
    ],
    correctIndex: 1,
    explanation:
      "After TP1, move SL to breakeven (entry price). This makes the remaining position risk-free while letting profits run to TP2.",
  },
];

// ─── Component ─────────────────────────────────────────────────────────────────

export default function MultiTimeframeClient() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeLesson, setActiveLesson] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [drWaveOpen, setDrWaveOpen] = useState(false);
  const drWaveRef = useRef<DrWaveChatRef>(null);

  const handleRequestHint = (question: string, wrongAnswer: string, correctAnswer: string) => {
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

  const lesson = LESSONS[activeLesson];

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav
        userLabel={userLabel}
        onSignOut={me ? handleSignOut : undefined}
      />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">

          {/* Header */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <a
              href="/"
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block"
            >
              &larr; Back to School
            </a>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-sm font-bold text-white">
                TF
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-blue-400/80">
                  Module 6
                </p>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
                  Multi-Timeframe Analysis
                </h1>
              </div>
            </div>
            <p className="text-sm text-slate-300">
              Top-down timeframe selection, alignment scoring, and precision
              entry timing. The framework behind every professional trade setup.
            </p>
          </section>

          {/* Lesson Nav */}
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
                    ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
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

          {/* Lesson Content */}
          {!showQuiz && (
            <section className="glass-panel rounded-2xl p-5 sm:p-7">
              <h2 className="text-lg font-bold text-white mb-4">
                {lesson.title}
              </h2>

              <div className="prose prose-invert prose-sm max-w-none">
                {lesson.content.split("\n\n").map((para, i) => (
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
                      )
                    )}
                  </p>
                ))}
              </div>

              {/* Multi-TF chart — lessons 1 and 3 */}
              {lesson.showMultiTf && (
                <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <p className="text-xs text-blue-400/80 font-semibold mb-3 uppercase tracking-widest">
                    {activeLesson === 0
                      ? "Same market, three timeframes"
                      : "Alignment example: Daily UP + 4H choppy + 1H pullback"}
                  </p>
                  <InteractiveChart
                    mode="multi-tf"
                    candles={[]}
                    timeframes={SAMPLE_CANDLES_MULTI_TF}
                    height={160}
                    showLegend={true}
                    title={undefined}
                  />
                  <p className="text-xs text-slate-500 mt-2">
                    {activeLesson === 0
                      ? "Daily shows the clean uptrend. 4H shows the structure within it. 1H shows the recent pullback — all the same BTC price action."
                      : "Daily and 4H both trend up (A+ bias). 1H is pulling back — wait for 1H reversal signal before entering long."}
                  </p>
                </div>
              )}

              {/* Candlestick chart — lessons 2 and 4 */}
              {lesson.showCandlestick && (
                <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <p className="text-xs text-blue-400/80 font-semibold mb-3 uppercase tracking-widest">
                    {activeLesson === 1
                      ? "Daily timeframe — clear uptrend to trade WITH"
                      : "Entry timeframe — 1H confirmation signal at 4H support"}
                  </p>
                  <InteractiveChart
                    mode="candlestick"
                    candles={SAMPLE_CANDLES_UPTREND}
                    height={220}
                    showLegend={true}
                    highlights={
                      activeLesson === 3
                        ? [
                            { index: 22, type: "support", label: "4H S/R" },
                            { index: 25, type: "entry", label: "Entry" },
                            { index: 28, type: "resistance", label: "TP1" },
                          ]
                        : [
                            {
                              index: 10,
                              type: "bullish-cross",
                              label: "Uptrend",
                            },
                          ]
                    }
                  />
                  <p className="text-xs text-slate-500 mt-2">
                    {activeLesson === 1
                      ? "Price making consistent higher highs and higher lows — the daily trend is your directional bias. Only take longs on lower TFs."
                      : "Price pulls back to a 4H support level, then shows a bullish reversal candle (entry). TP1 and TP2 are set at higher TF resistance levels."}
                  </p>
                </div>
              )}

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
                  className="text-xs text-blue-300 hover:text-blue-200 transition-colors"
                >
                  {activeLesson < LESSONS.length - 1
                    ? "Next Lesson \u2192"
                    : "Take Quiz \u2192"}
                </button>
              </div>

              {/* Game Practice Link */}
              {activeLesson === LESSONS.length - 1 && (
                <div className="glass-card rounded-xl p-4 flex items-center justify-between mt-4">
                  <div>
                    <p className="text-sm font-semibold text-white">Practice with a Game</p>
                    <p className="text-xs text-slate-400">Reinforce what you learned in an interactive game</p>
                  </div>
                  <a
                    href="https://games.u2algo.com/block-master"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-xs font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
                  >
                    Play Block Master
                  </a>
                </div>
              )}
            </section>
          )}

          {/* Quiz */}
          {showQuiz && (
            <QuizEngine
              title="Multi-Timeframe Analysis Quiz"
              questions={QUIZ}
              onRequestHint={handleRequestHint}
              suggestedNextModule={{ title: "Trading Psychology", href: "/modules/trading-psychology" }}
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
