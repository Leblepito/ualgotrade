import { SkeletonPulse } from "@/components/SkeletonPatterns";

export default function SignalsLoading() {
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
          {/* Filter bar: 3 inline filter skeletons */}
          <div className="flex gap-3">
            <SkeletonPulse className="h-10 w-32 rounded-lg" />
            <SkeletonPulse className="h-10 w-28 rounded-lg" />
            <SkeletonPulse className="h-10 w-36 rounded-lg" />
          </div>

          {/* 6 signal card skeletons */}
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonPulse key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
