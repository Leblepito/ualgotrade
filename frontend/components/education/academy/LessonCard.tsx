"use client";

import Link from "next/link";

interface LessonCardProps {
  slug: string;
  icon: React.ReactNode;
  title: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  xpReward: number;
  completed: boolean;
}

const DIFFICULTY_STYLES = {
  beginner: "bg-[var(--u2-edu-success)]/10 text-[var(--u2-edu-success)] border-[var(--u2-edu-success)]/30",
  intermediate: "bg-[var(--u2-edu-accent)]/10 text-[var(--u2-edu-accent)] border-[var(--u2-edu-accent)]/30",
  advanced: "bg-[var(--u2-edu-warm)]/10 text-[var(--u2-edu-warm)] border-[var(--u2-edu-warm)]/30",
};

export default function LessonCard({ slug, icon, title, difficulty, xpReward, completed }: LessonCardProps) {
  return (
    <Link
      href={`/education/academy/${slug}`}
      className="group relative flex flex-col rounded-xl bg-card border border-white/[0.08] p-5 hover:bg-white/[0.05] hover:border-[var(--u2-edu-accent)]/20 transition-all duration-300"
    >
      {completed && (
        <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-[var(--u2-edu-success)]/20 border border-[var(--u2-edu-success)]/40 flex items-center justify-center">
          <span className="text-[var(--u2-edu-success)] text-xs font-bold">&#10003;</span>
        </div>
      )}
      <div className="mb-3 group-hover:scale-110 transition-transform duration-300">{icon}</div>
      <h3 className="text-sm font-bold text-white mb-2">{title}</h3>
      <div className="flex items-center gap-2 mt-auto">
        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${DIFFICULTY_STYLES[difficulty]}`}>
          {difficulty}
        </span>
        <span className="text-[10px] text-[var(--u2-edu-warm)] font-bold">+{xpReward} XP</span>
      </div>
    </Link>
  );
}
