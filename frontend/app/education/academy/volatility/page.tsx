"use client";

// eslint-disable-next-line @typescript-eslint/no-require-imports
import "katex/dist/katex.min.css";
import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import VolatilityChart from "@/components/education/academy/VolatilityChart";
import MathFormula from "@/components/education/MathFormula";
import Link from "next/link";

const QUIZ = [
  {
    q: "What does ATR measure?",
    options: ["Average price over N periods", "Average volatility (range) over N periods", "Total trading volume", "Price trend direction"],
    answer: 1,
    explanation: "ATR (Average True Range) measures the average candle range over N periods, accounting for overnight gaps. It tells you how much the asset typically moves per candle, not which direction it moves.",
  },
  {
    q: "High ATR means the asset is:",
    options: ["Trending upward strongly", "Trending downward strongly", "Moving more than usual — more volatile", "Safer than normal"],
    answer: 2,
    explanation: "ATR measures magnitude of movement, not direction. High ATR means larger price swings regardless of trend. This requires wider stop-losses to avoid being stopped out by normal volatility.",
  },
];

// ATR Calculator component
function ATRCalculator() {
  const [high, setHigh] = useState(51200);
  const [low, setLow] = useState(49800);
  const [prevClose, setPrevClose] = useState(50400);

  const tr1 = high - low;
  const tr2 = Math.abs(high - prevClose);
  const tr3 = Math.abs(low - prevClose);
  const trueRange = Math.max(tr1, tr2, tr3);

  const slSuggested14 = (trueRange * 1.5).toFixed(0);
  const tp1Suggested = (trueRange * 2.0).toFixed(0);
  const tp2Suggested = (trueRange * 3.0).toFixed(0);

  const dominantMethod =
    trueRange === tr1 ? "High − Low" : trueRange === tr2 ? "|High − PrevClose|" : "|Low − PrevClose|";

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-5 space-y-5">
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="text-[10px] text-slate-500 block mb-1">High ($)</span>
          <input
            type="number"
            min={1}
            value={high}
            onChange={(e) => setHigh(Math.max(1, Number(e.target.value)))}
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00ff88]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-500 block mb-1">Low ($)</span>
          <input
            type="number"
            min={1}
            value={low}
            onChange={(e) => setLow(Math.max(1, Number(e.target.value)))}
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#ff3366]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-500 block mb-1">Prev Close ($)</span>
          <input
            type="number"
            min={1}
            value={prevClose}
            onChange={(e) => setPrevClose(Math.max(1, Number(e.target.value)))}
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00f0ff]/50 focus:outline-none"
          />
        </label>
      </div>

      {/* Three range components */}
      <div className="space-y-2">
        <div className="text-xs text-slate-500 font-medium mb-2">True Range Components</div>
        {[
          { label: "H − L", value: tr1, desc: "Intracandle range" },
          { label: "|H − C_prev|", value: tr2, desc: "Gap-adjusted high" },
          { label: "|L − C_prev|", value: tr3, desc: "Gap-adjusted low" },
        ].map((item) => {
          const isMax = item.value === trueRange;
          return (
            <div
              key={item.label}
              className={`flex items-center justify-between rounded-lg px-3 py-2 border transition-all ${
                isMax
                  ? "bg-[#00f0ff]/5 border-[#00f0ff]/25"
                  : "bg-white/[0.02] border-white/[0.04]"
              }`}
            >
              <div>
                <span className={`text-xs font-mono font-bold ${isMax ? "text-[#00f0ff]" : "text-slate-400"}`}>
                  {item.label}
                </span>
                <span className="text-[10px] text-slate-600 ml-2">{item.desc}</span>
                {isMax && (
                  <span className="ml-2 text-[10px] text-[#00f0ff] font-semibold">← max (TR)</span>
                )}
              </div>
              <span className={`text-sm font-bold font-mono ${isMax ? "text-[#00f0ff]" : "text-slate-400"}`}>
                ${item.value.toFixed(0)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg bg-[#00f0ff]/5 border border-[#00f0ff]/20 p-3">
        <div className="text-xs text-slate-400 mb-1">
          True Range = <span className="text-[#00f0ff] font-mono font-bold">${trueRange.toFixed(0)}</span>
          <span className="text-slate-500 ml-2">(determined by {dominantMethod})</span>
        </div>
        <div className="text-[10px] text-slate-500">
          ATR(14) would average this value across 14 candles using Wilder smoothing.
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#ff3366]/5 border border-[#ff3366]/20 p-3 text-center">
          <div className="text-sm font-bold text-[#ff3366] font-mono">${slSuggested14}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">SL Distance (1.5× ATR)</div>
        </div>
        <div className="rounded-xl bg-[#00ff88]/5 border border-[#00ff88]/20 p-3 text-center">
          <div className="text-sm font-bold text-[#00ff88] font-mono">${tp1Suggested}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">TP1 (2.0× ATR)</div>
        </div>
        <div className="rounded-xl bg-[#00ff88]/5 border border-[#00ff88]/15 p-3 text-center">
          <div className="text-sm font-bold text-[#00ff88] font-mono">${tp2Suggested}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">TP2 (3.0× ATR)</div>
        </div>
      </div>
    </div>
  );
}

export default function VolatilityLesson() {
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);
  const [lessonDone, setLessonDone] = useState(false);
  const correctCount = QUIZ.filter((q, i) => quizAnswers[i] === q.answer).length;

  return (
    <main className="min-h-screen bg-background text-white">
      <Navbar />
      <section className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/education/academy" className="text-xs text-slate-500 hover:text-slate-300 mb-4 inline-block">
          &larr; Back to Academy
        </Link>

        <div className="flex items-center gap-3 mb-2">
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-semibold uppercase tracking-wide">
            Beginner
          </span>
          <span className="text-xs text-slate-500">+120 XP</span>
        </div>

        <h1 className="font-display text-2xl font-bold text-white mb-2">Volatility &amp; ATR</h1>
        <p className="text-slate-400 text-sm mb-8">
          Volatility is the heartbeat of the market. Learn to measure it using Average True Range (ATR), standard
          deviation, and Bollinger Bands — then use those measurements to set smarter stop-losses and profit targets.
        </p>

        <div className="space-y-10">
          {/* Section 1: True Range */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-3">True Range — The Building Block</h2>
            <p className="text-sm text-slate-400 mb-4">
              Simple High - Low doesn't capture overnight gaps. True Range (TR) fixes this by taking the maximum of
              three values, ensuring you always capture the full range of price movement between candles.
            </p>

            <MathFormula
              label="True Range"
              formula="TR = \max\bigl(H - L,\; |H - C_{prev}|,\; |L - C_{prev}|\bigr)"
            />

            <div className="mt-4 grid sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-white/[0.02] border border-white/[0.04] p-3">
                <div className="text-xs font-semibold text-[#00f0ff] mb-1">H - L</div>
                <div className="text-[10px] text-slate-400">
                  The intracandle range. Used when no significant gap occurs between candles.
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.02] border border-white/[0.04] p-3">
                <div className="text-xs font-semibold text-[#ffaa00] mb-1">|H - C_prev|</div>
                <div className="text-[10px] text-slate-400">
                  Captures bullish gaps — when today opens and trades above yesterday's close.
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.02] border border-white/[0.04] p-3">
                <div className="text-xs font-semibold text-[#ff3366] mb-1">|L - C_prev|</div>
                <div className="text-[10px] text-slate-400">
                  Captures bearish gaps — when today opens and trades below yesterday's close.
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: ATR Formula */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-3">Average True Range (ATR)</h2>
            <p className="text-sm text-slate-400 mb-4">
              ATR smooths True Range over N candles using Wilder's smoothing (similar to EMA). The default period
              is 14. ATR does not tell you direction — only the size of recent price swings.
            </p>

            <MathFormula
              label="ATR (Wilder Smoothing)"
              formula="ATR_t = \frac{(N-1) \cdot ATR_{t-1} + TR_t}{N}"
            />
            <MathFormula
              label="ATR-Based Stop Loss"
              formula="SL = \text{Entry} - 1.5 \times ATR_{14}"
            />
            <MathFormula
              label="ATR-Based Take Profit"
              formula="TP = \text{Entry} + 2.0 \times ATR_{14}"
            />

            <div className="mt-4 rounded-lg bg-[#00ff88]/5 border border-[#00ff88]/20 p-3">
              <p className="text-xs text-[#00ff88] font-semibold mb-1">Why ATR-based stops?</p>
              <p className="text-xs text-slate-400">
                Fixed pip/dollar stops get hit by normal volatility. ATR-based stops are dynamic — they widen during
                high volatility periods and tighten during calm markets, respecting the natural rhythm of each asset.
              </p>
            </div>
          </div>

          {/* Section 3: Standard Deviation */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-3">Standard Deviation &amp; Bollinger Bands</h2>
            <p className="text-sm text-slate-400 mb-4">
              Standard deviation measures how spread out returns are from their mean. Bollinger Bands apply this concept
              to price action — the bands expand during high volatility and contract during low volatility (the squeeze).
            </p>

            <MathFormula
              label="Standard Deviation of Returns"
              formula="\sigma = \sqrt{\frac{1}{N} \sum_{i=1}^{N}(r_i - \bar{r})^2}"
            />
            <MathFormula
              label="Bollinger Bands"
              formula="BB_{upper} = SMA(20) + 2\sigma \quad BB_{lower} = SMA(20) - 2\sigma"
            />
            <MathFormula
              label="Bollinger Band Width (volatility proxy)"
              formula="BW = \frac{BB_{upper} - BB_{lower}}{SMA(20)}"
            />

            <div className="mt-4 space-y-2">
              {[
                { label: "BB Squeeze (BW at low)", signal: "Volatility compression → breakout incoming (direction unknown)", color: "text-[#ffaa00]" },
                { label: "Price touches upper band", signal: "Not a sell signal alone — in strong trends price can 'ride' the band", color: "text-[#00f0ff]" },
                { label: "Price outside lower band", signal: "Extreme move — mean reversion possible but trend can continue", color: "text-[#ff3366]" },
                { label: "Band expansion", signal: "Trend is accelerating — momentum strategies perform well", color: "text-[#00ff88]" },
              ].map((item) => (
                <div key={item.label} className="flex gap-3 text-xs">
                  <span className={`font-semibold shrink-0 ${item.color}`}>{item.label}:</span>
                  <span className="text-slate-400">{item.signal}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Section 4: ATR Calculator */}
          <div>
            <h2 className="text-lg font-bold text-white mb-1">ATR Calculator</h2>
            <p className="text-xs text-slate-500 mb-4">
              Enter candle OHLC values to calculate True Range and get ATR-based SL/TP suggestions.
            </p>
            <ATRCalculator />
          </div>

          {/* Section 5: Volatility Visualization */}
          <div>
            <h2 className="text-lg font-bold text-white mb-1">Volatility Chart</h2>
            <p className="text-xs text-slate-400 mb-4">
              The blue shading on each candle represents the ATR band around that candle&apos;s midpoint. Candles that
              pierce the band are making above-average moves.
            </p>
            <VolatilityChart />
          </div>

          {/* Section 6: Volatility Regimes */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-base font-bold text-white mb-4">Volatility Regimes &amp; Strategy Fit</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th className="text-left px-3 py-2 text-slate-500 font-medium">Regime</th>
                    <th className="text-center px-3 py-2 text-slate-500 font-medium">ATR Signal</th>
                    <th className="text-left px-3 py-2 text-slate-500 font-medium">Best Strategy</th>
                    <th className="text-left px-3 py-2 text-slate-500 font-medium">Avoid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {[
                    { regime: "Low Vol", atr: "ATR contracting, BW squeeze", best: "Range trading, sell options", avoid: "Trend following", color: "text-slate-300" },
                    { regime: "Rising Vol", atr: "ATR expanding quickly", best: "Momentum, breakout trades", avoid: "Mean reversion", color: "text-[#ffaa00]" },
                    { regime: "High Vol", atr: "ATR at multi-month peak", best: "Wide SL trend trades, hedges", avoid: "Tight scalping stops", color: "text-[#ff3366]" },
                    { regime: "Falling Vol", atr: "ATR declining post-spike", best: "DCA accumulation", avoid: "Chasing breakouts", color: "text-[#00ff88]" },
                  ].map((row) => (
                    <tr key={row.regime} className="hover:bg-white/[0.02] transition-colors">
                      <td className={`px-3 py-2.5 font-semibold ${row.color}`}>{row.regime}</td>
                      <td className="px-3 py-2.5 text-slate-400 text-center">{row.atr}</td>
                      <td className="px-3 py-2.5 text-[#00ff88]">{row.best}</td>
                      <td className="px-3 py-2.5 text-[#ff3366]">{row.avoid}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 7: Rules */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-base font-bold text-white mb-3">Practical Rules</h2>
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">01.</span>
                <span className="text-slate-400">
                  Always set stop losses based on ATR, not round dollar amounts. Markets don&apos;t care about your $100 stop.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">02.</span>
                <span className="text-slate-400">
                  Minimum SL = 1.5× ATR. Tighter stops on volatile assets will be hit by random noise before your thesis plays out.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">03.</span>
                <span className="text-slate-400">
                  Position size inversely with ATR — when volatility doubles, halve your position to maintain constant dollar risk.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">04.</span>
                <span className="text-slate-400">
                  Bollinger Band squeeze = volatility alarm clock. Watch for the break direction and enter with momentum confirmation.
                </span>
              </li>
            </ul>
          </div>

          {/* Quiz */}
          <div>
            <h2 className="text-lg font-bold text-white mb-3">Quiz</h2>
            <div className="space-y-4">
              {QUIZ.map((q, qi) => (
                <div key={qi} className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-4">
                  <p className="text-sm text-white mb-3">
                    <span className="text-[#00f0ff] font-mono font-bold mr-2">Q{qi + 1}.</span>
                    {q.q}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => !showResults && setQuizAnswers({ ...quizAnswers, [qi]: oi })}
                        className={`text-xs px-3 py-2 rounded-lg border transition-all text-left ${
                          quizAnswers[qi] === oi
                            ? showResults
                              ? oi === q.answer
                                ? "border-[#00ff88]/50 bg-[#00ff88]/10 text-[#00ff88]"
                                : "border-[#ff3366]/50 bg-[#ff3366]/10 text-[#ff3366]"
                              : "border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff]"
                            : showResults && oi === q.answer
                              ? "border-[#00ff88]/30 bg-[#00ff88]/5 text-[#00ff88]"
                              : "border-white/[0.08] bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {showResults && (
                    <p className="text-xs text-slate-500 mt-3 border-t border-white/[0.05] pt-2">
                      {q.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-4 pb-8">
            {!showResults ? (
              <button
                type="button"
                onClick={() => setShowResults(true)}
                disabled={Object.keys(quizAnswers).length < QUIZ.length}
                className="rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                Check Answers
              </button>
            ) : (
              <div className="text-sm text-slate-300">
                Score:{" "}
                <span className={`font-bold ${correctCount === QUIZ.length ? "text-[#00ff88]" : correctCount > 0 ? "text-[#ffaa00]" : "text-[#ff3366]"}`}>
                  {correctCount}/{QUIZ.length}
                </span>
                {correctCount === QUIZ.length && (
                  <span className="ml-2 text-[#00ff88] text-xs">Perfect score!</span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setLessonDone(true)}
              className={`rounded-xl border px-6 py-2.5 text-sm font-semibold transition-colors ${
                lessonDone
                  ? "border-[#00ff88]/50 bg-[#00ff88]/10 text-[#00ff88]"
                  : "border-[#00ff88]/30 bg-[#00ff88]/5 text-[#00ff88] hover:bg-[#00ff88]/15"
              }`}
            >
              {lessonDone ? "Completed (+120 XP)" : "Complete Lesson (+120 XP)"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
