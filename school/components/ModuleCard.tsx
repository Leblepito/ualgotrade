"use client";

import type { ModuleStatus } from "@/lib/module-lock";

export type ModuleData = {
  title: string;
  level: string;
  icon: string;
  color: string;
  items: string[];
  href?: string;
};

type Props = {
  module: ModuleData;
  status: ModuleStatus;
  colors: { badge: string; icon: string };
  prerequisiteName?: string;
  quizScore?: number;
};

function LockIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="w-6 h-6 text-slate-300"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" strokeLinejoin="round" />
      <path d="M8 11V7a4 4 0 1 1 8 0v4" strokeLinecap="round" />
    </svg>
  );
}

function CheckBadge() {
  return (
    <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="w-3.5 h-3.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2.5}
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
      Completed
    </span>
  );
}

function CardContent({
  module,
  status,
  colors,
  quizScore,
}: Pick<Props, "module" | "status" | "colors" | "quizScore">) {
  return (
    <>
      {/* Header row */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <div
            className={`w-8 h-8 rounded-lg bg-gradient-to-br ${colors.icon} flex items-center justify-center text-[10px] font-bold text-white shrink-0`}
          >
            {module.icon}
          </div>
          <h2 className="text-lg sm:text-xl font-semibold text-white leading-tight">
            {module.title}
          </h2>
        </div>

        {status === "completed" ? (
          <CheckBadge />
        ) : (
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${colors.badge}`}
          >
            {module.level}
          </span>
        )}
      </div>

      {/* Items list */}
      <ul className="space-y-2 text-sm text-slate-300">
        {module.items.map((item) => (
          <li key={item} className="leading-relaxed flex gap-2">
            <span className="text-slate-500 mt-0.5 shrink-0">&bull;</span>
            {item}
          </li>
        ))}
      </ul>

      {/* Footer row */}
      {status === "unlocked" && module.href && (
        <div className="mt-4">
          <span className="inline-block bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 rounded-xl px-4 py-2 text-xs font-bold">
            Start Learning &rarr;
          </span>
        </div>
      )}

      {status === "completed" && (
        <div className="mt-4 flex items-center justify-between flex-wrap gap-2">
          {quizScore !== undefined && (
            <span className="text-xs font-semibold text-emerald-400">
              Quiz: {quizScore}%
            </span>
          )}
          <span className="text-xs font-semibold text-cyan-400 underline underline-offset-2">
            View Certificate &rarr;
          </span>
        </div>
      )}
    </>
  );
}

export default function ModuleCard({
  module,
  status,
  colors,
  prerequisiteName,
  quizScore,
}: Props) {
  const isClickable =
    (status === "unlocked" || status === "completed") && !!module.href;

  const borderClass =
    status === "completed"
      ? "border-emerald-500/40"
      : status === "coming-soon"
        ? "border-dashed border-white/20"
        : "border-white/10 hover:border-white/20";

  const inner = (
    <article
      className={`relative glass-card rounded-2xl p-4 sm:p-5 overflow-hidden border transition-colors duration-200
        ${borderClass}
        ${status === "locked" ? "opacity-60" : ""}
        ${status === "coming-soon" ? "" : ""}
        ${status === "completed" ? "hover:shadow-[0_0_0_1px_rgba(16,185,129,0.25)]" : ""}
      `}
    >
      {/* Locked overlay */}
      {status === "locked" && (
        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[1px] flex flex-col items-center justify-center z-10 gap-2 px-4 text-center">
          <LockIcon />
          <p className="text-sm font-semibold text-slate-200">
            {prerequisiteName
              ? `Complete "${prerequisiteName}" first`
              : "Locked"}
          </p>
          <p className="text-xs text-slate-400">Pass the quiz with 70%+ to unlock</p>
        </div>
      )}

      {/* Coming-soon overlay */}
      {status === "coming-soon" && (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <span className="rounded-full border border-dashed border-white/30 px-4 py-1.5 text-xs font-semibold text-slate-400 bg-slate-950/60 backdrop-blur-[1px]">
            Coming Soon
          </span>
        </div>
      )}

      <div className={status === "coming-soon" ? "opacity-40" : ""}>
        <CardContent
          module={module}
          status={status}
          colors={colors}
          quizScore={quizScore}
        />
      </div>
    </article>
  );

  if (isClickable && module.href) {
    const href =
      status === "completed" ? "/certificates" : module.href;
    return (
      <a href={href} className="block group outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-2xl">
        {inner}
      </a>
    );
  }

  return inner;
}
