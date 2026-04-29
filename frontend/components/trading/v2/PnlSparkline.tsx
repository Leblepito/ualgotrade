import { useId } from "react";

export interface PnlSparklineProps {
  data?: number[];
  width?: number;
  height?: number;
}

export function PnlSparkline({ data = [], width = 100, height = 28 }: PnlSparklineProps) {
  const id = useId();
  if (!data.length) return null;
  const positive = data[data.length - 1] >= data[0];
  const color = positive ? "#00ff88" : "#ff3366";
  const min = Math.min(...data);
  const max = Math.max(...data);
  const r = max - min || 1;
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * width,
    height - ((v - min) / r) * height,
  ]);
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const fillD = `${d} L${width},${height} L0,${height} Z`;
  const last = pts[pts.length - 1];
  const gradId = `pnl-${id.replace(/:/g, "")}`;
  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={fillD} fill={`url(#${gradId})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <circle
        cx={last[0]}
        cy={last[1]}
        r="2"
        fill={color}
        style={{ filter: `drop-shadow(0 0 3px ${color})` }}
      />
    </svg>
  );
}
