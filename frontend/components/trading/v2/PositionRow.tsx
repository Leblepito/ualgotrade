"use client";

import { Icon } from "@/components/ui/v2/Icon";
import { PriceCell } from "./PriceCell";

export type PositionSide = "LONG" | "SHORT";

export interface PositionRowProps {
  symbol: string;
  side: PositionSide;
  size: string | number;
  entry: string | number;
  mark: number;
  pnl: number;
  pnlPct: number;
  lev?: number;
  onClose?: () => void;
}

export function PositionRow({
  symbol, side, size, entry, mark, pnl, pnlPct, lev, onClose,
}: PositionRowProps) {
  const positive = pnl >= 0;
  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "minmax(100px,1.2fr) 70px 1fr 1fr 1fr 1fr 80px",
      padding: "12px 14px",
      alignItems: "center", gap: 12,
      borderBottom: "1px solid rgba(255,255,255,0.04)",
    }}>
      <div>
        <div style={{
          display: "flex", alignItems: "center", gap: 6,
          fontWeight: 600, color: "#fff",
          fontFamily: "var(--u2-font-display)",
        }}>
          {symbol}
          {lev != null && (
            <span style={{
              fontSize: 10, padding: "1px 5px",
              background: "rgba(255,170,0,0.12)",
              color: "#ffaa00", borderRadius: 4,
              fontFamily: "var(--u2-font-mono)", fontWeight: 700,
            }}>
              {lev}×
            </span>
          )}
        </div>
      </div>
      <span style={{
        display: "inline-flex", alignItems: "center", gap: 3,
        padding: "3px 8px", borderRadius: 4,
        background: side === "LONG" ? "rgba(0,255,136,0.12)" : "rgba(255,51,102,0.12)",
        color: side === "LONG" ? "#00ff88" : "#ff3366",
        fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
        fontFamily: "var(--u2-font-mono)",
      }}>
        <Icon name={side === "LONG" ? "ArrowUp" : "ArrowDown"} size={10} strokeWidth={3} />
        {side}
      </span>
      <span style={{
        fontFamily: "var(--u2-font-mono)", color: "#fff",
        fontVariantNumeric: "tabular-nums", fontSize: 13,
      }}>
        {size}
      </span>
      <span style={{
        fontFamily: "var(--u2-font-mono)", color: "#94a3b8",
        fontVariantNumeric: "tabular-nums", fontSize: 13,
      }}>
        {entry}
      </span>
      <PriceCell price={mark} decimals={2} />
      <div style={{
        fontFamily: "var(--u2-font-mono)",
        color: positive ? "#00ff88" : "#ff3366",
        fontVariantNumeric: "tabular-nums",
        fontSize: 13, fontWeight: 600,
      }}>
        {positive ? "+" : ""}${Math.abs(pnl).toFixed(2)}
        <div style={{ fontSize: 11, opacity: 0.7 }}>
          {positive ? "+" : ""}{pnlPct.toFixed(2)}%
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        style={{
          padding: "6px 10px", fontSize: 11,
          background: "rgba(255,51,102,0.1)",
          color: "#ff3366",
          border: "1px solid rgba(255,51,102,0.3)",
          borderRadius: 6, fontWeight: 600, cursor: "pointer",
          fontFamily: "var(--u2-font-sans)",
        }}
      >
        Close
      </button>
    </div>
  );
}
