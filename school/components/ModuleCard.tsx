"use client";

type ModuleData = {
  title: string;
  level: string;
  icon: string;
  color: string;
  items: string[];
};

type Props = {
  module: ModuleData;
  locked: boolean;
  colors: { badge: string; icon: string };
};

export default function ModuleCard({ module, locked, colors }: Props) {
  return (
    <article className="relative glass-card rounded-2xl p-4 sm:p-5 overflow-hidden">
      {locked && (
        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center z-10">
          <span className="rounded-full border border-white/20 px-3 py-1 text-xs font-semibold text-slate-200">
            Locked
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${colors.icon} flex items-center justify-center text-[10px] font-bold text-white`}>
            {module.icon}
          </div>
          <h2 className="text-lg sm:text-xl font-semibold text-white">{module.title}</h2>
        </div>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${colors.badge}`}>
          {module.level}
        </span>
      </div>
      <ul className="space-y-2 text-sm text-slate-300">
        {module.items.map((item) => (
          <li key={item} className="leading-relaxed flex gap-2">
            <span className="text-slate-500 mt-0.5 shrink-0">&bull;</span>
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}

export type { ModuleData };
