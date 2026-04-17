import { SkeletonPulse, SkeletonCard } from "@/components/SkeletonPatterns";

export default function BotLoading() {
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
          {/* Header row: title + badge + gauge placeholder */}
          <div className="flex items-center gap-4">
            <SkeletonPulse className="h-8 w-48" />
            <SkeletonPulse className="h-6 w-20 rounded-full" />
            <div className="ml-auto">
              <SkeletonPulse className="h-[60px] w-[60px] sm:h-[80px] sm:w-[80px] rounded-full" />
            </div>
          </div>

          {/* Tab bar skeleton */}
          <div className="flex gap-1 p-1 rounded-xl border border-white/[0.06] bg-[#0d1117] w-fit">
            <SkeletonPulse className="h-9 w-28 rounded-lg" />
            <SkeletonPulse className="h-9 w-28 rounded-lg" />
          </div>

          {/* 2x2 grid of cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
