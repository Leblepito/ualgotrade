"use client";

import type { TradingSignal } from "@/types/swarm";
import type { TickerData } from "@/hooks/useBinanceStream";
import { Radio } from "lucide-react";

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
  const progress = isLong ? currentPrice - signal.stop_loss : signal.stop_loss - currentPrice;
  const pct = Math.max(0, Math.min(100, (progress / totalRange) * 100));
  return { slPct: 100 - pct, tpPct: pct };
}

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  approved: { bg: "bg-[#00ff88]/10", text: "text-[#00ff88]", border: "border-[#00ff88]/20" },
  rejected: { bg: "bg-[#ff3366]/10", text: "text-[#ff3366]", border: "border-[#ff3366]/20" },
  pending: { bg: "bg-[#ffaa00]/10", text: "text-[#ffaa00]", border: "border-[#ffaa00]/20" },
  executed: { bg: "bg-[#00f0ff]/10", text: "text-[#00f0ff]", border: "border-[#00f0ff]/20" },
  expired: { bg: "bg-white/5", text: "text-slate-500", border: "border-white/[0.06]" },
};

interface SignalFeedProps {
  signals: TradingSignal[];
  livePrices?: Record<string, TickerData>;
  onSignalClick?: (signal: TradingSignal) => void;
}

export function SignalFeed({ signals, livePrices, onSignalClick }: SignalFeedProps) {
  if (!signals.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
        <div className="w-12 h-12 rounded-lg bg-[#0d1117] border border-white/[0.06] flex items-center justify-center mb-4">
          <Radio className="w-5 h-5 text-slate-400" />
        </div>
        <h3 className="text-sm font-bold font-display text-slate-400 mb-1">No signals yet</h3>
        <p className="text-[10px] text-slate-400">Run a scan to generate trading signals.</p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5" aria-live="polite" aria-label="Trading signals feed">
      {/* Header row */}
      <div className="hidden sm:grid sm:grid-cols-[60px_1fr_120px_80px_80px_60px] gap-2 px-3 py-2 text-[9px] text-slate-400 uppercase tracking-widest font-display">
        <span>Dir</span>
        <span>Symbol / Levels</span>
        <span className="text-right">Live Price</span>
        <span className="text-right">PnL</span>
        <span className="text-right">Confidence</span>
        <span className="text-right">Status</span>
      </div>

      {signals.map((signal, i) => {
        const ticker = livePrices?.[signal.symbol];
        const currentPrice = ticker?.price;
        const pnlData = currentPrice ? calcPnl(signal, currentPrice) : null;
        const progress = currentPrice ? calcSlTpProgress(signal, currentPrice) : null;
        const statusStyle = STATUS_COLORS[signal.status] || STATUS_COLORS.expired;

        return (
          <div
            key={signal.id}
            className={`bg-[#0d1117] border border-white/[0.06] rounded-lg p-3 hover:border-[#00f0ff]/20 transition-all animate-stagger-in${onSignalClick ? " cursor-pointer" : ""}`}
            style={{ animationDelay: `${Math.min(i * 0.03, 0.5)}s` }}
            onClick={onSignalClick ? () => onSignalClick(signal) : undefined}
          >
            {/* Main row */}
            <div className="flex items-center gap-3 sm:grid sm:grid-cols-[60px_1fr_120px_80px_80px_60px] sm:gap-2">
              {/* Direction badge */}
              <span className={`inline-flex items-center justify-center px-2 py-1 rounded-sm text-[10px] font-bold shrink-0 ${
                signal.direction === "LONG"
                  ? "bg-[#00ff88]/10 text-[#00ff88]"
                  : signal.direction === "SHORT"
                    ? "bg-[#ff3366]/10 text-[#ff3366]"
                    : "bg-white/5 text-slate-500"
              }`}>
                {signal.direction}
              </span>

              {/* Symbol + levels */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-white font-display">{signal.symbol.replace("USDT", "")}</span>
                  <span className="text-[10px] text-slate-400 font-mono-nums">{signal.symbol}</span>
                  <span className="text-[10px] text-slate-500 font-mono-nums">{signal.timeframe}</span>
                  {signal.sentiment_momentum != null && Math.abs(signal.sentiment_momentum) > 0.15 && (
                    <span
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        signal.sentiment_momentum > 0
                          ? "bg-[#00ff88]/10 text-[#00ff88]"
                          : "bg-[#ff3366]/10 text-[#ff3366]"
                      }`}
                      title={`Sentiment momentum: ${(signal.sentiment_momentum ?? 0) > 0 ? "+" : ""}${(signal.sentiment_momentum ?? 0).toFixed(2)}`}
                    >
                      {(signal.sentiment_momentum ?? 0) > 0 ? "▲" : "▼"}
                      {" "}SENT {Math.abs(signal.sentiment_momentum ?? 0).toFixed(2)}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-3 font-mono-nums">
                  {signal.entry_price ? <span>Entry <span className="text-slate-400">${formatPrice(signal.entry_price)}</span></span> : null}
                  {signal.stop_loss ? <span>SL <span className="text-[#ff3366]/70">${formatPrice(signal.stop_loss)}</span></span> : null}
                  {signal.take_profit ? <span>TP <span className="text-[#00ff88]/70">${formatPrice(signal.take_profit)}</span></span> : null}
                  {signal.risk_reward ? <span>R:R <span className="text-slate-400">{signal.risk_reward.toFixed(1)}</span></span> : null}
                </div>
              </div>

              {/* Live price */}
              <div className="hidden sm:block text-right">
                {currentPrice ? (
                  <span className="text-xs font-bold font-mono-nums text-[#00f0ff]">${formatPrice(currentPrice)}</span>
                ) : (
                  <span className="text-[10px] text-slate-500">—</span>
                )}
              </div>

              {/* PnL */}
              <div className="text-right shrink-0 min-w-[60px]">
                {pnlData ? (
                  <>
                    <div className={`text-xs font-bold font-mono-nums ${(pnlData.pnlPct ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {(pnlData.pnlPct ?? 0) >= 0 ? "+" : ""}{(pnlData.pnlPct ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[9px] text-slate-400 font-mono-nums">
                      {pnlData.pnl >= 0 ? "+" : ""}${formatPrice(Math.abs(pnlData.pnl))}
                    </div>
                  </>
                ) : (
                  <span className="text-[10px] text-slate-500">—</span>
                )}
              </div>

              {/* Confidence */}
              <div className="hidden sm:block text-right">
                <span className="text-xs font-bold font-mono-nums text-[#00f0ff]">
                  {((signal.confidence ?? 0) * 100).toFixed(0)}%
                </span>
              </div>

              {/* Status + time */}
              <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                <span className={`inline-flex px-1.5 py-0.5 rounded-sm text-[9px] font-bold uppercase border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}>
                  {signal.status}
                </span>
                <span className="text-[9px] text-slate-500 font-mono-nums">
                  {new Date(signal.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </div>

            {/* SL/TP Progress Bar */}
            {progress && (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[8px] text-[#ff3366]/50 font-bold font-mono-nums shrink-0">SL</span>
                <div className="flex-1 h-1 rounded-full bg-white/[0.04] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      progress.tpPct > 60 ? "bg-[#00ff88]"
                        : progress.tpPct > 30 ? "bg-[#ffaa00]"
                        : "bg-[#ff3366]"
                    }`}
                    style={{ width: `${progress.tpPct}%` }}
                  />
                </div>
                <span className="text-[8px] text-[#00ff88]/50 font-bold font-mono-nums shrink-0">TP</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
