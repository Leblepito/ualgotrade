"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import InteractiveMatrix from "@/components/education/academy/InteractiveMatrix";
import MathFormula from "@/components/education/MathFormula";
import Link from "next/link";

const QUIZ = [
  { q: "What does a correlation of +1.0 mean?", options: ["Assets move in opposite directions", "Assets move together perfectly", "No relationship", "Random movement"], answer: 1 },
  { q: "Which correlation value gives the best diversification?", options: ["+0.95", "+0.50", "-0.50", "0.00"], answer: 2 },
];

export default function CorrelationMatrixLesson() {
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);
  const correctCount = QUIZ.filter((q, i) => quizAnswers[i] === q.answer).length;

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <section className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/education/academy" className="text-xs text-slate-500 hover:text-slate-300 mb-4 inline-block">&larr; Back to Academy</Link>
        <h1 className="text-2xl font-bold text-white mb-2">Correlation Matrix</h1>
        <p className="text-slate-400 text-sm mb-8">
          Understand how different crypto assets move in relation to each other. Correlation measures the statistical relationship between two assets on a scale from -1 to +1.
        </p>

        <div className="space-y-8">
          <div>
            <h2 className="text-lg font-bold text-white mb-3">Key Concepts</h2>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><span className="text-[#00ff88] font-bold">+1.0</span> = Perfect positive correlation (move together)</li>
              <li><span className="text-white font-bold">0.0</span> = No correlation (independent movement)</li>
              <li><span className="text-[#ff3366] font-bold">-1.0</span> = Perfect negative correlation (move opposite)</li>
            </ul>
            <MathFormula label="Pearson Correlation" formula="\rho = \frac{\text{Cov}(X,Y)}{\sigma_X \cdot \sigma_Y}" />
          </div>

          <div>
            <h2 className="text-lg font-bold text-white mb-3">Interactive Correlation Heatmap</h2>
            <InteractiveMatrix />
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
              Complete Lesson (+150 XP)
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
