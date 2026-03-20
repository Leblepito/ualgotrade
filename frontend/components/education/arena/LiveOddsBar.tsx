"use client";

interface LiveOddsBarProps {
  yesPool: number;
  noPool: number;
}

export default function LiveOddsBar({ yesPool, noPool }: LiveOddsBarProps) {
  const total = yesPool + noPool || 1;
  const yesPct = (yesPool / total) * 100;
  const noPct = (noPool / total) * 100;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#00ff88] font-bold">YES {yesPct.toFixed(1)}%</span>
        <span className="text-[#ff3366] font-bold">NO {noPct.toFixed(1)}%</span>
      </div>
      <div className="h-3 rounded-full bg-white/[0.06] overflow-hidden flex">
        <div
          className="h-full bg-[#00ff88]/60 transition-all duration-500 rounded-l-full"
          style={{ width: `${yesPct}%` }}
        />
        <div
          className="h-full bg-[#ff3366]/60 transition-all duration-500 rounded-r-full"
          style={{ width: `${noPct}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-[10px] text-slate-500">
        <span>{yesPool.toLocaleString()} u2coin</span>
        <span>{noPool.toLocaleString()} u2coin</span>
      </div>
    </div>
  );
}
