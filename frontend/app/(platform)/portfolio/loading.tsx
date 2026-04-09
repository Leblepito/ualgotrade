import { SkeletonPulse, SkeletonChart, SkeletonTable } from "@/components/SkeletonPatterns";

export default function PortfolioLoading() {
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
          {/* Portfolio balance card */}
          <div className="rounded-xl p-6 space-y-3 border border-white/[0.06] bg-[#0d1117]">
            <SkeletonPulse className="h-3 w-24" />
            <SkeletonPulse className="h-9 w-40" />
            <SkeletonPulse className="h-4 w-28" />
          </div>

          {/* Chart */}
          <SkeletonChart />

          {/* Holdings table */}
          <SkeletonTable rows={6} cols={5} />
        </div>
      </main>
    </div>
  );
}
