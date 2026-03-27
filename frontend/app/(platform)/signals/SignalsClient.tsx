"use client";

import { useState, useMemo, useEffect } from "react";
import { SignalCard } from "@/components/trading/SignalCard";
import { Target, TrendingUp, Award, Zap } from "lucide-react";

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

/* ── (mock data removed — real API signals loaded via useEffect) ── */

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

  const [signals, setSignals] = useState<MockSignal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch real signals from AI engine via proxy
  useEffect(() => {
    let cancelled = false;
    async function fetchSignals() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/swarm?action=signals&limit=50");
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data = await res.json();
        if (cancelled) return;

        // Normalize API response to MockSignal shape
        const rawSignals = data.signals || data.data || data || [];
        const normalized = Array.isArray(rawSignals)
          ? rawSignals.map((s: Record<string, unknown>) => ({
              symbol: (s.symbol as string) || (s.pair as string) || "UNKNOWN",
              direction: (
                ((s.direction as string) || (s.side as string) || "long").toLowerCase()
              ) as "long" | "short",
              confidence: (s.confidence as number) ?? (s.score as number) ?? 50,
              entry: (s.entry_price as number) ?? (s.entry as number) ?? 0,
              stopLoss: (s.stop_loss as number) ?? (s.sl as number) ?? 0,
              takeProfit:
                (s.take_profit_1 as number) ??
                (s.take_profit as number) ??
                (s.tp as number) ??
                0,
              timeframe: (s.timeframe as string) ?? (s.tf as string) ?? "4h",
              timestamp:
                (s.timestamp as string) ??
                (s.created_at as string) ??
                new Date().toISOString(),
              agents: (s.agent_count as number) ?? (s.agents as number) ?? 3,
              totalAgents: (s.total_agents as number) ?? 5,
            }))
          : [];

        setSignals(normalized);
      } catch (e) {
        if (!cancelled) setError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchSignals();
    const iv = setInterval(fetchSignals, 15_000); // Refresh every 15s
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, []);

  const filtered = useMemo(() => {
    return signals.filter((s) => {
      if (direction !== "all" && s.direction !== direction) return false;
      if (timeframe !== "all" && s.timeframe !== timeframe) return false;
      if (confidence === "80" && s.confidence < 80) return false;
      if (confidence === "90" && s.confidence < 90) return false;
      return true;
    });
  }, [signals, direction, timeframe, confidence]);

  // Computed performance stats from real data
  const hitRate =
    signals.length > 0
      ? `${Math.round((signals.filter((s) => s.confidence >= 80).length / signals.length) * 100)}%`
      : "\u2014";
  const avgConfidence =
    signals.length > 0
      ? `${Math.round(signals.reduce((sum, s) => sum + s.confidence, 0) / signals.length)}%`
      : "\u2014";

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
            {/* Error state */}
            {error && (
              <div className="rounded-xl border border-[#ff3366]/20 bg-[#ff3366]/5 p-4 mb-4">
                <p className="text-xs text-[#ff3366]">Failed to load signals: {error}</p>
              </div>
            )}

            {/* Loading state */}
            {loading && signals.length === 0 && (
              <div className="flex items-center justify-center py-20">
                <div className="h-8 w-8 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
              </div>
            )}

            {/* Empty state — no signals from API */}
            {!loading && signals.length === 0 && !error && (
              <div className="text-center py-16">
                <p className="text-slate-500 text-sm">
                  No signals available. The AI swarm is analyzing markets...
                </p>
              </div>
            )}

            {/* Empty state — filters match nothing */}
            {!loading && signals.length > 0 && filtered.length === 0 && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-12 text-center">
                <Target className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400 text-sm">
                  No signals match your current filters.
                </p>
                <p className="text-slate-500 text-xs mt-1">
                  Try adjusting direction, timeframe, or confidence threshold.
                </p>
              </div>
            )}

            {/* Signal grid */}
            {filtered.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filtered.map((signal, idx) => (
                  <SignalCard key={`${signal.symbol}-${signal.direction}-${idx}`} {...signal} />
                ))}
              </div>
            )}

            {/* Signal count */}
            {filtered.length > 0 && (
              <p className="text-center text-xs text-slate-600 mt-4">
                Showing {filtered.length} of {signals.length} signals
              </p>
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
                <StatRow label="High Confidence" value={hitRate} color="text-[#00ff88]" />
                <StatRow label="Avg Confidence" value={avgConfidence} color="text-[#00f0ff]" />
                <StatRow label="Total Signals" value={signals.length > 0 ? String(signals.length) : "\u2014"} />
                <StatRow
                  label="Long / Short"
                  value={
                    signals.length > 0
                      ? `${signals.filter((s) => s.direction === "long").length} / ${signals.filter((s) => s.direction === "short").length}`
                      : "\u2014"
                  }
                />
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
