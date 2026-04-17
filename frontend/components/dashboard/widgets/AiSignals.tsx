"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";
import { CheckCircle, XCircle, Brain } from "lucide-react";

type SignalStatus = "approved" | "rejected" | "pending";

interface AiSignal {
  id: string;
  symbol: string;
  direction: "LONG" | "SHORT";
  status: SignalStatus;
  confidence: number;
  createdAt: string;
}

function SignalIcon({ status }: { status: SignalStatus }) {
  if (status === "approved")
    return <CheckCircle className="w-3.5 h-3.5 text-[#00ff88] shrink-0" />;
  if (status === "rejected")
    return <XCircle className="w-3.5 h-3.5 text-[#ff3366] shrink-0" />;
  return <Brain className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
}

export default function AiSignals() {
  const { data, isLoading } = useSWR<AiSignal[]>(
    "/api/signals/recent",
    getJson,
    { refreshInterval: 30000 }
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 p-0.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-2 px-2 py-1.5">
            <div className="w-3.5 h-3.5 rounded-full bg-white/[0.04] animate-pulse" />
            <div className="h-3.5 w-16 rounded bg-white/[0.04] animate-pulse" />
            <div className="h-3.5 w-10 rounded bg-white/[0.04] animate-pulse" />
            <div className="h-3.5 w-12 rounded bg-white/[0.04] animate-pulse ml-auto" />
          </div>
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center gap-2 py-6">
        <Brain className="w-5 h-5 text-slate-500" />
        <span className="text-[10px] text-slate-400 font-medium">No recent signals</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 p-0.5" aria-live="polite">
      {data.map((signal) => (
        <div
          key={signal.id}
          className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.03] transition-colors duration-150"
        >
          <SignalIcon status={signal.status} />
          <span className="font-mono-nums text-[11px] font-semibold text-slate-300 w-20 truncate">
            {signal.symbol}
          </span>
          <span
            className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
              signal.direction === "LONG"
                ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20"
                : "bg-[#ff3366]/10 text-[#ff3366] border border-[#ff3366]/20"
            }`}
          >
            {signal.direction}
          </span>
          {/* Confidence bar */}
          <div className="flex-1 flex items-center gap-1.5 ml-1">
            <div className="flex-1 h-1 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#00f0ff] transition-all duration-300"
                style={{ width: `${signal.confidence}%` }}
              />
            </div>
            <span className="font-mono-nums text-[9px] text-slate-500 shrink-0">
              {(signal.confidence ?? 0).toFixed(0)}%
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
