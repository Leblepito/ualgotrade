import { SkeletonPulse } from "@/components/SkeletonPatterns";

export default function StrategiesLoading() {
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
          {/* Header + Create button */}
          <div className="flex items-center justify-between">
            <SkeletonPulse className="h-8 w-48" />
            <SkeletonPulse className="h-10 w-36 rounded-xl" />
          </div>

          {/* Strategy cards grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl p-5 space-y-3 border border-white/[0.06] bg-[#0d1117]"
              >
                <div className="flex items-center justify-between">
                  <SkeletonPulse className="h-5 w-32" />
                  <SkeletonPulse className="h-5 w-16 rounded-full" />
                </div>
                <SkeletonPulse className="h-3 w-full" />
                <SkeletonPulse className="h-3 w-4/5" />
                <div className="flex gap-2 pt-2">
                  <SkeletonPulse className="h-7 w-20 rounded-lg" />
                  <SkeletonPulse className="h-7 w-20 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
