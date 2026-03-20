"use client";

import Link from "next/link";

interface LessonCardProps {
  slug: string;
  icon: string;
  title: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  xpReward: number;
  completed: boolean;
}

const DIFFICULTY_STYLES = {
  beginner: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  intermediate: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  advanced: "bg-amber-500/10 text-amber-400 border-amber-500/30",
};

export default function LessonCard({ slug, icon, title, difficulty, xpReward, completed }: LessonCardProps) {
  return (
    <Link
      href={`/education/academy/${slug}`}
      className="group relative flex flex-col rounded-xl bg-white/[0.03] border border-white/[0.06] p-5 hover:bg-white/[0.05] hover:border-white/[0.12] transition-all duration-200"
    >
      {completed && (
        <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-[#00ff88]/20 border border-[#00ff88]/40 flex items-center justify-center">
          <span className="text-[#00ff88] text-xs font-bold">&#10003;</span>
        </div>
      )}
      <div className="text-3xl mb-3 group-hover:scale-110 transition-transform">{icon}</div>
      <h3 className="text-sm font-bold text-white mb-2">{title}</h3>
      <div className="flex items-center gap-2 mt-auto">
        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${DIFFICULTY_STYLES[difficulty]}`}>
          {difficulty}
        </span>
        <span className="text-[10px] text-[#00f0ff] font-bold">+{xpReward} XP</span>
      </div>
    </Link>
  );
}
