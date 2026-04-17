import { SkeletonChart, SkeletonPulse } from "@/components/SkeletonPatterns";

export default function IndicatorsLoading() {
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
      <main className="flex-grow flex flex-col items-center px-2 py-3 sm:px-4 sm:py-4 md:px-6">
        <div className="w-full max-w-6xl space-y-3">
          {/* Toolbar */}
          <div className="flex gap-2 px-1">
            <SkeletonPulse className="h-9 w-28 rounded-lg" />
            <SkeletonPulse className="h-9 w-20 rounded-lg" />
            <SkeletonPulse className="h-9 w-24 rounded-lg" />
            <div className="flex-1" />
            <SkeletonPulse className="h-9 w-32 rounded-lg" />
          </div>
          {/* Chart */}
          <SkeletonChart className="h-[400px] sm:h-[500px] md:h-[600px]" />
        </div>
      </main>
    </div>
  );
}
