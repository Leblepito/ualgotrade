import { SkeletonPulse, SkeletonChart } from "@/components/SkeletonPatterns";

export default function AnalysisLoading() {
  return (
    <main className="flex-grow px-4 py-6 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Symbol selector + timeframe */}
        <div className="flex gap-3">
          <SkeletonPulse className="h-10 w-40 rounded-lg" />
          <SkeletonPulse className="h-10 w-28 rounded-lg" />
        </div>

        {/* Chart area */}
        <SkeletonChart />

        {/* Analysis panels: 2 columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl p-5 space-y-3 border border-white/[0.06] bg-[#0d1117]"
            >
              <SkeletonPulse className="h-4 w-32" />
              <SkeletonPulse className="h-3 w-full" />
              <SkeletonPulse className="h-3 w-5/6" />
              <SkeletonPulse className="h-3 w-4/6" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
