"use client";

// eslint-disable-next-line @typescript-eslint/no-require-imports
import "katex/dist/katex.min.css";
import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import InteractiveMatrix from "@/components/education/academy/InteractiveMatrix";
import MathFormula from "@/components/education/MathFormula";
import Link from "next/link";

const QUIZ = [
  {
    q: "What does a correlation of +1.0 mean?",
    options: ["Assets move in opposite directions", "Assets move together perfectly", "No relationship", "Random movement"],
    answer: 1,
    explanation: "+1.0 means every time asset A moves up, asset B also moves up by a proportional amount — perfect co-movement.",
  },
  {
    q: "Which correlation value gives the best diversification benefit?",
    options: ["+0.95", "+0.50", "-0.50", "0.00"],
    answer: 2,
    explanation: "Negative correlation means assets tend to move in opposite directions, so losses in one are partially offset by gains in the other — maximum diversification benefit.",
  },
];

const EXAMPLES = [
  { pair: "BTC / ETH", value: 0.91, label: "Highly correlated — both are risk-on crypto assets" },
  { pair: "BTC / Gold", value: 0.22, label: "Weak correlation — gold is a separate macro asset" },
  { pair: "BTC / USD", value: -0.35, label: "Mild negative — dollar strength often pressures crypto" },
  { pair: "SOL / BNB", value: 0.76, label: "Strong positive — both mid-cap alt-coins follow BTC" },
];

function correlationColor(val: number): string {
  if (val >= 0.7) return "text-[#ff3366]";
  if (val >= 0.3) return "text-[#ffaa00]";
  if (val >= -0.3) return "text-slate-300";
  if (val >= -0.7) return "text-blue-400";
  return "text-[#00ff88]";
}

function correlationBar(val: number): string {
  const pct = ((val + 1) / 2) * 100;
  return `${pct.toFixed(0)}%`;
}

export default function CorrelationMatrixLesson() {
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
          <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-[#00f0ff] text-[10px] font-semibold uppercase tracking-wide">
            Intermediate
          </span>
          <span className="text-xs text-slate-500">+150 XP</span>
        </div>

        <h1 className="font-display text-2xl font-bold text-white mb-2">Correlation Matrix</h1>
        <p className="text-slate-400 text-sm mb-8">
          Understand how different crypto assets move in relation to each other. Correlation measures the statistical
          relationship between two assets on a scale from -1 to +1. Mastering this helps you build truly diversified
          portfolios instead of holding assets that all crash together.
        </p>

        <div className="space-y-10">
          {/* Section 1: What is Correlation */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-4">What is Correlation?</h2>
            <p className="text-sm text-slate-400 mb-4">
              The Pearson correlation coefficient <span className="text-[#00f0ff] font-mono">r</span> measures the
              linear relationship between two assets. It ranges from -1 to +1 and tells you how closely two price
              series move together.
            </p>

            <div className="grid sm:grid-cols-3 gap-3 mb-5">
              <div className="rounded-xl bg-[#ff3366]/5 border border-[#ff3366]/20 p-4 text-center">
                <div className="text-2xl font-bold text-[#ff3366] mb-1">+1.0</div>
                <div className="text-xs text-slate-400">Perfect positive — assets move together</div>
              </div>
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
                <div className="text-2xl font-bold text-slate-300 mb-1">0.0</div>
                <div className="text-xs text-slate-400">No correlation — independent movement</div>
              </div>
              <div className="rounded-xl bg-[#00ff88]/5 border border-[#00ff88]/20 p-4 text-center">
                <div className="text-2xl font-bold text-[#00ff88] mb-1">-1.0</div>
                <div className="text-xs text-slate-400">Perfect negative — opposite movement</div>
              </div>
            </div>

            <MathFormula
              label="Pearson Correlation Formula"
              formula="r = \frac{\sum_{i=1}^{n}(x_i - \bar{x})(y_i - \bar{y})}{\sqrt{\sum_{i=1}^{n}(x_i - \bar{x})^2 \cdot \sum_{i=1}^{n}(y_i - \bar{y})^2}}"
            />
            <p className="text-xs text-slate-500 mt-2">
              Where <span className="text-slate-300 font-mono">x</span> and <span className="text-slate-300 font-mono">y</span> are
              the return series of the two assets and <span className="text-slate-300 font-mono">x̄</span>, <span className="text-slate-300 font-mono">ȳ</span> are their means.
            </p>
          </div>

          {/* Section 2: Real Crypto Examples */}
          <div>
            <h2 className="text-lg font-bold text-white mb-3">Real-World Crypto Correlations</h2>
            <p className="text-sm text-slate-400 mb-4">
              Most crypto assets are highly correlated with Bitcoin. This means holding only crypto does not provide
              true diversification — you need uncorrelated or negatively correlated assets.
            </p>
            <div className="space-y-3">
              {EXAMPLES.map((ex) => (
                <div key={ex.pair} className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-white font-mono">{ex.pair}</span>
                    <span className={`text-sm font-bold font-mono ${correlationColor(ex.value)}`}>
                      {ex.value > 0 ? "+" : ""}{ex.value.toFixed(2)}
                    </span>
                  </div>
                  <div className="relative h-1.5 rounded-full bg-white/[0.06] mb-2 overflow-hidden">
                    <div
                      className="absolute top-0 h-full rounded-full bg-gradient-to-r from-[#00ff88] via-white/30 to-[#ff3366]"
                      style={{ left: "0%", right: "0%", opacity: 0.3 }}
                    />
                    <div
                      className="absolute top-0 w-2 h-2 rounded-full bg-[#00f0ff] -translate-y-1/4 -translate-x-1/2"
                      style={{ left: correlationBar(ex.value) }}
                    />
                  </div>
                  <p className="text-xs text-slate-500">{ex.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Why it Matters */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-3">Why Correlation Matters for Your Portfolio</h2>
            <div className="space-y-3 text-sm text-slate-400">
              <p>
                <span className="text-white font-semibold">Risk reduction:</span> Combining assets with low or negative
                correlation reduces overall portfolio volatility without necessarily reducing expected return. This is
                the core insight of Modern Portfolio Theory.
              </p>
              <p>
                <span className="text-white font-semibold">Correlation is not static:</span> Asset correlations increase
                during market crashes — everything becomes correlated to 1 in a panic. True diversification requires
                assets in different asset classes (crypto, stocks, bonds, commodities).
              </p>
              <p>
                <span className="text-white font-semibold">Correlation windows:</span> Use 30-day rolling correlation
                for short-term signals, 90-day for medium-term, and 1-year for strategic allocation decisions.
              </p>
            </div>

            <div className="mt-4 rounded-lg bg-[#ffaa00]/5 border border-[#ffaa00]/20 p-3">
              <p className="text-xs text-[#ffaa00]">
                Warning: BTC and ETH show r &gt; 0.85 in most market conditions. Holding both in equal weight only
                reduces risk by ~8% vs holding one. Add truly uncorrelated assets like stablecoins, commodities, or
                market-neutral strategies.
              </p>
            </div>
          </div>

          {/* Section 4: Live Heatmap */}
          <div>
            <h2 className="text-lg font-bold text-white mb-1">Interactive Correlation Heatmap</h2>
            <p className="text-xs text-slate-500 mb-4">
              Click any cell to see the interpretation. Data is pulled live from Binance 1h candles over 7 days.
            </p>
            <InteractiveMatrix />
          </div>

          {/* Section 5: Key Rules */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-base font-bold text-white mb-3">Practical Rules</h2>
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">01.</span>
                <span className="text-slate-400">
                  Avoid holding two assets with <span className="text-white">r &gt; 0.80</span> — you are not diversified, just doubling exposure.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">02.</span>
                <span className="text-slate-400">
                  Target <span className="text-white">r &lt; 0.30</span> between portfolio components for meaningful risk reduction.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">03.</span>
                <span className="text-slate-400">
                  Recheck correlations monthly — they shift with market regimes, especially after macro events.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">04.</span>
                <span className="text-slate-400">
                  Correlation &ne; causation. Two assets can be correlated for unrelated reasons; always understand why.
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
              {lessonDone ? "Completed (+150 XP)" : "Complete Lesson (+150 XP)"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
