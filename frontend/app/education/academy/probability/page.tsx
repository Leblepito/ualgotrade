"use client";

// eslint-disable-next-line @typescript-eslint/no-require-imports
import "katex/dist/katex.min.css";
import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import ProbabilitySimulator from "@/components/education/academy/ProbabilitySimulator";
import MathFormula from "@/components/education/MathFormula";
import Link from "next/link";

const QUIZ = [
  {
    q: "If you have a 60% win rate with $150 avg win and $100 avg loss, what is your EV per trade?",
    options: ["$50", "$60", "$90", "$150"],
    answer: 0,
    explanation: "EV = (0.60 × $150) - (0.40 × $100) = $90 - $40 = $50. A positive EV means this system is profitable over many trades.",
  },
  {
    q: "Can a system with only 40% win rate be consistently profitable?",
    options: ["Never — you need >50% to profit", "Yes — if avg win is large enough vs avg loss", "Only in bull markets", "Only with high leverage"],
    answer: 1,
    explanation: "EV depends on both win rate AND reward size. With 40% win rate and 3:1 R:R — EV = (0.40 × 3) - (0.60 × 1) = +0.60 per unit. Profitable.",
  },
];

// Inline EV Calculator
function EVCalculator() {
  const [winRate, setWinRate] = useState(55);
  const [avgWin, setAvgWin] = useState(150);
  const [avgLoss, setAvgLoss] = useState(100);

  const p = winRate / 100;
  const q = 1 - p;
  const ev = p * avgWin - q * avgLoss;
  const rr = avgLoss > 0 ? (avgWin / avgLoss).toFixed(2) : "N/A";
  // Half-Kelly: f = (bp - q) / b where b = R:R
  const b = avgLoss > 0 ? avgWin / avgLoss : 0;
  const kelly = b > 0 ? Math.max(0, (b * p - q) / b) * 100 : 0;
  const halfKelly = kelly / 2;

  const evPositive = ev >= 0;

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="block">
          <span className="text-xs text-slate-400 block mb-1">
            Win Rate: <span className="text-white font-bold">{winRate}%</span>
          </span>
          <input
            type="range"
            min={5}
            max={95}
            step={1}
            value={winRate}
            onChange={(e) => setWinRate(Number(e.target.value))}
            className="w-full accent-[#00f0ff]"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-400 block mb-1">Avg Win ($)</span>
          <input
            type="number"
            min={1}
            value={avgWin}
            onChange={(e) => setAvgWin(Math.max(1, Number(e.target.value)))}
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00ff88]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-400 block mb-1">Avg Loss ($)</span>
          <input
            type="number"
            min={1}
            value={avgLoss}
            onChange={(e) => setAvgLoss(Math.max(1, Number(e.target.value)))}
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#ff3366]/50 focus:outline-none"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
          <div className={`text-lg font-bold font-mono ${evPositive ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
            {evPositive ? "+" : ""}{ev.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">EV / trade ($)</div>
        </div>
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
          <div className="text-lg font-bold font-mono text-[#00f0ff]">{rr}:1</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Reward:Risk</div>
        </div>
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
          <div className="text-lg font-bold font-mono text-[#ffaa00]">{kelly.toFixed(1)}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Full Kelly %</div>
        </div>
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
          <div className="text-lg font-bold font-mono text-white">{halfKelly.toFixed(1)}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Half-Kelly (safe)</div>
        </div>
      </div>

      <div className={`rounded-lg px-4 py-2.5 text-xs ${evPositive ? "bg-[#00ff88]/5 border border-[#00ff88]/20 text-[#00ff88]" : "bg-[#ff3366]/5 border border-[#ff3366]/20 text-[#ff3366]"}`}>
        {evPositive
          ? `This system has a positive EV of $${ev.toFixed(2)} per trade. Over 100 trades you expect approximately $${(ev * 100).toFixed(0)} profit before variance.`
          : `This system has negative EV — you lose $${Math.abs(ev).toFixed(2)} per trade on average. Adjust win rate or R:R ratio.`}
      </div>
    </div>
  );
}

export default function ProbabilityLesson() {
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
          <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-semibold uppercase tracking-wide">
            Intermediate
          </span>
          <span className="text-xs text-slate-500">+200 XP</span>
        </div>

        <h1 className="font-display text-2xl font-bold text-white mb-2">Probability &amp; Expected Value</h1>
        <p className="text-slate-400 text-sm mb-8">
          Trading is a probability game, not a prediction game. Learn to calculate Expected Value (EV), apply the Kelly
          Criterion for sizing, and understand why a system with only 40% wins can still be highly profitable.
        </p>

        <div className="space-y-10">
          {/* Section 1: Expected Value */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-3">Expected Value (EV)</h2>
            <p className="text-sm text-slate-400 mb-4">
              EV is the most important concept in trading. It tells you how much you expect to gain or lose per trade,
              averaged over many trades. A <span className="text-[#00ff88] font-semibold">positive EV system</span> will
              be profitable in the long run; a negative EV system will lose money regardless of short-term luck.
            </p>

            <MathFormula
              label="Expected Value"
              formula="EV = P(\text{win}) \times \overline{W} - P(\text{loss}) \times \overline{L}"
            />

            <p className="text-xs text-slate-500 mt-3 mb-4">
              Where <span className="text-slate-300 font-mono">P(win)</span> is your win rate, <span className="text-slate-300 font-mono">W̄</span> is
              your average winning trade size, and <span className="text-slate-300 font-mono">L̄</span> is your average losing trade size.
            </p>

            <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-4">
              <p className="text-xs text-slate-400 mb-1 font-semibold">Example:</p>
              <p className="text-xs text-slate-400">
                Win rate = 45%, Avg win = $300, Avg loss = $100<br />
                <span className="text-white">EV = (0.45 × $300) - (0.55 × $100) = $135 - $55 = <span className="text-[#00ff88] font-bold">+$80</span></span><br />
                This system is profitable even with a sub-50% win rate because the wins are much larger than the losses.
              </p>
            </div>
          </div>

          {/* Section 2: Win Rate vs R:R tradeoff */}
          <div>
            <h2 className="text-lg font-bold text-white mb-3">Win Rate vs Reward:Risk Tradeoff</h2>
            <p className="text-sm text-slate-400 mb-4">
              Most traders obsess over win rate, but the reward-to-risk ratio (R:R) is equally important. Below are
              the minimum win rates needed for a system to break even at different R:R ratios.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th className="text-left px-3 py-2 text-slate-500 font-medium">R:R Ratio</th>
                    <th className="text-center px-3 py-2 text-slate-500 font-medium">Breakeven Win Rate</th>
                    <th className="text-right px-3 py-2 text-slate-500 font-medium">Assessment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {[
                    { rr: "1:1", breakeven: "50%", note: "Requires coin-flip accuracy", color: "text-slate-400" },
                    { rr: "2:1", breakeven: "34%", note: "Achievable with trend following", color: "text-[#00f0ff]" },
                    { rr: "3:1", breakeven: "25%", note: "Very achievable — aim for this", color: "text-[#00ff88]" },
                    { rr: "4:1", breakeven: "20%", note: "Excellent — rare setups only", color: "text-[#00ff88]" },
                    { rr: "0.5:1", breakeven: "67%", note: "Dangerous — tiny margin for error", color: "text-[#ff3366]" },
                  ].map((row) => (
                    <tr key={row.rr} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-3 py-2.5 font-mono font-bold text-white">{row.rr}</td>
                      <td className="px-3 py-2.5 text-center font-mono text-[#00f0ff]">{row.breakeven}</td>
                      <td className={`px-3 py-2.5 text-right ${row.color}`}>{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Kelly Criterion */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-3">Kelly Criterion</h2>
            <p className="text-sm text-slate-400 mb-4">
              The Kelly Criterion gives you the theoretically optimal position size that maximizes long-run geometric
              growth. In practice, traders use <span className="text-white font-semibold">Half-Kelly</span> to reduce
              variance and drawdowns while still capturing most of the growth benefit.
            </p>

            <MathFormula
              label="Kelly Fraction"
              formula="f^* = \frac{bp - q}{b} = p - \frac{q}{b}"
            />

            <p className="text-xs text-slate-500 mt-2 mb-4">
              Where <span className="text-slate-300 font-mono">b</span> = reward/risk ratio,
              <span className="text-slate-300 font-mono"> p</span> = win probability,
              <span className="text-slate-300 font-mono"> q = 1 - p</span> = loss probability.
            </p>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#ffaa00]/5 border border-[#ffaa00]/20 p-3">
                <div className="text-xs font-semibold text-[#ffaa00] mb-1">Full Kelly</div>
                <div className="text-xs text-slate-400">
                  Maximizes growth mathematically but leads to large drawdowns. Only viable with precise probability estimates.
                </div>
              </div>
              <div className="rounded-lg bg-[#00ff88]/5 border border-[#00ff88]/20 p-3">
                <div className="text-xs font-semibold text-[#00ff88] mb-1">Half-Kelly (Recommended)</div>
                <div className="text-xs text-slate-400">
                  Use 50% of the Kelly fraction. Captures ~75% of Kelly growth with roughly half the drawdown. Standard practice.
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: EV Calculator */}
          <div>
            <h2 className="text-lg font-bold text-white mb-1">EV &amp; Kelly Calculator</h2>
            <p className="text-xs text-slate-500 mb-4">
              Adjust the inputs to see how win rate and R:R interact to determine your edge.
            </p>
            <EVCalculator />
          </div>

          {/* Section 5: Monte Carlo */}
          <div>
            <h2 className="text-lg font-bold text-white mb-1">Monte Carlo Simulator</h2>
            <p className="text-xs text-slate-500 mb-4">
              Run 1000 simulations of 100-trade sequences to see the distribution of outcomes for your parameters.
            </p>
            <ProbabilitySimulator />
          </div>

          {/* Section 6: Key Rules */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-base font-bold text-white mb-3">Practical Rules</h2>
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">01.</span>
                <span className="text-slate-400">
                  Never take a trade with negative EV, regardless of how good it "feels." Math beats intuition over 1000 trades.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">02.</span>
                <span className="text-slate-400">
                  Track your actual win rate and avg win/loss — most traders overestimate their win rate by 10-15%.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">03.</span>
                <span className="text-slate-400">
                  Size positions using Half-Kelly, not full Kelly — unexpected variance and correlation spikes make full Kelly dangerous.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#00f0ff] font-bold shrink-0">04.</span>
                <span className="text-slate-400">
                  A <span className="text-white">positive EV system</span> can have 10-20 consecutive losses. Know your max drawdown before live trading.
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
              {lessonDone ? "Completed (+200 XP)" : "Complete Lesson (+200 XP)"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
