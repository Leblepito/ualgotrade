"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import kidsSlides from "@/lib/kids-slides.json";
import { useI18n } from "@/lib/i18n/context";
import { LOCALES, LOCALE_FLAGS, type Locale } from "@/lib/i18n/locales";
import { Navbar } from "@/components/layout/Navbar";
import DrWaveChat from "@/components/education/DrWaveChat";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

interface KidsSlide {
  id: number;
  emoji: string;
  title: Record<string, string>;
  content: Record<string, string>;
  visual_cue: string;
  quiz: {
    question: Record<string, string>;
    options: Record<string, string[]>;
    correct: number;
  };
}

const slides: KidsSlide[] = kidsSlides as KidsSlide[];

/* ------------------------------------------------------------------ */
/*  Slide transition                                                     */
/* ------------------------------------------------------------------ */

function SlideTransition({
  slideKey,
  children,
}: {
  slideKey: number;
  children: React.ReactNode;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(false);
    const frame = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(frame);
  }, [slideKey]);

  return (
    <div
      className="transition-all duration-400 ease-out"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateX(0)" : "translateX(40px)",
      }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Kids Quiz Component                                                  */
/* ------------------------------------------------------------------ */

function SlideQuiz({
  quiz,
  lang,
  onCorrect,
  slideIndex: _slideIndex,
}: {
  quiz: KidsSlide["quiz"];
  lang: string;
  onCorrect: () => void;
  slideIndex: number;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const options = quiz.options[lang] || quiz.options["en"];
  const question = quiz.question[lang] || quiz.question["en"];

  const pick = (i: number) => {
    if (chosen !== null) return;
    setChosen(i);
    if (i === quiz.correct) {
      setShowCelebration(true);
      setTimeout(() => {
        setShowCelebration(false);
        onCorrect();
      }, 1000);
    }
  };

  const emojis = ["🅐", "🅑", "🅒", "🅓"];
  const bgColors = ["from-blue-500/20 to-blue-500/5", "from-purple-500/20 to-purple-500/5", "from-pink-500/20 to-pink-500/5", "from-orange-500/20 to-orange-500/5"];
  const borders = ["border-blue-500/30", "border-purple-500/30", "border-pink-500/30", "border-orange-500/30"];

  return (
    <div className="mt-6 bg-gradient-to-b from-indigo-950/50 to-slate-900/50 border border-indigo-500/20 rounded-3xl p-6">
      {/* Celebration overlay */}
      {showCelebration && (
        <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center">
          <div className="text-7xl animate-bounce">🎉</div>
        </div>
      )}

      <div className="flex items-center gap-2 mb-4">
        <span className="text-2xl">🎯</span>
        <p className="text-base font-extrabold text-white">Quick Quiz!</p>
      </div>
      <p className="text-slate-200 text-base mb-5 leading-relaxed font-medium">{question}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map((opt, i) => {
          let baseCls = `relative rounded-2xl border-2 p-4 text-left transition-all duration-200 font-bold text-sm flex items-center gap-3 `;

          if (chosen === null) {
            baseCls += `bg-gradient-to-br ${bgColors[i]} ${borders[i]} text-white hover:scale-[1.02] hover:shadow-lg cursor-pointer active:scale-95`;
          } else if (i === quiz.correct) {
            baseCls += "border-emerald-400 bg-emerald-500/20 text-emerald-200 scale-[1.02]";
          } else if (i === chosen) {
            baseCls += "border-rose-400 bg-rose-500/20 text-rose-300";
          } else {
            baseCls += "border-white/[0.05] bg-white/[0.02] text-slate-500";
          }

          return (
            <button key={i} onClick={() => pick(i)} className={baseCls}>
              <span className="text-lg shrink-0">
                {chosen !== null
                  ? i === quiz.correct
                    ? "✅"
                    : i === chosen
                    ? "❌"
                    : emojis[i]
                  : emojis[i]}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <div
          className={`mt-4 rounded-2xl p-4 text-center font-extrabold text-lg transition-all ${
            chosen === quiz.correct
              ? "bg-emerald-500/20 border-2 border-emerald-400 text-emerald-300"
              : "bg-rose-500/10 border-2 border-rose-400/50 text-rose-300"
          }`}
        >
          {chosen === quiz.correct
            ? "🌟 Amazing! You got it! +10 XP"
            : `Not quite! The answer was: ${options[quiz.correct]}`}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Star Progress Bar                                                    */
/* ------------------------------------------------------------------ */

function StarProgress({ total, completed, current }: { total: number; completed: Set<number>; current: number }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className={`flex items-center justify-center rounded-full font-black text-[10px] transition-all duration-300 ${
            i === current
              ? "w-8 h-8 bg-indigo-500 text-white scale-125 shadow-lg shadow-indigo-500/40"
              : completed.has(i)
              ? "w-7 h-7 bg-emerald-500/30 border-2 border-emerald-400 text-emerald-300"
              : "w-7 h-7 bg-white/[0.04] border border-white/[0.10] text-slate-600"
          }`}
        >
          {completed.has(i) ? "⭐" : i + 1}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main page                                                           */
/* ------------------------------------------------------------------ */

export default function KidsPage() {
  const { locale } = useI18n();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [selectedLang, setSelectedLang] = useState<string>(locale);
  const [completedSlides, setCompletedSlides] = useState<Set<number>>(new Set());
  const [quizKey, setQuizKey] = useState(0);
  const [showBanner, setShowBanner] = useState(false);

  const slide = slides[currentSlide];
  const lang = selectedLang;
  const allComplete = completedSlides.size === slides.length;

  useEffect(() => {
    if (allComplete) {
      requestAnimationFrame(() => setShowBanner(true));
    }
  }, [allComplete]);

  const goNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide((s) => s + 1);
      setQuizKey((k) => k + 1);
    }
  };

  const goPrev = () => {
    if (currentSlide > 0) {
      setCurrentSlide((s) => s - 1);
      setQuizKey((k) => k + 1);
    }
  };

  const handleCorrect = () => {
    setCompletedSlides((prev) => new Set(prev).add(currentSlide));
  };

  const completionPct = Math.round((completedSlides.size / slides.length) * 100);

  return (
    <div className="min-h-screen bg-background text-white">
      <Navbar />

      {/* Header — kid-friendly colorful */}
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/30 via-purple-900/20 to-pink-900/20 pointer-events-none" />
        {/* Decorative floating bubbles */}
        <div className="absolute top-4 right-20 w-16 h-16 rounded-full bg-yellow-400/10 blur-xl" />
        <div className="absolute top-8 right-8 w-10 h-10 rounded-full bg-pink-400/10 blur-lg" />
        <div className="absolute bottom-4 left-12 w-12 h-12 rounded-full bg-cyan-400/10 blur-lg" />

        <div className="relative max-w-4xl mx-auto px-6 py-10">
          <Link
            href="/education"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white mb-5 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Education Hub
          </Link>

          <div className="flex items-start justify-between flex-wrap gap-6">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/30 to-purple-500/20 border border-indigo-500/40 flex items-center justify-center text-3xl shadow-lg shadow-indigo-500/20">
                  🦉
                </div>
                <div>
                  <h1 className="font-display text-3xl font-extrabold bg-gradient-to-r from-[var(--u2-edu-accent)] via-[var(--u2-edu-fun)] to-[var(--u2-edu-warm)] bg-clip-text text-transparent">
                    Kids Corner
                  </h1>
                  <p className="text-slate-400 text-sm">With Grandmaster Owl</p>
                </div>
              </div>
              <p className="text-slate-400 text-sm max-w-md">
                Learn trading in a fun, simple way — stories, quizzes, and adventures for young traders!
              </p>
            </div>

            {/* Language selector */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-500 font-medium">Language:</span>
              {LOCALES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setSelectedLang(loc)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-bold transition-all ${
                    selectedLang === loc
                      ? "border-indigo-400/60 bg-indigo-500/20 text-indigo-200 shadow-lg shadow-indigo-500/20"
                      : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:text-white hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="text-base">{LOCALE_FLAGS[loc as Locale]}</span>
                  <span className="text-xs uppercase">{loc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Progress section */}
          <div className="mt-6 space-y-3">
            {/* Overall progress bar */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-3 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-all duration-700"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <span className="text-xs font-bold text-indigo-300 shrink-0">
                {completedSlides.size}/{slides.length} stars
              </span>
            </div>

            {/* Star dots */}
            <StarProgress
              total={slides.length}
              completed={completedSlides}
              current={currentSlide}
            />
          </div>
        </div>
      </section>

      {/* Slide area */}
      <section className="max-w-4xl mx-auto px-6 py-10">
        <SlideTransition slideKey={currentSlide}>
          {/* Slide card — big, colorful, kid-friendly */}
          <div className="bg-gradient-to-b from-slate-900/80 to-indigo-950/50 border border-indigo-500/20 rounded-3xl p-8 shadow-2xl shadow-indigo-900/20 relative overflow-hidden">
            {/* Decorative corner */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-indigo-500/10 to-transparent rounded-3xl pointer-events-none" />

            <div className="flex items-start gap-5 mb-6">
              {/* Big emoji */}
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center text-5xl shadow-lg shrink-0">
                {slide.emoji}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-3 py-0.5">
                    Lesson {currentSlide + 1} of {slides.length}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  {slide.title[lang] || slide.title["en"]}
                </h2>
              </div>
            </div>

            {/* Content box */}
            <div className="bg-gradient-to-br from-indigo-950/60 to-purple-950/40 border border-indigo-500/15 rounded-2xl p-6 mb-5">
              <p className="text-slate-100 text-base sm:text-lg leading-relaxed whitespace-pre-line font-medium">
                {slide.content[lang] || slide.content["en"]}
              </p>
            </div>

            {/* Visual cue */}
            <div className="flex items-center gap-2 mb-5 text-xs text-slate-500 bg-white/[0.02] rounded-xl px-4 py-2.5 border border-white/[0.04]">
              <span className="text-base">🎨</span>
              <span className="italic">{slide.visual_cue}</span>
            </div>

            <SlideQuiz
              key={quizKey}
              quiz={slide.quiz}
              lang={lang}
              onCorrect={handleCorrect}
              slideIndex={currentSlide}
            />
          </div>

          {/* Navigation — BIG buttons for kids */}
          <div className="flex items-center justify-between mt-6 gap-4">
            <button
              onClick={goPrev}
              disabled={currentSlide === 0}
              className="flex items-center gap-2 px-6 py-4 rounded-2xl border-2 border-white/[0.10] bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:border-white/20 hover:text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed text-sm font-extrabold hover:scale-[1.02] active:scale-95"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
              Back
            </button>

            {/* Slide indicator */}
            <div className="flex items-center gap-2">
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => { setCurrentSlide(i); setQuizKey((k) => k + 1); }}
                  className={`rounded-full transition-all duration-200 ${
                    i === currentSlide
                      ? "w-6 h-3 bg-indigo-400"
                      : completedSlides.has(i)
                      ? "w-3 h-3 bg-emerald-400/60"
                      : "w-3 h-3 bg-white/[0.10] hover:bg-white/20"
                  }`}
                />
              ))}
            </div>

            <button
              onClick={goNext}
              disabled={currentSlide === slides.length - 1}
              className="flex items-center gap-2 px-6 py-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed text-sm font-extrabold hover:scale-[1.02] active:scale-95 shadow-lg shadow-indigo-500/30"
            >
              Next
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </SlideTransition>

        {/* Dr. Wave AI Tutor */}
        <DrWaveChat
          pageContext="Kids Corner — teaching market basics, candles, Order Blocks, and Elliott Waves to children ages 7-12"
          quickQuestions={[
            "What is a candle on a chart?",
            "Why do prices go up and down?",
            "What is a Giant's Footprint (Order Block)?",
            "What are Elliott Waves?",
          ]}
        />

        {/* Completion banner */}
        {allComplete && (
          <div
            className="mt-8 bg-gradient-to-r from-emerald-900/50 via-cyan-900/40 to-indigo-900/50 border-2 border-emerald-400/30 rounded-3xl p-8 text-center transition-all duration-700 ease-out"
            style={{
              opacity: showBanner ? 1 : 0,
              transform: showBanner ? "scale(1) translateY(0)" : "scale(0.9) translateY(20px)",
            }}
          >
            <div className="text-7xl mb-4 animate-bounce">🏆</div>
            <h3 className="text-2xl font-extrabold text-white mb-2">You&apos;re a Star Trader!</h3>
            <p className="text-slate-300 text-base mb-2">
              You completed all {slides.length} lessons!
            </p>
            <p className="text-emerald-400 font-bold text-lg mb-6">
              +{slides.length * 10} XP Earned
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/education/school"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold hover:from-cyan-400 hover:to-blue-500 transition-all hover:scale-[1.02] shadow-lg shadow-cyan-500/20"
              >
                Go to Trading School 🎓
              </Link>
              <Link
                href="/education/games"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl border-2 border-emerald-400/30 bg-emerald-500/10 text-emerald-300 font-extrabold hover:bg-emerald-500/20 transition-all hover:scale-[1.02]"
              >
                Play Trading Games 🎮
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
