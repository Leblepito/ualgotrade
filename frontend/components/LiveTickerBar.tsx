"use client";

import type { TickerData } from "@/hooks/useBinanceStream";
import type { BinanceWSStatus } from "@/hooks/useBinanceStream";
import { useEffect, useRef, useState } from "react";

function formatPrice(price: number): string {
  if (price >= 1000) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 1) return price.toFixed(4);
  return price.toFixed(6);
}

function formatPct(pct: number): string {
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

interface TickerItemProps {
  ticker: TickerData;
}

function TickerItem({ ticker }: TickerItemProps) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const prevPriceRef = useRef(ticker.price);

  useEffect(() => {
    if (ticker.price > prevPriceRef.current) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFlash("up");
    } else if (ticker.price < prevPriceRef.current) {
       
      setFlash("down");
    }
    prevPriceRef.current = ticker.price;
    const t = setTimeout(() => setFlash(null), 600);
    return () => clearTimeout(t);
  }, [ticker.price]);

  const isPositive = ticker.priceChangePct24h >= 0;
  const label = ticker.symbol.replace("USDT", "");

  return (
    <div
      className={`flex items-center gap-2 px-3 py-1.5 rounded border transition-colors duration-300 shrink-0 ${
        flash === "up"
          ? "border-[#00ff88]/30 bg-[#00ff88]/[0.05]"
          : flash === "down"
            ? "border-[#ff3366]/30 bg-[#ff3366]/[0.05]"
            : "border-white/[0.06] bg-white/[0.02]"
      }`}
    >
      <span className="text-[10px] font-bold text-white font-display">{label}</span>
      <span className="text-[10px] font-mono-nums text-slate-300">${formatPrice(ticker.price)}</span>
      <span
        className={`text-[9px] font-bold font-mono-nums ${
          isPositive ? "text-[#00ff88]" : "text-[#ff3366]"
        }`}
      >
        {formatPct(ticker.priceChangePct24h)}
      </span>
    </div>
  );
}

interface LiveTickerBarProps {
  tickers: Record<string, TickerData>;
  status: BinanceWSStatus;
  symbols: string[];
}

export function LiveTickerBar({ tickers, status, symbols }: LiveTickerBarProps) {
  const hasData = Object.keys(tickers).length > 0;

  return (
    <div className="mb-4 rounded-lg border border-white/[0.06] bg-[#0d1117] p-2" aria-label="Live cryptocurrency prices">
      <div className="flex items-center gap-2 mb-1.5 px-1">
        <div className="flex items-center gap-1.5" role="status" aria-label={`Binance WebSocket: ${status}`}>
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              status === "connected"
                ? "bg-[#00ff88] animate-live-dot"
                : status === "connecting"
                  ? "bg-[#ffaa00] animate-pulse"
                  : "bg-slate-600"
            }`}
          />
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-display">
            Binance Live
          </span>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-white/10" aria-live="polite">
        {hasData
          ? symbols.map((sym) => {
              const ticker = tickers[sym];
              if (!ticker) return null;
              return <TickerItem key={sym} ticker={ticker} />;
            })
          : symbols.slice(0, 20).map((sym) => (
              <div
                key={sym}
                className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/[0.06] bg-white/[0.02] shrink-0"
              >
                <span className="text-[10px] font-bold text-white font-display">{sym.replace("USDT", "")}</span>
                <span className="text-[10px] text-slate-500 animate-pulse font-mono-nums">---</span>
              </div>
            ))}
      </div>
    </div>
  );
}
