import { SkeletonPulse, SkeletonCard } from "@/components/SkeletonPatterns";

export default function SwarmLoading() {
  return (
    <div className="min-h-screen bg-[#0a0a0f] bot-grid-bg text-white">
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

      {/* Content */}
      <div className="max-w-7xl mx-auto px-3 py-4 sm:px-4 sm:py-6 md:px-6 md:py-8">
        <div className="space-y-2 mb-6">
          <SkeletonPulse className="h-8 w-48" />
          <SkeletonPulse className="h-4 w-72" />
        </div>

        {/* Portfolio summary skeleton */}
        <div className="mb-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-white/[0.06] bg-[#0d1117] p-4 space-y-2">
              <SkeletonPulse className="h-3 w-16" />
              <SkeletonPulse className="h-7 w-24" />
            </div>
          ))}
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 lg:gap-6">
          <div className="space-y-3">
            <SkeletonPulse className="h-4 w-20" />
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
          <div className="md:col-span-1 lg:col-span-2 space-y-4">
            <SkeletonPulse className="h-[200px] w-full rounded-lg" />
            <div className="space-y-2">
              <SkeletonPulse className="h-4 w-28" />
              {Array.from({ length: 3 }).map((_, i) => (
                <SkeletonPulse key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
