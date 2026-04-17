export default function TradingLoading() {
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {/* Header skeleton */}
        <div className="mb-6">
          <div className="h-8 w-48 bg-white/[0.06] rounded-lg animate-shimmer" />
          <div className="h-4 w-80 bg-white/[0.04] rounded mt-2 animate-shimmer" />
        </div>

        {/* Tab skeleton */}
        <div className="flex gap-2 mb-6 p-1 rounded-xl bg-white/[0.02] border border-white/[0.06]">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 w-28 bg-white/[0.04] rounded-lg animate-shimmer" />
          ))}
        </div>

        {/* KPI skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 h-24 animate-shimmer" />
          ))}
        </div>

        {/* Content skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] h-72 animate-shimmer" />
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] h-72 animate-shimmer" />
        </div>
      </div>
    </div>
  );
}
