"use client";

import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import QuizEngine from "@/components/QuizEngine";
import type { Question } from "@/components/QuizEngine";
import DrWaveChat, { type DrWaveChatRef } from "@/components/DrWaveChat";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import InteractiveChart, {
  type CandleData,
  SAMPLE_CANDLES_UPTREND,
  SAMPLE_CANDLES_MACD_CROSS,
  SAMPLE_CANDLES_DIVERGENCE,
} from "@/components/InteractiveChart";

// ─── Lesson content ────────────────────────────────────────────────────────────

const LESSONS = [
  {
    title: "What is MACD?",
    content: `The MACD (Moving Average Convergence Divergence) indicator is built from three components that together reveal momentum direction and acceleration.

**MACD Line = EMA(12) − EMA(26)**
This is the core line. It measures the distance between a fast and a slow Exponential Moving Average of the closing price. When the fast EMA is above the slow EMA, the MACD line is positive — momentum is bullish. When below, it's negative.

**Signal Line = EMA(9) of the MACD Line**
The signal line is a 9-period EMA applied to the MACD line itself, not to price. It acts as a smoother version of MACD, dampening noise and producing the crossover signals traders act on.

**Histogram = MACD Line − Signal Line**
The histogram visualises the gap between the MACD and signal lines. Growing bars mean momentum is accelerating; shrinking bars mean it's decelerating — often the earliest warning of a reversal before the lines actually cross.

**EMA formula reminder**
EMA = Close × k + PrevEMA × (1 − k), where k = 2 / (period + 1)
For EMA(12): k = 2/13 ≈ 0.154. For EMA(26): k = 2/27 ≈ 0.074.
The smaller k is, the more weight is given to older values — hence EMA(26) reacts more slowly than EMA(12).

**Zero line**
When the MACD line crosses zero from below, EMA(12) has crossed above EMA(26) — the same event as a golden cross on the price chart. Crossing zero from above signals the opposite. The zero line separates bullish territory (MACD > 0) from bearish territory (MACD < 0).`,
  },
  {
    title: "Crossover Strategies",
    content: `MACD generates two types of crossover signals. Both are actionable but differ in strength and timing.

**Signal line crossover (the most common signal)**
- **Bullish crossover:** MACD line crosses ABOVE the signal line → buy signal. Histogram turns positive at this moment.
- **Bearish crossover:** MACD line crosses BELOW the signal line → sell signal. Histogram turns negative.

**Zero-line crossover (confirms trend change)**
- MACD crosses above zero = EMA(12) > EMA(26) = bullish momentum is dominant
- MACD crosses below zero = EMA(12) < EMA(26) = bearish momentum is dominant

**Signal strength by location**
The location of the crossover relative to the zero line matters. A bullish crossover that happens BELOW the zero line (both MACD and signal are still negative) is considered stronger — it catches the shift from selling pressure to buying pressure at the earliest point. A bullish crossover that happens above zero is a continuation signal, often weaker and sometimes late.

**False signals in ranging markets**
In choppy, sideways markets, MACD oscillates frequently around the signal line. Each small crossover triggers a signal, but price goes nowhere — these are whipsaws. Filter technique: only take MACD crossovers that are aligned with the trend on a higher timeframe (e.g., take MACD bullish crosses on 1H only when the 4H trend is up).`,
  },
  {
    title: "MACD Divergence",
    content: `Divergence is among the most powerful signals MACD produces. It compares what price is doing with what MACD's momentum is doing. When they disagree, a reversal or continuation signal is generated.

**Regular Bullish Divergence (reversal signal)**
Price makes a Lower Low, but MACD makes a Higher Low.
Meaning: price pushed lower but momentum didn't confirm it — sellers are exhausted. Potential reversal UP.

**Regular Bearish Divergence (reversal signal)**
Price makes a Higher High, but MACD makes a Lower High.
Meaning: price pushed higher but momentum is weakening — buyers are losing steam. Potential reversal DOWN.

**Hidden Bullish Divergence (continuation signal)**
Price makes a Higher Low (pulling back less than before), but MACD makes a Lower Low.
Meaning: the uptrend is intact. MACD temporarily dipped more than price — a buying opportunity within the uptrend.

**Hidden Bearish Divergence (continuation signal)**
Price makes a Lower High, but MACD makes a Higher High.
Meaning: the downtrend is intact. MACD looks temporarily stronger but price structure is still bearish.

**Key rule: divergence is not a standalone entry**
Divergence identifies a potential setup but NOT the entry moment. Wait for confirmation: a MACD signal line crossover, a candlestick reversal pattern, or a break of the recent swing high/low. Entering on divergence alone leads to early entries into still-moving trends.`,
  },
  {
    title: "MACD + Other Indicators",
    content: `MACD is more powerful when combined with complementary indicators. Each combination adds a different layer of confirmation.

**MACD + RSI**
RSI measures whether price is overbought (> 70) or oversold (< 30). MACD measures momentum direction and crossovers.
- **Strong buy setup:** RSI < 30 (oversold extreme) + MACD bullish crossover → double confirmation of reversal
- **Strong sell setup:** RSI > 70 (overbought extreme) + MACD bearish crossover → double confirmation of reversal
The RSI tells you the market is stretched; MACD tells you momentum is turning. Together they reduce false signals dramatically.

**MACD + Bollinger Bands**
Bollinger Bands contract during low-volatility periods (squeeze) and expand during breakouts. A squeeze sets up energy; MACD crossover provides direction.
- Bollinger Bandwidth = (Upper Band − Lower Band) / Middle Band (SMA 20)
- **Squeeze detected:** current bandwidth < 20-period average bandwidth
- **Breakout signal:** BB squeeze resolving + MACD crossover in the breakout direction = high-probability trade
This works because the squeeze tells you a big move is coming; MACD tells you which direction.

**MACD + Volume**
Volume confirms whether a crossover is real or a whipsaw.
- High volume on MACD crossover → institutional participation, signal is genuine
- Low volume on MACD crossover → thin participation, likely a false signal
Look for volume at least 1.5× the 20-period average volume on the crossover candle.

**Combined strategy rules**
1. Check RSI — is it at an extreme (< 30 or > 70)?
2. Check Bollinger Bands — is there a squeeze or an active breakout?
3. Wait for MACD crossover in the same direction as the RSI signal
4. Confirm with volume spike on the crossover candle
5. Entry: next candle open after confirmation
6. Stop Loss: below / above the most recent swing low / high
7. Take Profit: 1.5–2× the risk distance (minimum 1.5:1 R:R)`,
  },
];

// ─── Quiz ──────────────────────────────────────────────────────────────────────

const QUIZ: Question[] = [
  {
    question: "What does the MACD line represent?",
    options: [
      "EMA(12) minus EMA(26)",
      "SMA(12) minus SMA(26)",
      "RSI of price",
      "Bollinger Band width",
    ],
    correctIndex: 0,
    explanation:
      "MACD line = EMA(12) - EMA(26). It uses Exponential Moving Averages, not Simple.",
  },
  {
    question: "The signal line is calculated as:",
    options: [
      "SMA(9) of price",
      "EMA(9) of the MACD line",
      "EMA(26) of price",
      "Median of MACD",
    ],
    correctIndex: 1,
    explanation:
      "Signal line = 9-period EMA of the MACD line itself, not of price.",
  },
  {
    question: "MACD histogram shows:",
    options: [
      "Volume",
      "MACD line minus Signal line",
      "Price minus EMA(26)",
      "RSI value",
    ],
    correctIndex: 1,
    explanation:
      "Histogram = MACD line - Signal line. It visualises the gap between them.",
  },
  {
    question: "A bullish crossover occurs when:",
    options: [
      "MACD crosses below signal",
      "Signal crosses above MACD",
      "MACD crosses above signal",
      "Price crosses above EMA(26)",
    ],
    correctIndex: 2,
    explanation:
      "Bullish crossover = MACD line crosses ABOVE the signal line, indicating upward momentum.",
  },
  {
    question: "Regular bearish divergence means:",
    options: [
      "Price higher high + MACD higher high",
      "Price lower low + MACD higher low",
      "Price higher high + MACD lower high",
      "Price lower high + MACD lower high",
    ],
    correctIndex: 2,
    explanation:
      "Regular bearish divergence: price makes a Higher High but MACD makes a Lower High — momentum is weakening despite price rise.",
  },
  {
    question: "Hidden bullish divergence indicates:",
    options: [
      "Trend reversal down",
      "Trend continuation up",
      "Range-bound market",
      "Volume spike",
    ],
    correctIndex: 1,
    explanation:
      "Hidden divergence signals trend continuation. Hidden bullish = price Higher Low + MACD Lower Low → uptrend continues.",
  },
  {
    question: "Which crossover is typically a STRONGER buy signal?",
    options: [
      "MACD crossing above signal while both above zero",
      "MACD crossing above signal while both below zero",
      "Signal crossing above zero",
      "Histogram turning positive",
    ],
    correctIndex: 1,
    explanation:
      "Crossover below zero catches the momentum shift earlier — the move from negative to positive territory often produces stronger moves.",
  },
  {
    question: "MACD + RSI combo: best buy setup is:",
    options: [
      "RSI > 70 + MACD bullish cross",
      "RSI < 30 + MACD bearish cross",
      "RSI < 30 + MACD bullish cross",
      "RSI = 50 + MACD at zero",
    ],
    correctIndex: 2,
    explanation:
      "RSI < 30 (oversold) + MACD bullish crossover = double confirmation of reversal. RSI shows extreme, MACD shows momentum shift.",
  },
  {
    question: "Bollinger Band squeeze + MACD crossover suggests:",
    options: [
      "Market will stay range-bound",
      "Potential breakout",
      "False signal",
      "Need more indicators",
    ],
    correctIndex: 1,
    explanation:
      "BB squeeze = low volatility compression. When volatility contracts, a breakout follows. MACD crossover confirms the direction.",
  },
  {
    question: "Why might a MACD crossover be a false signal?",
    options: [
      "Market is strongly trending",
      "Volume is very high",
      "Market is ranging/choppy",
      "RSI confirms the signal",
    ],
    correctIndex: 2,
    explanation:
      "In ranging/choppy markets, MACD oscillates around the signal line causing frequent false crossovers. Always check the trend context.",
  },
];

// ─── Chart data per lesson ─────────────────────────────────────────────────────

type LessonChart = {
  mode: "macd" | "combo" | "divergence";
  title: string;
  candles: CandleData[];
};

const LESSON_CHARTS: LessonChart[] = [
  {
    mode: "macd",
    title: "MACD Components: Line, Signal & Histogram",
    candles: SAMPLE_CANDLES_UPTREND,
  },
  {
    mode: "combo",
    title: "Crossover Signals: Bull & Bear Crossovers Highlighted",
    candles: SAMPLE_CANDLES_MACD_CROSS,
  },
  {
    mode: "divergence",
    title: "Regular Bullish Divergence: Price Lower Low vs MACD Higher Low",
    candles: SAMPLE_CANDLES_DIVERGENCE,
  },
  {
    mode: "combo",
    title: "Combined Entry: RSI Oversold Zone + MACD Bullish Cross",
    candles: SAMPLE_CANDLES_MACD_CROSS,
  },
];

// ─── Component ─────────────────────────────────────────────────────────────────

export default function MACDMasteryClient() {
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

  const chart = LESSON_CHARTS[activeLesson];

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
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-sm font-bold text-white">
                MC
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-emerald-400/80">
                  Module 5
                </p>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
                  MACD Mastery
                </h1>
              </div>
            </div>
            <p className="text-sm text-slate-300">
              EMA crossovers, signal line, histogram momentum, divergence patterns, and multi-indicator
              confirmation strategies.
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
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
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
                      )
                    )}
                  </p>
                ))}
              </div>

              {/* Interactive chart */}
              <div className="mt-5">
                <p className="text-xs text-emerald-400/70 uppercase tracking-widest mb-2 font-semibold">
                  Interactive Chart
                </p>
                <InteractiveChart
                  mode={chart.mode}
                  candles={chart.candles}
                  title={chart.title}
                  height={300}
                  showLegend
                />
                <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                  Chart uses synthetic price data to illustrate MACD concepts. All indicator calculations
                  follow standard EMA(12), EMA(26), Signal EMA(9) formulas.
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

              {/* Game Practice Link */}
              {activeLesson === LESSONS.length - 1 && (
                <div className="glass-card rounded-xl p-4 flex items-center justify-between mt-4">
                  <div>
                    <p className="text-sm font-semibold text-white">Practice with a Game</p>
                    <p className="text-xs text-slate-400">Reinforce what you learned in an interactive game</p>
                  </div>
                  <a
                    href="https://games.u2algo.com/trading-arena"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-xs font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
                  >
                    Play Trading Arena
                  </a>
                </div>
              )}
            </section>
          )}

          {/* ── Quiz ── */}
          {showQuiz && (
            <QuizEngine
              title="MACD Mastery Quiz"
              questions={QUIZ}
              onRequestHint={handleRequestHint}
              suggestedNextModule={{ title: "Multi-Timeframe Analysis", href: "/modules/multi-timeframe" }}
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
