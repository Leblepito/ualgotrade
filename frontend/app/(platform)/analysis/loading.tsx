import { SkeletonPulse, SkeletonChart } from "@/components/SkeletonPatterns";

export default function AnalysisLoading() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Navbar skeleton */}
      <div className="w-full h-16 sm:h-20 border-b border-white/[0.06] bg-[#0d1117]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between">
          <SkeletonPulse className="h-8 w-32" />
          <div className="hidden sm:flex gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonPulse key={i} className="h-8 w-20 rounded-lg" />
            ))}
          </div>
        </div>
      </div>

      {/* Content skeleton */}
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
    </div>
  );
}
