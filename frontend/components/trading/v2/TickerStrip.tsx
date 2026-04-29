"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/v2/Icon";

export interface Ticker {
  symbol: string;
  price: string | number;
  change: number;
}

export interface TickerStripProps {
  tickers?: Ticker[];
}

export function TickerStrip({ tickers = [] }: TickerStripProps) {
  const [paused, setPaused] = useState(false);
  const doubled = [...tickers, ...tickers];
  return (
    <div
      style={{
        position: "relative", overflow: "hidden",
        borderTop: "1px solid rgba(255,255,255,0.06)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        background: "rgba(255,255,255,0.02)",
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div style={{
        position: "absolute", left: 0, top: 0, bottom: 0, width: 64,
        background: "linear-gradient(90deg, #000, transparent)",
        zIndex: 2, pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", right: 0, top: 0, bottom: 0, width: 64,
        background: "linear-gradient(-90deg, #000, transparent)",
        zIndex: 2, pointerEvents: "none",
      }} />
      <div style={{
        display: "flex",
        animation: "hero-ticker-scroll 50s linear infinite",
        animationPlayState: paused ? "paused" : "running",
      }}>
        {doubled.map((tk, i) => (
          <div
            key={i}
            style={{
              display: "inline-flex", alignItems: "center", gap: 10,
              padding: "10px 20px", flexShrink: 0,
            }}
          >
            <span style={{
              fontFamily: "var(--u2-font-display)",
              fontWeight: 700, color: "#fff", fontSize: 13,
            }}>
              {tk.symbol}
            </span>
            <span style={{
              fontFamily: "var(--u2-font-mono)",
              fontVariantNumeric: "tabular-nums",
              color: "#fff", fontSize: 13,
            }}>
              ${tk.price}
            </span>
            <span style={{
              display: "inline-flex", alignItems: "center", gap: 2,
              color: tk.change >= 0 ? "#00ff88" : "#ff3366",
              fontFamily: "var(--u2-font-mono)",
              fontVariantNumeric: "tabular-nums",
              fontSize: 12, fontWeight: 600,
            }}>
              <Icon name={tk.change >= 0 ? "TrendingUp" : "TrendingDown"} size={11} />
              {tk.change >= 0 ? "+" : ""}{tk.change.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
