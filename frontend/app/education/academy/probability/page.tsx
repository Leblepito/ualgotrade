"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import ProbabilitySimulator from "@/components/education/academy/ProbabilitySimulator";
import MathFormula from "@/components/education/MathFormula";
import Link from "next/link";

const QUIZ = [
  { q: "If you have a 60% win rate with $150 avg win and $100 avg loss, what is your EV?", options: ["$50", "$60", "$90", "$150"], answer: 0 },
  { q: "Can a system with 40% win rate be profitable?", options: ["Never", "Only with very high R:R", "Only in bull markets", "Only with leverage"], answer: 1 },
];

export default function ProbabilityLesson() {
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);
  const correctCount = QUIZ.filter((q, i) => quizAnswers[i] === q.answer).length;

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <section className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/education/academy" className="text-xs text-slate-500 hover:text-slate-300 mb-4 inline-block">&larr; Back to Academy</Link>
        <h1 className="text-2xl font-bold text-white mb-2">Probability & Expected Value</h1>
        <p className="text-slate-400 text-sm mb-8">
          Trading is a probability game. Learn to calculate Expected Value (EV) and understand why a profitable system does not need a high win rate.
        </p>

        <div className="space-y-8">
          <div>
            <h2 className="text-lg font-bold text-white mb-3">Expected Value</h2>
            <p className="text-sm text-slate-400 mb-3">
              EV tells you how much you expect to make per trade over the long run. A positive EV system will be profitable given enough trades.
            </p>
            <MathFormula label="Expected Value" formula="EV = (Win Rate x Avg Win) - (Loss Rate x Avg Loss)" />
          </div>

          <div>
            <h2 className="text-lg font-bold text-white mb-3">Monte Carlo Simulator</h2>
            <ProbabilitySimulator />
          </div>

          <div>
            <h2 className="text-lg font-bold text-white mb-3">Quiz</h2>
            <div className="space-y-4">
              {QUIZ.map((q, qi) => (
                <div key={qi} className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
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
                              : "border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff]"
                            : "border-white/[0.06] bg-white/[0.02] text-slate-300 hover:bg-white/[0.04]"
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
                className="rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                Check Answers
              </button>
            ) : (
              <div className="text-sm text-slate-300">
                Score: <span className="text-[#00ff88] font-bold">{correctCount}/{QUIZ.length}</span>
              </div>
            )}
            <button
              type="button"
              className="rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 px-6 py-2.5 text-sm font-semibold text-[#00ff88] hover:bg-[#00ff88]/20 transition-colors"
            >
              Complete Lesson (+200 XP)
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
