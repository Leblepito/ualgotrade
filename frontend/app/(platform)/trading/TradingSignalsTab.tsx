"use client";

import { useState, useMemo } from "react";
import { useTradingHub } from "@/contexts/TradingHubContext";
import { SignalCard } from "@/components/trading/SignalCard";
import { useI18n } from "@/lib/i18n/useI18n";

type Direction = "all" | "LONG" | "SHORT";
type ConfidenceMin = number;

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

/* ── Signals Tab ── */
export default function TradingSignalsTab() {
  const { signals, wsStatus, isRealtime, delayMs } = useTradingHub();
  const { t } = useI18n();
  const [direction, setDirection] = useState<Direction>("all");
  const [confidenceMin, setConfidenceMin] = useState<ConfidenceMin>(80);

  const filtered = useMemo(() => {
    return signals.filter((s) => {
      // Exclude NEUTRAL signals — only LONG/SHORT are actionable
      if (s.direction !== "LONG" && s.direction !== "SHORT") return false;
      if (direction !== "all" && s.direction !== direction) return false;
      if (s.confidence < confidenceMin) return false;
      return true;
    });
  }, [signals, direction, confidenceMin]);

  return (
    <div className="space-y-4">
      {/* ── Filter Row ── */}
      <div className="flex flex-wrap items-center gap-6 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
        {/* Direction */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
            {t("trading.signals.direction")}
          </span>
          <div className="flex gap-1.5">
            <FilterBtn label={t("trading.signals.all")} active={direction === "all"} onClick={() => setDirection("all")} />
            <FilterBtn label={t("trading.signals.long")} active={direction === "LONG"} onClick={() => setDirection("LONG")} />
            <FilterBtn label={t("trading.signals.short")} active={direction === "SHORT"} onClick={() => setDirection("SHORT")} />
          </div>
        </div>

        {/* Confidence Slider */}
        <div className="flex flex-col gap-1.5 min-w-[140px]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
              {t("trading.signals.minConfidence")}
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

        {/* WS Status */}
        <div className="ml-auto flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              wsStatus === "connected" ? "bg-[#00ff88]" : "bg-slate-500"
            }`}
          />
          <span className="text-[10px] text-slate-500">
            {isRealtime ? t("trading.signals.realtime") : t("trading.signals.delay", { min: Math.round(delayMs / 60000) })}
          </span>
        </div>
      </div>

      {/* ── Empty state ── */}
      {filtered.length === 0 && (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-12 text-center">
          <p className="text-slate-400 text-sm">
            {signals.length === 0
              ? t("trading.signals.noSignals")
              : t("trading.signals.noMatch")}
          </p>
          {signals.length > 0 && (
            <p className="text-slate-500 text-xs mt-1">
              {t("trading.signals.adjustFilters")}
            </p>
          )}
        </div>
      )}

      {/* ── Signal Grid ── */}
      {filtered.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((signal, idx) => (
              <div
                key={`${signal.symbol}-${signal.direction}-${signal.id}`}
                className="animate-fade-in"
                style={{
                  animationDelay: `${Math.min(idx * 50, 400)}ms`,
                  animationFillMode: "backwards",
                }}
              >
                <SignalCard
                  symbol={signal.symbol}
                  direction={signal.direction.toLowerCase() as "long" | "short"}
                  confidence={signal.confidence}
                  entry={signal.entry_price ?? 0}
                  stopLoss={signal.stop_loss ?? 0}
                  takeProfit={signal.take_profit ?? 0}
                  timeframe={signal.timeframe}
                  timestamp={signal.created_at}
                  agents={1}
                  totalAgents={5}
                />
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-slate-400">
            {t("trading.signals.showing", { filtered: filtered.length, total: signals.length })}
          </p>
        </>
      )}
    </div>
  );
}
