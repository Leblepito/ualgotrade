"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { SignalCard } from "@/components/trading/SignalCard";
import { Target, TrendingUp, Award, Zap } from "lucide-react";

/* ── Types ── */
type Direction = "all" | "long" | "short";
type Timeframe = "all" | "1h" | "4h" | "1d";
type ConfidenceMin = number; // 0-100 slider value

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

/* ── Normalize API response to MockSignal shape ── */
function normalizeSignals(data: Record<string, unknown>): MockSignal[] {
  const rawSignals = (data.signals || data.data || data || []) as Record<string, unknown>[];
  if (!Array.isArray(rawSignals)) return [];
  return rawSignals.map((s) => ({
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
  }));
}

/* ── Main Component ── */
export default function SignalsClient() {
  const [direction, setDirection] = useState<Direction>("all");
  const [timeframe, setTimeframe] = useState<Timeframe>("all");
  const [confidenceMin, setConfidenceMin] = useState<ConfidenceMin>(80);

  const [signals, setSignals] = useState<MockSignal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  // Fetch real signals from AI engine via proxy — with exponential backoff on 429
  useEffect(() => {
    let cancelled = false;
    let backoffMs = 30_000; // base interval
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    async function fetchSignals() {
      if (cancelled) return;
      try {
        const res = await fetch("/api/swarm?action=signals&limit=50");
        if (res.status === 429) {
          // Rate limited — exponential backoff, keep showing cached data
          backoffMs = Math.min(backoffMs * 2, 120_000);
          setError(`Rate limited — retrying in ${Math.round(backoffMs / 1000)}s`);
          timeoutId = setTimeout(fetchSignals, backoffMs);
          return;
        }
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data = await res.json();
        if (cancelled) return;

        const normalized = normalizeSignals(data);
        setSignals(normalized);
        setError(null);
        backoffMs = 30_000; // reset on success
      } catch (e) {
        if (!cancelled) {
          // Keep existing signals visible, only show error
          setError(String(e));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          timeoutId = setTimeout(fetchSignals, backoffMs);
        }
      }
    }

    fetchSignals();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [retryKey]);

  const handleRetry = useCallback(() => {
    setError(null);
    setRetryKey((k) => k + 1); // restart the polling loop with fresh backoff
  }, []);

  const filtered = useMemo(() => {
    return signals.filter((s) => {
      if (direction !== "all" && s.direction !== direction) return false;
      if (timeframe !== "all" && s.timeframe !== timeframe) return false;
      if (s.confidence < confidenceMin) return false;
      return true;
    });
  }, [signals, direction, timeframe, confidenceMin]);

  // Computed performance stats from real data — memoized
  const { hitRate, avgConfidence, longCount, shortCount } = useMemo(() => {
    if (signals.length === 0) return { hitRate: "\u2014", avgConfidence: "\u2014", longCount: 0, shortCount: 0 };
    const highConf = signals.filter((s) => s.confidence >= 80).length;
    const avgConf = signals.reduce((sum, s) => sum + s.confidence, 0) / signals.length;
    return {
      hitRate: `${Math.round((highConf / signals.length) * 100)}%`,
      avgConfidence: `${Math.round(avgConf)}%`,
      longCount: signals.filter((s) => s.direction === "long").length,
      shortCount: signals.filter((s) => s.direction === "short").length,
    };
  }, [signals]);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* ── Migration Banner ── */}
        <Link
          href="/trading?tab=signals"
          className="flex items-center gap-2 mb-4 px-4 py-2.5 rounded-xl border border-[#00f0ff]/20 bg-[#00f0ff]/5 hover:bg-[#00f0ff]/10 transition-colors group"
        >
          <span className="text-sm text-slate-300">
            This page has moved under <span className="text-[#00f0ff] font-medium">/trading</span>. Try the new Trading Hub →
          </span>
          <span className="text-[#00f0ff] group-hover:translate-x-0.5 transition-transform">→</span>
        </Link>
        {/* ── Header ── */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/20 flex items-center justify-center">
              <Zap className="w-5 h-5 text-[#00f0ff]" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-white font-display">AI Signals</h1>
                {signals.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[10px] font-bold text-[#00f0ff] tabular-nums">
                    {signals.length} active
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-400">
                Real-time trading signals powered by multi-agent AI consensus
              </p>
            </div>
          </div>
        </div>

        {/* ── Filter Row ── */}
        <div className="flex flex-wrap items-center gap-6 mb-6 p-4 rounded-xl bg-white/[0.02] backdrop-blur-sm border border-white/[0.06]">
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

          {/* Confidence Slider */}
          <div className="flex flex-col gap-1.5 min-w-[140px]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
                Min Confidence
              </span>
              <span className="text-xs font-bold text-[#00f0ff] tabular-nums">
                {confidenceMin > 0 ? `>${confidenceMin}%` : "All"}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={confidenceMin}
              onChange={(e) => setConfidenceMin(Number(e.target.value))}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/[0.06] accent-[#00f0ff]"
              style={{
                background: `linear-gradient(to right, #00f0ff ${confidenceMin}%, rgba(255,255,255,0.06) ${confidenceMin}%)`,
              }}
            />
          </div>
        </div>

        {/* ── Main Layout: Feed + Sidebar ── */}
        <div className="flex gap-6">
          {/* Signal Feed */}
          <div className="flex-1 min-w-0">
            {/* Error state */}
            {error && (
              <div className="rounded-xl border border-[#ff3366]/20 bg-[#ff3366]/5 p-4 mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#ff3366] font-medium">
                    {error.includes("429") ? "Rate limited by API" : "Failed to load signals"}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {error.includes("429") ? "Showing cached data. Auto-retry with backoff." : error}
                  </p>
                </div>
                <button
                  onClick={handleRetry}
                  disabled={loading}
                  className="shrink-0 px-3 py-1.5 text-[10px] font-bold rounded border border-[#ff3366]/30 text-[#ff3366] hover:bg-[#ff3366]/10 transition-colors disabled:opacity-50"
                >
                  {loading ? "Retrying..." : "Retry Now"}
                </button>
              </div>
            )}

            {/* Loading state — skeleton pulse */}
            {loading && signals.length === 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-3 animate-pulse">
                    <div className="flex items-center justify-between">
                      <div className="h-4 w-24 bg-white/[0.06] rounded" />
                      <div className="h-4 w-16 bg-white/[0.06] rounded" />
                    </div>
                    <div className="h-3 w-32 bg-white/[0.04] rounded" />
                    <div className="flex gap-3">
                      <div className="h-3 w-20 bg-white/[0.04] rounded" />
                      <div className="h-3 w-20 bg-white/[0.04] rounded" />
                    </div>
                  </div>
                ))}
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
                <Target className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <p className="text-slate-400 text-sm">
                  No signals match your current filters.
                </p>
                <p className="text-slate-500 text-xs mt-1">
                  Try adjusting direction, timeframe, or confidence threshold.
                </p>
              </div>
            )}

            {/* Signal grid — staggered fade-in */}
            {filtered.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filtered.map((signal, idx) => (
                  <div
                    key={`${signal.symbol}-${signal.direction}-${idx}`}
                    className="animate-fade-in"
                    style={{ animationDelay: `${Math.min(idx * 50, 400)}ms`, animationFillMode: "backwards" }}
                  >
                    <SignalCard {...signal} />
                  </div>
                ))}
              </div>
            )}

            {/* Signal count */}
            {filtered.length > 0 && (
              <p className="text-center text-xs text-slate-400 mt-4">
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
                      ? `${longCount} / ${shortCount}`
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
