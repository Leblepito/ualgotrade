export interface ConfidenceGaugeProps {
  value?: number;
  size?: number;
}

export function ConfidenceGauge({ value = 0, size = 52 }: ConfidenceGaugeProps) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const color =
    value >= 75 ? "#00ff88"
    : value >= 50 ? "#00f0ff"
    : value >= 25 ? "#ffaa00"
    : "#ff3366";
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="rgba(255,255,255,0.06)"
          strokeWidth="4"
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${(value / 100) * c} ${c}`}
          style={{
            filter: `drop-shadow(0 0 4px ${color})`,
            transition: "stroke-dasharray 600ms cubic-bezier(0.22,1,0.36,1)",
          }}
        />
      </svg>
      <div style={{
        position: "absolute", inset: 0,
        display: "grid", placeItems: "center",
        fontFamily: "var(--u2-font-mono)",
        fontVariantNumeric: "tabular-nums",
        color: "#fff", fontSize: 12, fontWeight: 700,
      }}>
        {value}%
      </div>
    </div>
  );
}
