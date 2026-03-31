"use client";

import { useState, useEffect, useCallback, useRef } from "react";

// ── Types ────────────────────────────────────────────────────────────────────

/** Full question (legacy — used by candle-quiz where answers are client-side) */
export type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  type?: "multiple-choice" | "true-false";
  xpValue?: number;
};

/** Server-safe question — no correctIndex or explanation */
export type SecureQuizQuestion = {
  question: string;
  options: string[];
  type?: "multiple-choice" | "true-false";
  xpValue?: number;
};

// Re-export for backward compatibility
export type Question = QuizQuestion;

export type QuizResult = {
  score: number;
  total: number;
  percentage: number;
  xpEarned: number;
  answers: AnswerRecord[];
};

type AnswerRecord = {
  questionIdx: number;
  selectedIdx: number;
  correct: boolean;
  timeSpent: number; // seconds
};

type QuizEngineProps = {
  title: string;
  /** Legacy: full questions with correctIndex (client-side validation) */
  questions?: QuizQuestion[];
  /** Secure: server-side validation via /api/quiz/[moduleId] */
  serverModuleId?: string;
  timerPerQuestion?: number; // default 30, 0 = no timer
  onComplete?: (result: QuizResult) => void;
  onRequestHint?: (
    question: string,
    wrongAnswer: string,
    correctAnswer: string
  ) => void;
  suggestedNextModule?: { title: string; href: string };
};

// ── XP Calculation ───────────────────────────────────────────────────────────

function calcXP(
  correct: boolean,
  timeSpent: number,
  timerPerQuestion: number,
  baseXP: number,
  currentStreak: number
): number {
  if (!correct) return 0;
  let xp = baseXP;
  // Time bonus (only meaningful when timer is active)
  if (timerPerQuestion > 0) {
    if (timeSpent < 10) xp += 5;
    else if (timeSpent < 20) xp += 3;
    else xp += 1;
  }
  // Streak bonus: 3+ correct in a row gives +3 per question in streak
  if (currentStreak >= 2) xp += 3; // currentStreak is the count *before* this answer
  return xp;
}

// ── Timer Bar Colors ─────────────────────────────────────────────────────────

function timerBarColor(ratio: number): string {
  if (ratio > 0.5) return "bg-cyan-500";
  if (ratio > 0.25) return "bg-amber-500";
  return "bg-rose-500";
}

// ── Component ────────────────────────────────────────────────────────────────

export default function QuizEngine({
  title,
  questions: legacyQuestions,
  serverModuleId,
  timerPerQuestion = 30,
  onComplete,
  onRequestHint,
  suggestedNextModule,
}: QuizEngineProps) {
  // Server-mode state: fetch questions from API
  const [serverQuestions, setServerQuestions] = useState<SecureQuizQuestion[] | null>(null);
  const [serverLoading, setServerLoading] = useState(!!serverModuleId);
  // Per-question server response cache (correctIndex + explanation for already-answered Qs)
  const serverAnswersRef = useRef<Map<number, { correctIndex: number; explanation: string }>>(new Map());

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [finished, setFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timerPerQuestion > 0 ? timerPerQuestion : 0);
  const [timedOut, setTimedOut] = useState(false);
  const [totalXP, setTotalXP] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [validating, setValidating] = useState(false);
  const [currentExplanation, setCurrentExplanation] = useState<string>("");
  const [currentCorrectIdx, setCurrentCorrectIdx] = useState<number | null>(null);

  const questionStartRef = useRef(Date.now());
  const timerActiveRef = useRef(timerPerQuestion > 0);
  const firstOptionRef = useRef<HTMLButtonElement>(null);

  // Fetch questions from server when serverModuleId is set
  useEffect(() => {
    if (!serverModuleId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/quiz/${serverModuleId}`, { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load quiz");
        const data = await res.json();
        if (!cancelled) {
          setServerQuestions(data.questions);
          setServerLoading(false);
        }
      } catch {
        if (!cancelled) setServerLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [serverModuleId]);

  const isServerMode = !!serverModuleId;
  const questions: (QuizQuestion | SecureQuizQuestion)[] = isServerMode
    ? (serverQuestions ?? [])
    : (legacyQuestions ?? []);
  const current = questions[currentIdx] as QuizQuestion & { correctIndex?: number; explanation?: string };

  // In server mode, correctIndex and explanation come from server response
  const effectiveCorrectIdx = isServerMode ? currentCorrectIdx : (current?.correctIndex ?? null);
  const effectiveExplanation = isServerMode ? currentExplanation : (current?.explanation ?? "");

  if (serverLoading) {
    return (
      <div className="glass-panel rounded-2xl p-5 sm:p-7 text-center">
        <p className="text-sm text-slate-400">Loading quiz...</p>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="glass-panel rounded-2xl p-5 sm:p-7 text-center">
        <p className="text-sm text-slate-400">No quiz questions available.</p>
      </div>
    );
  }

  // Reset state when moving to a new question
  const resetForQuestion = useCallback(() => {
    setSelected(null);
    setShowExplanation(false);
    setTimedOut(false);
    setValidating(false);
    setCurrentCorrectIdx(null);
    setCurrentExplanation("");
    if (timerPerQuestion > 0) setTimeLeft(timerPerQuestion);
    questionStartRef.current = Date.now();
    setTimeout(() => firstOptionRef.current?.focus(), 50);
  }, [timerPerQuestion]);

  // Timer effect
  useEffect(() => {
    if (!timerActiveRef.current || timerPerQuestion <= 0 || selected !== null || finished) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          // Auto-select wrong: pick a wrong index (not the correct one)
          const wrongIdx = effectiveCorrectIdx === 0 ? 1 : 0;
          handleAutoTimeout(wrongIdx);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, timerPerQuestion, selected, finished]);

  /** Server-side answer validation */
  const validateWithServer = useCallback(
    async (questionIdx: number, selectedIdx: number): Promise<{ correct: boolean; correctIndex: number; explanation: string }> => {
      if (!serverModuleId) {
        // Legacy mode: read from question directly
        const q = questions[questionIdx] as QuizQuestion;
        return { correct: selectedIdx === q.correctIndex, correctIndex: q.correctIndex, explanation: q.explanation };
      }
      try {
        const res = await fetch(`/api/quiz/${serverModuleId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ questionIdx, selectedIdx }),
        });
        if (res.ok) {
          const data = await res.json();
          serverAnswersRef.current.set(questionIdx, { correctIndex: data.correctIndex, explanation: data.explanation });
          return data;
        }
      } catch { /* fall through */ }
      // Fallback: treat as wrong if server unreachable
      return { correct: false, correctIndex: -1, explanation: "Could not validate answer." };
    },
    [serverModuleId, questions],
  );

  const handleAutoTimeout = useCallback(
    (wrongIdx: number) => {
      setTimedOut(true);
      setSelected(wrongIdx);
      setValidating(true);

      validateWithServer(currentIdx, wrongIdx).then((result) => {
        setCurrentCorrectIdx(result.correctIndex);
        setCurrentExplanation(result.explanation);
        setShowExplanation(true);
        setValidating(false);
      });

      const record: AnswerRecord = {
        questionIdx: currentIdx,
        selectedIdx: wrongIdx,
        correct: false,
        timeSpent: timerPerQuestion,
      };
      setAnswers((prev) => [...prev, record]);
      setStreak(0);
    },
    [currentIdx, timerPerQuestion, validateWithServer],
  );

  const handleSelect = useCallback(
    (optionIdx: number) => {
      if (selected !== null || validating) return;

      const timeSpent = Math.round((Date.now() - questionStartRef.current) / 1000);
      setSelected(optionIdx);
      setValidating(true);

      validateWithServer(currentIdx, optionIdx).then((result) => {
        const correct = result.correct;
        const baseXP = (current as QuizQuestion).xpValue ?? 10;
        const newStreak = correct ? streak + 1 : 0;
        const xpGained = calcXP(correct, timeSpent, timerPerQuestion, baseXP, streak);

        setCurrentCorrectIdx(result.correctIndex);
        setCurrentExplanation(result.explanation);
        setShowExplanation(true);
        setStreak(newStreak);
        setBestStreak((prev) => Math.max(prev, newStreak));
        setTotalXP((prev) => prev + xpGained);
        setValidating(false);

        const record: AnswerRecord = {
          questionIdx: currentIdx,
          selectedIdx: optionIdx,
          correct,
          timeSpent,
        };
        setAnswers((prev) => [...prev, record]);
      });
    },
    [selected, validating, current, currentIdx, streak, timerPerQuestion, validateWithServer],
  );

  // Keyboard shortcut: press 1-4 to select answer
  useEffect(() => {
    if (selected !== null || finished) return;
    const handler = (e: KeyboardEvent) => {
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= current.options.length) {
        handleSelect(num - 1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selected, finished, current, handleSelect]);

  const handleNext = useCallback(() => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      resetForQuestion();
    } else {
      // Use functional update form to read the latest answers state,
      // since the last handleSelect's setAnswers may not have flushed yet.
      setAnswers((latestAnswers) => {
        const score = latestAnswers.filter((a) => a.correct).length;
        const total = questions.length;
        const percentage = Math.round((score / total) * 100);

        const result: QuizResult = {
          score,
          total,
          percentage,
          xpEarned: totalXP,
          answers: latestAnswers,
        };
        onComplete?.(result);
        return latestAnswers; // no mutation
      });
      setFinished(true);
    }
  }, [currentIdx, questions.length, totalXP, onComplete, resetForQuestion]);

  const handleRetry = useCallback(() => {
    setCurrentIdx(0);
    setSelected(null);
    setShowExplanation(false);
    setAnswers([]);
    setFinished(false);
    setTimedOut(false);
    setTotalXP(0);
    setStreak(0);
    setBestStreak(0);
    if (timerPerQuestion > 0) setTimeLeft(timerPerQuestion);
    questionStartRef.current = Date.now();
  }, [timerPerQuestion]);

  // ── Result Screen ──────────────────────────────────────────────────────────

  if (finished) {
    const score = answers.filter((a) => a.correct).length;
    const total = questions.length;
    const percentage = Math.round((score / total) * 100);
    const timedOutCount = answers.filter(
      (a) => !a.correct && a.timeSpent >= timerPerQuestion && timerPerQuestion > 0
    ).length;
    const wrongCount = answers.filter((a) => !a.correct).length;
    const avgTime =
      answers.length > 0
        ? Math.round(answers.reduce((s, a) => s + a.timeSpent, 0) / answers.length)
        : 0;

    const scoreColor =
      percentage >= 70
        ? "text-emerald-300"
        : percentage >= 50
        ? "text-amber-300"
        : "text-rose-300";

    return (
      <div className="glass-panel rounded-2xl p-5 sm:p-7 text-center">
        <h3 className="text-lg font-bold text-white mb-4">{title} — Complete!</h3>

        {/* Main score */}
        <p
          aria-label={`Score: ${score} out of ${total}, ${percentage} percent`}
          className={`text-5xl font-bold tabular-nums mb-1 ${scoreColor}`}
        >
          {score}/{total}
        </p>
        <p className="text-sm text-slate-400 mb-3">{percentage}% correct</p>

        {/* XP earned */}
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 mb-5">
          <span className="text-base">🎯</span>
          <span className="text-sm font-bold text-emerald-300">{totalXP} XP earned</span>
        </div>

        {/* Performance breakdown */}
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 mb-5 text-left space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Correct</span>
            <span className="font-semibold text-emerald-300">{score}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Wrong</span>
            <span className="font-semibold text-rose-300">{wrongCount - timedOutCount}</span>
          </div>
          {timerPerQuestion > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Timed Out</span>
              <span className="font-semibold text-amber-300">{timedOutCount}</span>
            </div>
          )}
          <div className="border-t border-white/[0.06] pt-2 flex items-center justify-between text-sm">
            <span className="text-slate-400">Avg. time per question</span>
            <span className="font-semibold text-slate-200">{avgTime}s</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Best streak</span>
            <span className="font-semibold text-cyan-300">{bestStreak} questions</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
          >
            Retry Quiz
          </button>
          {suggestedNextModule && (
            <a
              href={suggestedNextModule.href}
              className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
            >
              {suggestedNextModule.title} →
            </a>
          )}
        </div>
      </div>
    );
  }

  // ── Question Screen ────────────────────────────────────────────────────────

  const isTrueFalse = current.type === "true-false";
  const timerRatio = timerPerQuestion > 0 ? timeLeft / timerPerQuestion : 1;

  return (
    <div className="glass-panel rounded-2xl overflow-hidden">
      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {showExplanation && selected !== null && effectiveCorrectIdx !== null && (
          selected === effectiveCorrectIdx
            ? `Correct! ${effectiveExplanation}`
            : `Incorrect. The correct answer is ${current.options[effectiveCorrectIdx] ?? ""}. ${effectiveExplanation}`
        )}
        {timedOut && "Time is up! Moving to explanation."}
        {finished && `Quiz complete! You scored ${answers.filter(a => a.correct).length} out of ${questions.length}.`}
      </div>

      {/* Timer bar — absolute top */}
      {timerPerQuestion > 0 && (
        <div className="relative h-[3px] w-full bg-slate-800/60">
          <div
            role="progressbar"
            aria-valuenow={timeLeft}
            aria-valuemax={timerPerQuestion}
            aria-label={`${timeLeft} seconds remaining`}
            className={`h-full transition-all duration-1000 ease-linear ${timerBarColor(timerRatio)}`}
            style={{ width: `${timerRatio * 100}%` }}
          />
        </div>
      )}

      <div className="p-5 sm:p-7">
        {/* Progress dots */}
        <div className="flex items-center gap-1.5 mb-5 flex-wrap">
          {questions.map((_, i) => {
            let dotCls: string;
            if (i < currentIdx) dotCls = "bg-cyan-400"; // answered
            else if (i === currentIdx) dotCls = "bg-cyan-400 animate-pulse"; // current
            else dotCls = "bg-slate-700"; // remaining
            return (
              <span key={i} className={`w-2 h-2 rounded-full ${dotCls}`} />
            );
          })}
          <span className="ml-auto text-xs text-slate-400 tabular-nums">
            {currentIdx + 1}/{questions.length}
          </span>
        </div>

        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-1">
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          {timerPerQuestion > 0 && (
            <span
              className={`text-xs font-bold tabular-nums shrink-0 ${
                timeLeft <= 10 ? "text-rose-400" : "text-slate-400"
              }`}
            >
              {timeLeft}s
            </span>
          )}
        </div>

        {/* Question text */}
        <p className="text-sm text-slate-200 mb-4 leading-relaxed">{current.question}</p>

        {/* Options */}
        <div
          role="radiogroup"
          aria-label={`Question ${currentIdx + 1}: ${current.question}`}
          className={
            isTrueFalse
              ? "grid grid-cols-2 gap-2 mb-4"
              : "space-y-2 mb-4"
          }
        >
          {current.options.map((opt, i) => {
            let cls: string;
            if (selected === null) {
              cls =
                "border border-white/10 bg-slate-800/40 text-slate-200 hover:bg-white/10 cursor-pointer";
            } else if (validating) {
              // Still waiting for server — highlight selected, dim others
              cls = i === selected
                ? "border border-cyan-500/50 bg-cyan-500/20 text-cyan-200 cursor-default animate-pulse"
                : "border border-white/5 bg-slate-800/20 text-slate-500 cursor-default";
            } else if (i === effectiveCorrectIdx) {
              cls =
                "border border-emerald-500/50 bg-emerald-500/20 text-emerald-200 cursor-default";
            } else if (i === selected) {
              cls =
                "border border-rose-500/50 bg-rose-500/20 text-rose-200 cursor-default";
            } else {
              cls =
                "border border-white/5 bg-slate-800/20 text-slate-500 cursor-default";
            }

            return (
              <button
                key={i}
                ref={i === 0 ? firstOptionRef : undefined}
                type="button"
                role="radio"
                aria-checked={selected === i}
                aria-label={`Option ${i + 1}: ${opt}`}
                onClick={() => handleSelect(i)}
                disabled={selected !== null}
                className={`w-full text-left rounded-xl px-4 py-3 text-sm font-medium transition-all ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {selected === null && !finished && (
          <p className="text-[10px] text-slate-600 mt-1">Press 1-{current.options.length} to select</p>
        )}

        {/* Time's up message */}
        {timedOut && (
          <p className="text-xs font-semibold text-amber-400 mb-3">
            Time&apos;s up! The correct answer is highlighted above.
          </p>
        )}

        {/* Explanation */}
        {showExplanation && (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-3 mb-4">
            <p className="text-xs text-slate-400 mb-1">Explanation</p>
            <p className="text-sm text-slate-200">{effectiveExplanation}</p>

            {/* Dr. Wave hint button — only on wrong answer with handler provided */}
            {selected !== null &&
              effectiveCorrectIdx !== null &&
              selected !== effectiveCorrectIdx &&
              onRequestHint && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestHint(
                      current.question,
                      current.options[selected],
                      current.options[effectiveCorrectIdx] ?? "",
                    )
                  }
                  className="mt-2.5 inline-flex items-center gap-1.5 border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 rounded-xl px-3 py-1.5 text-xs transition-colors"
                >
                  <span className="w-4 h-4 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 inline-flex items-center justify-center text-[8px] font-bold text-white shrink-0">
                    DW
                  </span>
                  Ask Dr. Wave
                </button>
              )}
          </div>
        )}

        {/* XP streak indicator */}
        {streak >= 3 && selected !== null && (
          <p className="text-xs font-semibold text-amber-300 mb-3">
            {streak} question streak! +3 bonus XP
          </p>
        )}

        {/* Validating indicator */}
        {validating && (
          <p className="text-xs text-cyan-400 mb-3 animate-pulse">Validating answer...</p>
        )}

        {/* Next / Results button */}
        {selected !== null && !validating && (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
          >
            {currentIdx + 1 < questions.length ? "Next Question" : "See Results"}
          </button>
        )}
      </div>
    </div>
  );
}
