"use client";

import { useState } from "react";

type Question = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

type Props = {
  title: string;
  questions: Question[];
  onComplete?: (score: number, total: number) => void;
};

export default function QuizComponent({ title, questions, onComplete }: Props) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [finished, setFinished] = useState(false);

  const current = questions[currentIdx];

  const handleSelect = (optionIdx: number) => {
    if (selected !== null) return;
    setSelected(optionIdx);
    setShowExplanation(true);
    if (optionIdx === current.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setSelected(null);
      setShowExplanation(false);
    } else {
      setFinished(true);
      const finalScore = selected === current.correctIndex ? score + 1 : score;
      onComplete?.(finalScore, questions.length);
    }
  };

  if (finished) {
    const finalScore = score;
    const pct = Math.round((finalScore / questions.length) * 100);
    return (
      <div className="glass-panel rounded-2xl p-5 sm:p-7 text-center">
        <h3 className="text-lg font-bold text-white mb-2">{title} — Complete!</h3>
        <p className="text-3xl font-bold tabular-nums mb-1">
          <span className={pct >= 70 ? "text-emerald-300" : "text-rose-300"}>{finalScore}/{questions.length}</span>
        </p>
        <p className="text-sm text-slate-400 mb-4">{pct}% correct</p>
        <button
          type="button"
          onClick={() => { setCurrentIdx(0); setScore(0); setSelected(null); setShowExplanation(false); setFinished(false); }}
          className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
        >
          Retry Quiz
        </button>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-2xl p-5 sm:p-7">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <span className="text-xs text-slate-400">{currentIdx + 1}/{questions.length}</span>
      </div>

      <p className="text-sm text-slate-200 mb-4">{current.question}</p>

      <div className="space-y-2 mb-4">
        {current.options.map((opt, i) => {
          let cls = "border border-white/10 bg-slate-800/40 text-slate-200 hover:bg-white/10";
          if (selected !== null) {
            if (i === current.correctIndex) cls = "border border-emerald-500/50 bg-emerald-500/20 text-emerald-200";
            else if (i === selected) cls = "border border-rose-500/50 bg-rose-500/20 text-rose-200";
            else cls = "border border-white/5 bg-slate-800/20 text-slate-500";
          }
          return (
            <button
              key={i}
              type="button"
              onClick={() => handleSelect(i)}
              disabled={selected !== null}
              className={`w-full text-left rounded-xl px-4 py-3 text-sm font-medium transition-all ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {showExplanation && (
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-3 mb-4">
          <p className="text-xs text-slate-400 mb-1">Explanation</p>
          <p className="text-sm text-slate-200">{current.explanation}</p>
        </div>
      )}

      {selected !== null && (
        <button
          type="button"
          onClick={handleNext}
          className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
        >
          {currentIdx + 1 < questions.length ? "Next Question" : "See Results"}
        </button>
      )}
    </div>
  );
}

export type { Question };
