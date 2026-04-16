"use client";

import { useTradingContext } from "@/contexts/TradingContext";

export function TimeframeSyncBanner() {
  const { scanTimeframe, selectedTimeframe, isTimeframeSynced, setSelectedTimeframe } = useTradingContext();

  if (isTimeframeSynced) return null;

  return (
    <div className="flex items-center gap-2 px-4 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded text-xs text-amber-400">
      <span>Scan: {scanTimeframe} | Chart: {selectedTimeframe} — Results may not match chart view</span>
      <button
        onClick={() => setSelectedTimeframe(scanTimeframe)}
        className="ml-2 px-2 py-0.5 bg-amber-500/20 rounded hover:bg-amber-500/30 transition"
      >
        Sync to {scanTimeframe}
      </button>
    </div>
  );
}
