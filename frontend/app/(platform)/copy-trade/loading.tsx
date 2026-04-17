import { SkeletonPulse } from "@/components/SkeletonPatterns";

export default function CopyTradeLoading() {
  return (
    <main className="flex-grow px-4 py-6 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <SkeletonPulse className="h-8 w-48" />
          <SkeletonPulse className="h-10 w-36 rounded-xl" />
        </div>

        <div className="flex gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonPulse key={i} className="h-9 w-32 rounded-lg" />
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-xl p-5 space-y-3 border border-white/[0.06] bg-[#0d1117]">
              <div className="flex items-center gap-3">
                <SkeletonPulse className="h-10 w-10 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <SkeletonPulse className="h-4 w-28" />
                  <SkeletonPulse className="h-3 w-full" />
                </div>
              </div>
              <SkeletonPulse className="h-12 w-full rounded-lg" />
              <div className="flex justify-between">
                <SkeletonPulse className="h-3 w-20" />
                <SkeletonPulse className="h-3 w-16" />
              </div>
              <SkeletonPulse className="h-9 w-full rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
