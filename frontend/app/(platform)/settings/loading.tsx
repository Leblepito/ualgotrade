import { SkeletonPulse } from "@/components/SkeletonPatterns";

export default function SettingsLoading() {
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
          {/* Settings nav tabs */}
          <div className="flex gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonPulse key={i} className="h-9 w-28 rounded-lg" />
            ))}
          </div>

          {/* Settings form sections */}
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl p-6 space-y-4 border border-white/[0.06] bg-[#0d1117]"
            >
              <SkeletonPulse className="h-5 w-36" />
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <SkeletonPulse className="h-4 w-24" />
                  <SkeletonPulse className="h-10 w-64 rounded-lg" />
                </div>
                <div className="flex items-center justify-between">
                  <SkeletonPulse className="h-4 w-32" />
                  <SkeletonPulse className="h-10 w-64 rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
