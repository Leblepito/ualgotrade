"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@/hooks/useUser";
import { apiBaseUrl } from "@/lib/publicEnv";

function formatFundingRate(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(4)}%`;
}

type FundingState = {
  status: "loading" | "success" | "error";
  current: number;
  predicted: number;
  error?: string;
};

export function FundingRateBanner() {
  const { isPro: isPaid } = useUser();
  const [retryKey, setRetryKey] = useState(0);
  const [state, setState] = useState<FundingState>({
    status: "loading",
    current: 0,
    predicted: 0,
  });

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const fetchFunding = async () => {
      try {
        const res = await fetch(`${apiBaseUrl()}/api/FundingRate/btc`, { cache: "no-store", signal: AbortSignal.timeout(12000) });
        if (!res.ok) throw new Error(`${res.status}`);
        const data = await res.json() as { current: number; predicted: number; fetchedAt: number };
        if (!cancelled) {
          setState({ status: "success", current: data.current, predicted: data.predicted });
          attempt = 0;
        }
      } catch {
        if (!cancelled) {
          attempt++;
          if (attempt < 3) {
            // Retry silently after delay
            retryTimer = setTimeout(fetchFunding, 3000 * attempt);
          } else {
            setState({ status: "error", current: 0, predicted: 0, error: "Funding rate unavailable" });
          }
        }
      }
    };
    const timer = setTimeout(fetchFunding, retryKey === 0 ? 1000 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [retryKey]);

  if (state.status === "loading") {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 mb-4 rounded-lg border border-white/[0.06] bg-[#0d1117] px-3 py-2">
        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest font-display">BTC Funding Rate</span>
        <div className="flex items-center gap-2">
          <svg className="animate-spin h-3 w-3 text-slate-600" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-[10px] text-slate-700 font-mono-nums">Loading...</span>
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 mb-4 rounded-lg border border-[var(--u2-border-subtle)] px-3 py-2" style={{ background: "var(--u2-surface-raised)" }}>
        <span className="text-[10px] font-bold uppercase tracking-widest font-display" style={{ color: "var(--u2-text-muted)" }}>BTC Funding Rate</span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono-nums" style={{ color: "var(--u2-text-muted)" }}>Unavailable</span>
          <button
            onClick={() => { setState({ status: "loading", current: 0, predicted: 0 }); setRetryKey(k => k + 1); }}
            className="text-[10px] text-[#00f0ff] hover:underline font-display"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const currentText = formatFundingRate(state.current);
  const predictedText = state.predicted !== 0 ? formatFundingRate(state.predicted) : "n/a";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 mb-4 rounded-lg border border-white/[0.06] bg-[#0d1117] px-3 py-2">
      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest font-display">BTC Funding Rate</span>

      <div className="flex items-center gap-3 sm:gap-4">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-600 font-display">Current:</span>
          <span
            className={`text-xs font-bold font-mono-nums ${state.current >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"} ${isPaid ? "" : "blur-[3px] select-none"}`}
            aria-label={isPaid ? currentText : "Locked"}
          >
            {currentText}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-600 font-display">Predicted:</span>
          <span className={`text-xs font-bold font-mono-nums text-slate-400 ${isPaid ? "" : "blur-[3px] select-none"}`} aria-label={isPaid ? predictedText : "Locked"}>
            {predictedText}
          </span>
        </div>

        {!isPaid && (
          <div className="flex items-center gap-2 pl-1">
            <span className="hidden sm:inline text-[9px] text-slate-700 font-display">Pro/Premium</span>
            <Link
              href="/pricing"
              className="rounded border border-[#00f0ff]/20 bg-[#00f0ff]/10 px-2 py-1 text-[10px] font-bold text-[#00f0ff] hover:bg-[#00f0ff]/15 font-display"
            >
              <span className="sm:hidden">Unlock</span>
              <span className="hidden sm:inline">Unlock Funding Rate</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
