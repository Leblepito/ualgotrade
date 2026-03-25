"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import RiskCalculator from "@/components/education/academy/RiskCalculator";
import MathFormula from "@/components/education/MathFormula";
import Link from "next/link";

const QUIZ = [
  { q: "If you risk 2% of a $10,000 account, what is your max loss?", options: ["$100", "$200", "$500", "$1000"], answer: 1 },
  { q: "A trade with R:R of 3:1 means your potential profit is how many times your risk?", options: ["1x", "2x", "3x", "4x"], answer: 2 },
];

export default function RiskRewardLesson() {
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);
  const correctCount = QUIZ.filter((q, i) => quizAnswers[i] === q.answer).length;

  return (
    <main className="min-h-screen bg-background text-white">
      <Navbar />
      <section className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/education/academy" className="text-xs text-slate-500 hover:text-slate-300 mb-4 inline-block">&larr; Back to Academy</Link>
        <h1 className="font-display text-2xl font-bold text-white mb-2">Risk & Reward</h1>
        <p className="text-slate-400 text-sm mb-8">
          Learn how to calculate position sizes, risk-reward ratios, and protect your capital. The most important skill in trading is risk management.
        </p>

        <div className="space-y-8">
          <div>
            <h2 className="text-lg font-bold text-white mb-3">The 2% Rule</h2>
            <p className="text-sm text-slate-400 mb-3">
              Never risk more than 2% of your account on a single trade. This ensures you can survive a losing streak and stay in the game.
            </p>
            <MathFormula label="Position Size" formula="\text{Size} = \frac{\text{Account} \times \text{Risk\%}}{|\text{Entry} - \text{SL}|}" />
            <MathFormula label="Kelly Criterion" formula="Kelly\% = W - \frac{1-W}{R}" />
          </div>

          <div>
            <h2 className="text-lg font-bold text-white mb-3">Interactive Calculator</h2>
            <RiskCalculator />
          </div>

          <div>
            <h2 className="text-lg font-bold text-white mb-3">Quiz</h2>
            <div className="space-y-4">
              {QUIZ.map((q, qi) => (
                <div key={qi} className="rounded-xl bg-card border border-white/[0.08] p-4">
                  <p className="text-sm text-white mb-3">{q.q}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => setQuizAnswers({ ...quizAnswers, [qi]: oi })}
                        className={`text-xs px-3 py-2 rounded-lg border transition-all ${
                          quizAnswers[qi] === oi
                            ? showResults
                              ? oi === q.answer
                                ? "border-[#00ff88]/50 bg-[#00ff88]/10 text-[#00ff88]"
                                : "border-[#ff3366]/50 bg-[#ff3366]/10 text-[#ff3366]"
                              : "border-[var(--u2-edu-accent)]/50 bg-[var(--u2-edu-accent)]/10 text-[var(--u2-edu-accent)]"
                            : "border-white/[0.08] bg-card text-slate-300 hover:bg-white/[0.05]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {!showResults ? (
              <button
                type="button"
                onClick={() => setShowResults(true)}
                disabled={Object.keys(quizAnswers).length < QUIZ.length}
                className="rounded-xl bg-gradient-to-r from-[var(--u2-edu-accent)] to-[var(--u2-edu-fun)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                Check Answers
              </button>
            ) : (
              <div className="text-sm text-slate-300">
                Score: <span className="text-[var(--u2-edu-success)] font-bold">{correctCount}/{QUIZ.length}</span>
              </div>
            )}
            <button
              type="button"
              className="rounded-xl bg-[var(--u2-edu-success)]/10 border border-[var(--u2-edu-success)]/30 px-6 py-2.5 text-sm font-semibold text-[var(--u2-edu-success)] hover:bg-[var(--u2-edu-success)]/20 transition-colors"
            >
              Complete Lesson (+100 XP)
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
