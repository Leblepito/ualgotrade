import type { CSSProperties, ReactNode } from "react";

export interface OrderBookLevel {
  price: number;
  size: number;
  total: number;
}

export interface OrderBookDepthProps {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  precision?: number;
  spread?: ReactNode;
}

function levelRow(side: "bid" | "ask", maxT: number, precision: number) {
  return (r: OrderBookLevel, i: number) => {
    const w = (r.total / maxT) * 100;
    const color = side === "bid" ? "#00ff88" : "#ff3366";
    const overlayPos: CSSProperties =
      side === "bid"
        ? { right: 0, borderRight: `2px solid ${color}44` }
        : { left: 0, borderLeft: `2px solid ${color}44` };
    return (
      <div
        key={i}
        style={{
          position: "relative",
          display: "grid", gridTemplateColumns: "1fr 1fr 1fr",
          padding: "3px 10px", fontSize: 12,
          fontFamily: "var(--u2-font-mono)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <div style={{
          position: "absolute", top: 0, bottom: 0,
          width: `${w}%`,
          background: `${color}14`,
          ...overlayPos,
        }} />
        <span style={{ color, position: "relative" }}>{r.price.toFixed(precision)}</span>
        <span style={{ color: "#fff", textAlign: "right", position: "relative" }}>
          {r.size.toFixed(4)}
        </span>
        <span style={{ color: "#64748b", textAlign: "right", position: "relative" }}>
          {r.total.toFixed(3)}
        </span>
      </div>
    );
  };
}

export function OrderBookDepth({ bids, asks, precision = 2, spread }: OrderBookDepthProps) {
  const maxBid = Math.max(...bids.map((b) => b.total), 0);
  const maxAsk = Math.max(...asks.map((a) => a.total), 0);
  const maxT = Math.max(maxBid, maxAsk) || 1;
  return (
    <div style={{
      borderRadius: 12,
      border: "1px solid rgba(255,255,255,0.06)",
      background: "rgba(0,0,0,0.25)",
      overflow: "hidden", fontSize: 12,
    }}>
      <div style={{
        display: "grid", gridTemplateColumns: "1fr 1fr 1fr",
        padding: "8px 10px",
        background: "rgba(255,255,255,0.02)",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
        fontSize: 10, color: "#64748b",
        fontFamily: "var(--u2-font-mono)",
        textTransform: "uppercase", letterSpacing: "0.08em",
      }}>
        <span>Price</span>
        <span style={{ textAlign: "right" }}>Size</span>
        <span style={{ textAlign: "right" }}>Total</span>
      </div>
      <div>{asks.slice().reverse().map(levelRow("ask", maxT, precision))}</div>
      <div style={{
        padding: "8px 10px", textAlign: "center",
        background: "rgba(0,240,255,0.04)",
        borderTop: "1px solid rgba(255,255,255,0.04)",
        borderBottom: "1px solid rgba(255,255,255,0.04)",
        color: "#00f0ff",
        fontFamily: "var(--u2-font-mono)",
        fontWeight: 600, fontSize: 13,
        fontVariantNumeric: "tabular-nums",
      }}>
        {spread}
        <span style={{
          color: "#64748b", fontWeight: 400, fontSize: 10, marginLeft: 6,
        }}>
          SPREAD
        </span>
      </div>
      <div>{bids.map(levelRow("bid", maxT, precision))}</div>
    </div>
  );
}
