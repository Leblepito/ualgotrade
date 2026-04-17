import { SkeletonPulse, SkeletonChart, SkeletonTable } from "@/components/SkeletonPatterns";

export default function PerformanceLoading() {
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
          {/* Period tabs row */}
          <div className="flex gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonPulse key={i} className="h-9 w-16 rounded-lg" />
            ))}
          </div>

          {/* 4 KPI stat boxes */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl p-4 space-y-2 border border-white/[0.06] bg-[#0d1117]"
              >
                <SkeletonPulse className="h-3 w-16" />
                <SkeletonPulse className="h-7 w-24" />
              </div>
            ))}
          </div>

          {/* Chart */}
          <SkeletonChart />

          {/* Table */}
          <SkeletonTable rows={8} cols={5} />
        </div>
      </main>
    </div>
  );
}
