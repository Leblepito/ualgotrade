import { Icon } from "@/components/ui/v2/Icon";

export interface Candle {
  o: number;
  h: number;
  l: number;
  c: number;
  v?: number;
}

export interface CandleChartProps {
  candles: Candle[];
  width?: number;
  height?: number;
  showVolume?: boolean;
  showGrid?: boolean;
  pair?: string;
  interval?: string;
}

export function CandleChart({
  candles, width = 640, height = 260,
  showVolume = true, showGrid = true,
  pair = "BTC/USDT", interval = "1H",
}: CandleChartProps) {
  if (!candles.length) return null;
  const priceH = showVolume ? height * 0.72 : height;
  const volH = showVolume ? height - priceH - 4 : 0;
  const min = Math.min(...candles.map((c) => c.l));
  const max = Math.max(...candles.map((c) => c.h));
  const pad = (max - min) * 0.08;
  const y0 = min - pad;
  const y1 = max + pad;
  const bw = (width / candles.length) * 0.6;
  const vMax = Math.max(...candles.map((c) => c.v || 0));
  const last = candles[candles.length - 1];

  return (
    <div style={{
      position: "relative", borderRadius: 12,
      border: "1px solid rgba(255,255,255,0.06)",
      background: "rgba(0,0,0,0.25)", overflow: "hidden",
    }}>
      <div style={{
        display: "flex", justifyContent: "space-between",
        padding: "10px 14px",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
          <Icon name="ChartCandlestick" size={14} style={{ color: "#00f0ff" }} />
          <span style={{
            fontFamily: "var(--u2-font-display)",
            fontWeight: 600, color: "#fff",
          }}>
            {pair}
          </span>
          <span style={{
            padding: "1px 6px", borderRadius: 4,
            background: "rgba(255,255,255,0.06)",
            color: "#64748b",
            fontFamily: "var(--u2-font-mono)", fontSize: 10,
          }}>
            {interval}
          </span>
        </div>
        <div style={{
          display: "flex", gap: 10, fontSize: 11,
          fontFamily: "var(--u2-font-mono)", color: "#64748b",
        }}>
          <span>O <span style={{ color: "#fff" }}>{last.o.toFixed(2)}</span></span>
          <span>H <span style={{ color: "#00ff88" }}>{last.h.toFixed(2)}</span></span>
          <span>L <span style={{ color: "#ff3366" }}>{last.l.toFixed(2)}</span></span>
          <span>C <span style={{ color: "#fff" }}>{last.c.toFixed(2)}</span></span>
        </div>
      </div>
      <svg width={width} height={height} style={{ display: "block" }}>
        {showGrid && [0.2, 0.4, 0.6, 0.8].map((r) => (
          <line
            key={r}
            x1="0" x2={width}
            y1={r * priceH} y2={r * priceH}
            stroke="rgba(255,255,255,0.04)"
            strokeDasharray="2 4"
          />
        ))}
        {candles.map((c, i) => {
          const x = i * (width / candles.length) + (width / candles.length - bw) / 2;
          const yH = priceH - ((c.h - y0) / (y1 - y0)) * priceH;
          const yL = priceH - ((c.l - y0) / (y1 - y0)) * priceH;
          const yO = priceH - ((c.o - y0) / (y1 - y0)) * priceH;
          const yC = priceH - ((c.c - y0) / (y1 - y0)) * priceH;
          const up = c.c >= c.o;
          const col = up ? "#00ff88" : "#ff3366";
          return (
            <g key={i}>
              <line x1={x + bw / 2} x2={x + bw / 2} y1={yH} y2={yL} stroke={col} strokeWidth={1} />
              <rect
                x={x}
                y={Math.min(yO, yC)}
                width={bw}
                height={Math.max(Math.abs(yC - yO), 1)}
                fill={col}
                opacity={up ? 0.95 : 0.9}
              />
              {showVolume && c.v != null && (
                <rect
                  x={x}
                  y={priceH + 4 + (volH - (c.v / vMax) * volH)}
                  width={bw}
                  height={(c.v / vMax) * volH}
                  fill={col}
                  opacity="0.35"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
