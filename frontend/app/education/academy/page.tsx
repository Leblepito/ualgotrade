"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import LessonCard from "@/components/education/academy/LessonCard";
import { BarChart3, Scale, Dice5, Waves, Briefcase } from "lucide-react";

const LESSONS = [
  { slug: "correlation-matrix", icon: <BarChart3 className="w-5 h-5 text-cyan-400" strokeWidth={1.5} />, title: "Correlation Matrix", difficulty: "intermediate" as const, xpReward: 150, completed: false },
  { slug: "risk-reward", icon: <Scale className="w-5 h-5 text-emerald-400" strokeWidth={1.5} />, title: "Risk & Reward", difficulty: "beginner" as const, xpReward: 100, completed: false },
  { slug: "probability", icon: <Dice5 className="w-5 h-5 text-blue-400" strokeWidth={1.5} />, title: "Probability & EV", difficulty: "intermediate" as const, xpReward: 200, completed: false },
  { slug: "volatility", icon: <Waves className="w-5 h-5 text-amber-400" strokeWidth={1.5} />, title: "Volatility & ATR", difficulty: "beginner" as const, xpReward: 120, completed: false },
  { slug: "portfolio", icon: <Briefcase className="w-5 h-5 text-violet-400" strokeWidth={1.5} />, title: "Portfolio Theory", difficulty: "advanced" as const, xpReward: 250, completed: false },
];

export default function AcademyPage() {
  const [completedCount] = useState(0);
  const progressPct = (completedCount / LESSONS.length) * 100;

  return (
    <main className="min-h-screen bg-background text-white">
      <Navbar />
      <section className="max-w-5xl mx-auto px-6 py-12">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--u2-edu-accent)]/10 border border-[var(--u2-edu-accent)]/25 text-[var(--u2-edu-accent)] text-xs font-semibold mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--u2-edu-accent)] animate-pulse" />
            Trading Math Academy
          </div>
          <h1 className="font-display text-3xl font-bold text-white mb-2">Trading Math Academy</h1>
          <p className="text-slate-400 text-sm mb-6">
            Master the mathematical foundations of trading: correlation, risk management, probability, volatility, and portfolio optimization.
          </p>

          <div className="flex items-center gap-3 mb-2">
            <span className="text-xs text-slate-400">Progress</span>
            <span className="text-xs font-bold text-[var(--u2-edu-accent)]">{completedCount}/{LESSONS.length}</span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden mb-8">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--u2-edu-accent)] to-[var(--u2-edu-warm)] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {LESSONS.map((lesson) => (
            <LessonCard key={lesson.slug} {...lesson} />
          ))}
        </div>
      </section>
    </main>
  );
}
