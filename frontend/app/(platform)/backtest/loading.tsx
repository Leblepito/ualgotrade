import { SkeletonPulse, SkeletonTable } from "@/components/SkeletonPatterns";

export default function BacktestLoading() {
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
        <div className="max-w-7xl mx-auto">
          <div className="space-y-2 mb-6">
            <SkeletonPulse className="h-8 w-48" />
            <SkeletonPulse className="h-4 w-80" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Settings panel */}
            <div className="rounded-lg border border-white/[0.06] bg-[#0d1117] p-4 space-y-4">
              <SkeletonPulse className="h-5 w-32" />
              <div className="grid grid-cols-2 gap-3">
                <SkeletonPulse className="h-10 rounded-lg" />
                <SkeletonPulse className="h-10 rounded-lg" />
              </div>
              <SkeletonPulse className="h-10 rounded-lg" />
              <SkeletonPulse className="h-10 rounded-lg" />
              <SkeletonPulse className="h-12 w-full rounded-lg" />
            </div>
            {/* Results area */}
            <div className="lg:col-span-3 space-y-4">
              <SkeletonPulse className="h-[300px] w-full rounded-lg" />
              <SkeletonTable rows={5} cols={6} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
