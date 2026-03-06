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
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors duration-300 shrink-0 ${
        flash === "up"
          ? "border-emerald-500/40 bg-emerald-500/10"
          : flash === "down"
            ? "border-rose-500/40 bg-rose-500/10"
            : "border-white/5 bg-white/[0.02]"
      }`}
    >
      <span className="text-xs font-bold text-white">{label}</span>
      <span className="text-xs font-mono text-slate-200">${formatPrice(ticker.price)}</span>
      <span
        className={`text-[10px] font-semibold ${
          isPositive ? "text-emerald-400" : "text-rose-400"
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
    <div className="mb-4 rounded-xl border border-white/5 bg-white/[0.02] p-2">
      <div className="flex items-center gap-2 mb-1.5 px-1">
        <div className="flex items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              status === "connected"
                ? "bg-emerald-400 animate-pulse"
                : status === "connecting"
                  ? "bg-amber-400 animate-pulse"
                  : "bg-slate-500"
            }`}
          />
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">
            Binance Live
          </span>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-white/10">
        {hasData
          ? symbols.map((sym) => {
              const ticker = tickers[sym];
              if (!ticker) return null;
              return <TickerItem key={sym} ticker={ticker} />;
            })
          : symbols.map((sym) => (
              <div
                key={sym}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/5 bg-white/[0.02] shrink-0"
              >
                <span className="text-xs font-bold text-white">{sym.replace("USDT", "")}</span>
                <span className="text-xs text-slate-500 animate-pulse">Loading...</span>
              </div>
            ))}
      </div>
    </div>
  );
}
