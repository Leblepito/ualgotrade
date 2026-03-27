"use client";

type ModuleProgress = {
  title: string;
  totalLessons: number;
  completedLessons: number;
};

type Props = {
  modules: ModuleProgress[];
};

export default function ProgressTracker({ modules }: Props) {
  const totalLessons = modules.reduce((sum, m) => sum + m.totalLessons, 0);
  const completedLessons = modules.reduce((sum, m) => sum + m.completedLessons, 0);
  const overallPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white">Your Progress</h3>
        <span className="text-xs text-slate-400">{overallPct}% complete</span>
      </div>

      {/* Overall bar */}
      <div className="h-2 bg-slate-800/50 rounded-full overflow-hidden mb-4">
        <div
          className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full transition-all duration-500"
          style={{ width: `${overallPct}%` }}
        />
      </div>

      {/* Per module */}
      <div className="space-y-2.5">
        {modules.map((mod) => {
          const pct = mod.totalLessons > 0 ? Math.round((mod.completedLessons / mod.totalLessons) * 100) : 0;
          return (
            <div key={mod.title}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-slate-300">{mod.title}</span>
                <span className="text-[10px] text-slate-500">{mod.completedLessons}/{mod.totalLessons}</span>
              </div>
              <div className="h-1.5 bg-slate-800/50 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-500/60 rounded-full transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export type { ModuleProgress };
