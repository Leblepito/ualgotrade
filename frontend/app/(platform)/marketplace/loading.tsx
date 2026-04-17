import { SkeletonPulse, SkeletonCard } from "@/components/SkeletonPatterns";

export default function MarketplaceLoading() {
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
          {/* Search bar */}
          <SkeletonPulse className="h-12 w-full max-w-md rounded-xl" />

          {/* 6 cards in responsive grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
