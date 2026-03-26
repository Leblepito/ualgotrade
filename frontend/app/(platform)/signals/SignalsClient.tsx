"use client";

import { useState, useMemo } from "react";
import { SignalCard } from "@/components/trading/SignalCard";
import { Target, TrendingUp, Award, Zap, ChevronDown } from "lucide-react";

/* ── Types ── */
type Direction = "all" | "long" | "short";
type Timeframe = "all" | "1h" | "4h" | "1d";
type Confidence = "all" | "80" | "90";

interface MockSignal {
  symbol: string;
  direction: "long" | "short";
  confidence: number;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  timeframe: string;
  timestamp: string;
  agents: number;
  totalAgents: number;
}

/* ── Mock Data ── */
const MOCK_SIGNALS: MockSignal[] = [
  { symbol: "BTCUSDT", direction: "long", confidence: 92, entry: 67420, stopLoss: 65800, takeProfit: 71200, timeframe: "4h", timestamp: new Date(Date.now() - 120_000).toISOString(), agents: 5, totalAgents: 5 },
  { symbol: "ETHUSDT", direction: "short", confidence: 85, entry: 3520, stopLoss: 3680, takeProfit: 3280, timeframe: "1h", timestamp: new Date(Date.now() - 600_000).toISOString(), agents: 4, totalAgents: 5 },
  { symbol: "SOLUSDT", direction: "long", confidence: 78, entry: 142.5, stopLoss: 136.0, takeProfit: 155.0, timeframe: "4h", timestamp: new Date(Date.now() - 1_200_000).toISOString(), agents: 4, totalAgents: 5 },
  { symbol: "BNBUSDT", direction: "long", confidence: 91, entry: 605, stopLoss: 585, takeProfit: 650, timeframe: "1d", timestamp: new Date(Date.now() - 1_800_000).toISOString(), agents: 5, totalAgents: 5 },
  { symbol: "BTCUSDT", direction: "short", confidence: 73, entry: 68100, stopLoss: 69500, takeProfit: 65200, timeframe: "1h", timestamp: new Date(Date.now() - 2_400_000).toISOString(), agents: 3, totalAgents: 5 },
  { symbol: "ETHUSDT", direction: "long", confidence: 88, entry: 3480, stopLoss: 3380, takeProfit: 3700, timeframe: "4h", timestamp: new Date(Date.now() - 3_600_000).toISOString(), agents: 4, totalAgents: 5 },
  { symbol: "SOLUSDT", direction: "short", confidence: 65, entry: 148.2, stopLoss: 155.0, takeProfit: 135.0, timeframe: "1h", timestamp: new Date(Date.now() - 5_400_000).toISOString(), agents: 3, totalAgents: 5 },
  { symbol: "BNBUSDT", direction: "short", confidence: 82, entry: 612, stopLoss: 635, takeProfit: 575, timeframe: "1d", timestamp: new Date(Date.now() - 7_200_000).toISOString(), agents: 4, totalAgents: 5 },
  { symbol: "BTCUSDT", direction: "long", confidence: 95, entry: 66800, stopLoss: 64900, takeProfit: 72000, timeframe: "1d", timestamp: new Date(Date.now() - 10_800_000).toISOString(), agents: 5, totalAgents: 5 },
  { symbol: "ETHUSDT", direction: "short", confidence: 70, entry: 3550, stopLoss: 3650, takeProfit: 3380, timeframe: "1h", timestamp: new Date(Date.now() - 14_400_000).toISOString(), agents: 3, totalAgents: 5 },
  { symbol: "SOLUSDT", direction: "long", confidence: 87, entry: 139.0, stopLoss: 132.0, takeProfit: 152.0, timeframe: "4h", timestamp: new Date(Date.now() - 18_000_000).toISOString(), agents: 4, totalAgents: 5 },
  { symbol: "BNBUSDT", direction: "long", confidence: 76, entry: 598, stopLoss: 580, takeProfit: 630, timeframe: "1h", timestamp: new Date(Date.now() - 21_600_000).toISOString(), agents: 3, totalAgents: 5 },
];

/* ── Filter Button ── */
function FilterBtn({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
        active
          ? "bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30"
          : "bg-white/[0.03] text-slate-400 border border-white/[0.06] hover:bg-white/[0.06] hover:text-slate-300"
      }`}
    >
      {label}
    </button>
  );
}

/* ── Performance Stat Row ── */
function StatRow({
  label,
  value,
  color = "text-white",
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
      <span className="text-xs text-slate-400">{label}</span>
      <span className={`text-sm font-bold ${color}`}>{value}</span>
    </div>
  );
}

/* ── Main Component ── */
export default function SignalsClient() {
  const [direction, setDirection] = useState<Direction>("all");
  const [timeframe, setTimeframe] = useState<Timeframe>("all");
  const [confidence, setConfidence] = useState<Confidence>("all");

  const filtered = useMemo(() => {
    return MOCK_SIGNALS.filter((s) => {
      if (direction !== "all" && s.direction !== direction) return false;
      if (timeframe !== "all" && s.timeframe !== timeframe) return false;
      if (confidence === "80" && s.confidence < 80) return false;
      if (confidence === "90" && s.confidence < 90) return false;
      return true;
    });
  }, [direction, timeframe, confidence]);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* ── Header ── */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/20 flex items-center justify-center">
              <Zap className="w-5 h-5 text-[#00f0ff]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">AI Signals</h1>
              <p className="text-sm text-slate-400">
                Real-time trading signals powered by multi-agent AI consensus
              </p>
            </div>
          </div>
        </div>

        {/* ── Filter Row ── */}
        <div className="flex flex-wrap items-center gap-6 mb-6 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
          {/* Direction */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
              Direction
            </span>
            <div className="flex gap-1.5">
              <FilterBtn label="All" active={direction === "all"} onClick={() => setDirection("all")} />
              <FilterBtn label="Long" active={direction === "long"} onClick={() => setDirection("long")} />
              <FilterBtn label="Short" active={direction === "short"} onClick={() => setDirection("short")} />
            </div>
          </div>

          {/* Timeframe */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
              Timeframe
            </span>
            <div className="flex gap-1.5">
              <FilterBtn label="All" active={timeframe === "all"} onClick={() => setTimeframe("all")} />
              <FilterBtn label="1H" active={timeframe === "1h"} onClick={() => setTimeframe("1h")} />
              <FilterBtn label="4H" active={timeframe === "4h"} onClick={() => setTimeframe("4h")} />
              <FilterBtn label="1D" active={timeframe === "1d"} onClick={() => setTimeframe("1d")} />
            </div>
          </div>

          {/* Confidence */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
              Confidence
            </span>
            <div className="flex gap-1.5">
              <FilterBtn label="All" active={confidence === "all"} onClick={() => setConfidence("all")} />
              <FilterBtn label=">80%" active={confidence === "80"} onClick={() => setConfidence("80")} />
              <FilterBtn label=">90%" active={confidence === "90"} onClick={() => setConfidence("90")} />
            </div>
          </div>
        </div>

        {/* ── Main Layout: Feed + Sidebar ── */}
        <div className="flex gap-6">
          {/* Signal Feed */}
          <div className="flex-1 min-w-0">
            {filtered.length === 0 ? (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-12 text-center">
                <Target className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400 text-sm">
                  No signals match your current filters.
                </p>
                <p className="text-slate-500 text-xs mt-1">
                  Try adjusting direction, timeframe, or confidence threshold.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filtered.map((signal, idx) => (
                  <SignalCard key={`${signal.symbol}-${signal.direction}-${idx}`} {...signal} />
                ))}
              </div>
            )}

            {/* Load More */}
            {filtered.length > 0 && (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => console.log("Load more signals")}
                  className="flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-slate-400 border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:text-white rounded-xl transition-all"
                >
                  <ChevronDown className="w-4 h-4" />
                  Load More
                </button>
              </div>
            )}
          </div>

          {/* Right Sidebar — Desktop only */}
          <div className="hidden lg:block w-72 shrink-0">
            <div className="sticky top-24 rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
              {/* Sidebar Header */}
              <div className="px-4 py-3 border-b border-white/[0.06] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#00f0ff]" />
                <span className="text-sm font-semibold text-white">
                  Today&apos;s Performance
                </span>
              </div>

              {/* Stats */}
              <div className="px-4 py-3">
                <StatRow label="Hit Rate" value="78% (8/12)" color="text-[#00ff88]" />
                <StatRow label="Avg R:R" value="1:2.8" color="text-[#00f0ff]" />
                <StatRow label="Total Signals" value="12" />
                <StatRow label="Best Signal" value="BTC +$1,234" color="text-[#00ff88]" />
              </div>

              {/* Mini chart placeholder */}
              <div className="px-4 pb-4">
                <div className="h-16 rounded-lg bg-white/[0.02] border border-white/[0.04] flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-[#00ff88]/40" />
                </div>
                <p className="text-[10px] text-slate-500 text-center mt-1.5">
                  Cumulative P&L curve
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
