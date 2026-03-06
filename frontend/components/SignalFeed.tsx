"use client";

import type { TradingSignal } from "@/types/swarm";
import type { TickerData } from "@/hooks/useBinanceStream";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Radio } from "lucide-react";

const directionBadge: Record<string, BadgeVariant> = {
  LONG: "success",
  SHORT: "danger",
  NEUTRAL: "neutral",
};

const statusBadge: Record<string, BadgeVariant> = {
  approved: "success",
  rejected: "danger",
  pending: "warning",
  executed: "info",
  expired: "neutral",
};

function formatPrice(price: number): string {
  if (price >= 1000) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 1) return price.toFixed(4);
  return price.toFixed(6);
}

function calcPnl(signal: TradingSignal, currentPrice: number): { pnl: number; pnlPct: number } | null {
  if (!signal.entry_price) return null;
  const diff = signal.direction === "SHORT"
    ? signal.entry_price - currentPrice
    : currentPrice - signal.entry_price;
  const pnlPct = (diff / signal.entry_price) * 100;
  return { pnl: diff, pnlPct };
}

function calcSlTpProgress(signal: TradingSignal, currentPrice: number): { slPct: number; tpPct: number } | null {
  if (!signal.entry_price || !signal.stop_loss || !signal.take_profit) return null;

  const totalRange = Math.abs(signal.take_profit - signal.stop_loss);
  if (totalRange === 0) return null;

  const isLong = signal.direction !== "SHORT";
  const progress = isLong
    ? currentPrice - signal.stop_loss
    : signal.stop_loss - currentPrice;

  const pct = Math.max(0, Math.min(100, (progress / totalRange) * 100));
  return { slPct: 100 - pct, tpPct: pct };
}

interface SignalFeedProps {
  signals: TradingSignal[];
  livePrices?: Record<string, TickerData>;
}

export function SignalFeed({ signals, livePrices }: SignalFeedProps) {
  if (!signals.length) {
    return (
      <EmptyState
        icon={<Radio className="w-6 h-6 text-[var(--u2-text-muted)]" />}
        title="No signals yet"
        description="Run a scan to generate signals."
      />
    );
  }

  return (
    <div className="space-y-2" aria-live="polite" aria-label="Trading signals feed">
      {signals.map((signal) => {
        const ticker = livePrices?.[signal.symbol];
        const currentPrice = ticker?.price;
        const pnlData = currentPrice ? calcPnl(signal, currentPrice) : null;
        const progress = currentPrice ? calcSlTpProgress(signal, currentPrice) : null;

        return (
          <div
            key={signal.id}
            className="bg-slate-800/50 border border-white/5 rounded-lg p-3 hover:border-white/10 transition-colors"
          >
            <div className="flex items-center gap-4">
              <Badge variant={directionBadge[signal.direction] || "neutral"} size="sm">
                {signal.direction}
              </Badge>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{signal.symbol}</span>
                  <span className="text-xs text-slate-500">{signal.timeframe}</span>
                  {currentPrice && (
                    <span className="text-xs font-mono text-cyan-400">
                      ${formatPrice(currentPrice)}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                  {signal.entry_price ? <span>Entry: ${formatPrice(signal.entry_price)}</span> : null}
                  {signal.stop_loss ? <span className="text-rose-400/70">SL: ${formatPrice(signal.stop_loss)}</span> : null}
                  {signal.take_profit ? <span className="text-emerald-400/70">TP: ${formatPrice(signal.take_profit)}</span> : null}
                  {signal.risk_reward ? <span className="text-slate-500">R:R {signal.risk_reward.toFixed(1)}</span> : null}
                </div>
              </div>

              {/* P&L Display */}
              {pnlData && (
                <div className="text-right shrink-0 min-w-[60px]">
                  <div
                    className={`text-sm font-bold ${
                      pnlData.pnlPct >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {pnlData.pnlPct >= 0 ? "+" : ""}{pnlData.pnlPct.toFixed(2)}%
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {pnlData.pnl >= 0 ? "+" : ""}${formatPrice(Math.abs(pnlData.pnl))}
                  </div>
                </div>
              )}

              <div className="text-right shrink-0">
                <div className="text-xs font-medium text-slate-300">
                  {(signal.confidence * 100).toFixed(0)}%
                </div>
                <Badge variant={statusBadge[signal.status] || "neutral"} size="sm">
                  {signal.status}
                </Badge>
              </div>
              <div className="text-xs text-slate-600 shrink-0">
                {new Date(signal.created_at).toLocaleTimeString()}
              </div>
            </div>

            {/* SL/TP Progress Bar */}
            {progress && (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[9px] text-rose-400/60 font-medium shrink-0">SL</span>
                <div className="flex-1 h-1 rounded-full bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      progress.tpPct > 60
                        ? "bg-emerald-500"
                        : progress.tpPct > 30
                          ? "bg-amber-500"
                          : "bg-rose-500"
                    }`}
                    style={{ width: `${progress.tpPct}%` }}
                  />
                </div>
                <span className="text-[9px] text-emerald-400/60 font-medium shrink-0">TP</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
