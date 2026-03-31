"use client";

import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import QuizEngine from "@/components/QuizEngine";
import DrWaveChat, { type DrWaveChatRef } from "@/components/DrWaveChat";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import InteractiveChart, {
  type CandleData,
  SAMPLE_CANDLES_UPTREND,
  SAMPLE_CANDLES_MACD_CROSS,
} from "@/components/InteractiveChart";

// ─── Lesson content ─────────────────────────────────────────────────────────

const LESSONS = [
  {
    title: "Mean Reversion vs Trend Following",
    content: `Two fundamental approaches divide all trading strategies. Understanding which regime the market is in determines which approach to use — applying the wrong one is one of the most common causes of account losses.

**Trend Following: "The trend is your friend"**
Trend followers buy when price is going up and sell when price is going down. The idea is that strong directional moves persist longer than most traders expect.
- Works best in: trending markets with strong directional moves
- Indicators: Moving averages (price above EMA50 = uptrend), ADX > 25 = trending environment
- Entry: buy pullbacks in an uptrend, sell rallies in a downtrend — enter with the momentum
- Risk: whipsaws in ranging markets produce frequent stop-outs; late entries mean smaller risk:reward; reversals can produce large drawdowns before the trend is confirmed broken
- Performance profile: win rate typically 35–45%, but winners are 2–5× larger than losers — positive expectancy from large R-multiples

**Mean Reversion: "Price always returns to the mean"**
Mean reversion traders buy when price is stretched far below average and sell when stretched far above average, anticipating a return to equilibrium.
- Works best in: ranging or sideways markets oscillating around a stable mean
- Indicators: RSI extremes (< 30 = buy zone, > 70 = sell zone), price touching Bollinger Bands, large deviation from VWAP
- Entry: buy at lower Bollinger Band or oversold RSI; sell at upper Bollinger Band or overbought RSI
- Risk: trending markets are devastating for mean reversion — price can stay overbought or oversold for weeks while you keep buying into a falling knife
- Performance profile: win rate typically 55–65%, but winners are smaller (1:1 to 1.5:1 R:R)

**The critical insight: neither works everywhere — regime identification comes first**
Before choosing a strategy, identify the market regime:
- ADX > 25 → trending market → use trend following
- ADX < 20 → ranging market → use mean reversion
- ADX 20–25 → transition / ambiguous → reduce position size or wait for clarity

Applying a trend-following strategy in a ranging market produces whipsaws. Applying mean reversion in a strong trend produces catastrophic losses as you fight the move. Master regime identification first.`,
  },
  {
    title: "Multi-Indicator Confluence",
    content: `Confluence is the principle that multiple independent signals pointing in the same direction produce higher-probability trades than any single signal alone. This is the foundation of systematic, rules-based trading.

**Why single indicators fail**
Every indicator has a false signal rate. RSI generates oversold readings that don't reverse. MACD crossovers occur in choppy markets with no follow-through. Bollinger Band touches in trending markets lead straight through to the next band. No single indicator is reliable enough to trade mechanically.

**The RSI + Bollinger Bands + MACD confluence combo**
1. RSI shows oversold (< 30) → potential buy zone, momentum at extreme
2. Price touches the lower Bollinger Band → confirms the price extension statistically
3. MACD bullish crossover → momentum is shifting upward
4. All three agree = high-probability long entry with three independent confirmations

**Confluence scoring framework**
- 1 indicator signal → D grade — skip entirely
- 2 indicators agreeing → C grade — small position (50% of standard size)
- 3 indicators agreeing → B grade — standard position
- 3 indicators + volume spike + higher timeframe alignment → A+ grade — full position

**Common confluence combinations**
Trend trades: EMA crossover + ADX > 25 (confirming trending) + MACD histogram growing in direction
Reversal trades: RSI divergence + Bollinger Band squeeze resolving + volume spike on reversal candle
Breakout trades: Price breaks S/R level + volume 2× 20-period average + MACD above zero line

**Critical warning: correlated indicators are not confluence**
RSI and Stochastic both measure momentum from price — they will almost always agree because they are derived from the same data. Using them together is not confluence; it is redundancy dressed up as confirmation.

**True confluence requires indicators measuring different market dimensions**
- Momentum: RSI, MACD
- Volatility: Bollinger Bands, ATR
- Trend direction/strength: EMA slope, ADX
- Volume: OBV, raw volume bars vs average

When momentum, volatility, trend, and volume all point the same direction simultaneously, the probability of a successful trade increases materially.`,
  },
  {
    title: "Breakout Strategies",
    content: `A breakout occurs when price moves decisively beyond a defined support or resistance level. Breakouts can produce some of the largest moves in trading, but they also generate frequent false signals — learning to distinguish genuine breakouts from fakeouts is the core skill.

**Types of breakouts**
- Horizontal S/R breakout: price breaks above a resistance level or below a support level that held multiple times
- Trendline breakout: price breaks through a diagonal line connecting swing highs or swing lows
- Pattern breakout: price exits a consolidation pattern — triangle, flag, wedge, or rectangle
- Volatility breakout: Bollinger Band squeeze resolves as bands expand in a new direction

**Volume is the truth serum of breakouts**
The single most important breakout filter is volume confirmation:
- True breakout: volume 1.5–2× above the 20-period average on the breakout candle — institutional participation
- False breakout (fakeout): below-average volume on the breakout → low conviction → price returns inside the range
Never enter a breakout on low volume. The risk of a fakeout is extremely high.

**Entry strategies by risk tolerance**
Aggressive: enter on the close of the breakout candle — maximum participation, higher fakeout risk
Conservative: wait for price to retest the broken level (broken resistance becomes support) before entering
Safest: enter on the retest plus a confirmation candle (e.g., bullish engulfing forming at the retested level)

**Stop loss placement**
Place the stop loss below the breakout level for long trades — approximately 1 ATR below the breakout point. If price falls back inside the range the breakout has failed; exit immediately without hesitation. This rule prevents holding a losing trade while hoping the "real" breakout comes later.

**Take profit measurement**
Measure the height of the consolidation range that preceded the breakout and project that distance from the breakout point. Example: a consolidation range was $500 wide — TP target = breakout level + $500. This is the measured move technique.

**Bollinger Band squeeze breakout strategy**
Identify: Bollinger Bandwidth shrinks to a 6-month low — the market is coiling
Wait: for a directional breakout candle with above-average volume
Enter: in the direction of the breakout with SL at the opposite band
The squeeze tells you a large move is coming; the breakout candle tells you which direction.`,
  },
  {
    title: "Hedging Fundamentals",
    content: "Hedging is the practice of holding an opposing position to reduce the risk of an existing trade. It is not a strategy to profit from both directions simultaneously — it is portfolio insurance that reduces both risk and potential profit.\n\n**When to hedge**\n- Protecting unrealized profits before high-impact events: CPI releases, FOMC decisions, earnings announcements\n- Reducing portfolio drawdown without closing a core position you want to maintain long-term\n- During market regime transitions when the trend becomes uncertain and whipsaws increase\n\n**Basic hedge mechanics using futures**\nCore position: LONG BTCUSDT at $10,000 nominal exposure\nHedge: SHORT BTCUSDT at $3,000 nominal exposure (30% of core)\nNet exposure: +$7,000 (risk reduced by 30%)\nIf BTC drops 10%: core loses $1,000, hedge gains $300 → net loss $700 instead of $1,000\nIf BTC rises 10%: core gains $1,000, hedge loses $300 → net gain $700 instead of $1,000\nThe hedge reduces both the loss on adverse moves and the gain on favorable moves.\n\n**Hedge sizing rules**\nNever hedge 100% of a position — that is equivalent to closing the position while paying fees on both sides. Standard hedge sizes are 25–50% of the core position. After the high-impact event passes, close the hedge and let the core position run.\n\n**u2Algo bot hedge mode implementation**\nThe bot manages hedges using (symbol, positionSide) tuples — it can simultaneously hold a LONG and SHORT position on the same symbol in hedge mode. Key safety constraints:\n- Hedge cooldown: minimum 5 minutes between hedges on the same symbol\n- Max 3 concurrent hedge positions across the portfolio\n- Kill switch monitors total combined exposure (core + all hedges)\n- Each hedge is tagged with its originating core position for proper reconciliation\n\n**Risks of hedging — understand before using**\nDouble fees: opening and maintaining positions on both sides of a trade\nFunding rates: in perpetual futures, you may pay funding on both sides if the market is directionally biased\nComplexity: managing correlated positions is harder — errors in reconciliation can leave you unexpectedly exposed\nOver-hedging: hedging too large a percentage eliminates profit potential while maintaining the complexity cost\n\n**The key rule**\nHedging is insurance, not a strategy. Insurance costs money (fees + reduced upside) in exchange for protection against a defined risk. Used correctly and sparingly — for specific events, at appropriate sizes — it is a professional risk management tool. Used habitually or in excess, it destroys profitability.",
  },
];

// Quiz data moved to server-side quiz-registry.ts — fetched via /api/quiz/advanced-strategies

// ─── Chart config per lesson ─────────────────────────────────────────────────

type LessonChart = {
  mode: "candlestick" | "combo";
  title: string;
  candles: CandleData[];
} | null;

const LESSON_CHARTS: LessonChart[] = [
  {
    mode: "candlestick",
    title: "Trending vs Ranging Market",
    candles: SAMPLE_CANDLES_UPTREND,
  },
  {
    mode: "combo",
    title: "RSI + BB + MACD Confluence",
    candles: SAMPLE_CANDLES_MACD_CROSS,
  },
  {
    mode: "candlestick",
    title: "Breakout Pattern with Volume",
    candles: SAMPLE_CANDLES_UPTREND,
  },
  null, // Lesson 4: hedging is conceptual — no chart
];

// ─── Component ───────────────────────────────────────────────────────────────

export default function AdvancedStrategiesClient() {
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
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-400 to-red-500 flex items-center justify-center text-sm font-bold text-white">
                AS
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-rose-400/80">
                  Module 8
                </p>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
                  Advanced Strategies
                </h1>
              </div>
            </div>
            <p className="text-sm text-slate-300">
              Mean reversion vs trend following, multi-indicator confluence, breakout systems
              with volume confirmation, and hedging fundamentals for risk management.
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
                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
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
                {LESSONS[activeLesson].content.split("\n\n").map((para: string, i: number) => (
                  <p
                    key={i}
                    className="text-sm text-slate-300 leading-relaxed mb-3 whitespace-pre-line"
                  >
                    {para.split("**").map((part: string, j: number) =>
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

              {/* Interactive chart — lessons 1, 2, 3 only */}
              {chart !== null && (
                <div className="mt-5">
                  <p className="text-xs text-rose-400/70 uppercase tracking-widest mb-2 font-semibold">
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
                    Chart uses synthetic price data to illustrate strategy concepts. Indicator
                    calculations follow standard EMA, RSI, and Bollinger Band formulas.
                  </p>
                </div>
              )}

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
                  className="text-xs text-rose-300 hover:text-rose-200 transition-colors"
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
              title="Advanced Strategies Quiz"
              serverModuleId="advanced-strategies"
              onRequestHint={handleRequestHint}
              suggestedNextModule={{
                title: "View Your Certificates",
                href: "/certificates",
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
