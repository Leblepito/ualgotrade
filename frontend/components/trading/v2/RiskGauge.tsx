export interface RiskGaugeProps {
  value?: number;
  label?: string;
  size?: number;
}

export function RiskGauge({ value = 50, label = "Risk", size = 120 }: RiskGaugeProps) {
  const pct = Math.max(0, Math.min(100, value));
  const r = size / 2 - 10;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const startA = Math.PI;
  const endA = 2 * Math.PI;
  const valA = startA + (endA - startA) * (pct / 100);

  const arc = (a0: number, a1: number) => {
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
  };

  const color = pct < 33 ? "#00ff88" : pct < 66 ? "#ffaa00" : "#ff3366";

  return (
    <div style={{
      display: "inline-flex", flexDirection: "column",
      alignItems: "center", padding: 12,
    }}>
      <svg width={size} height={size * 0.7}>
        <defs>
          <linearGradient id="rg-grad" x1="0" x2="1">
            <stop offset="0%" stopColor="#00ff88" />
            <stop offset="50%" stopColor="#ffaa00" />
            <stop offset="100%" stopColor="#ff3366" />
          </linearGradient>
        </defs>
        <path d={arc(startA, endA)} fill="none" stroke="url(#rg-grad)" strokeWidth="8" strokeLinecap="round" opacity="0.18" />
        <path
          d={arc(startA, valA)}
          fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div style={{ marginTop: -30, textAlign: "center" }}>
        <div style={{
          fontSize: 28, fontFamily: "var(--u2-font-mono)",
          fontVariantNumeric: "tabular-nums", color: "#fff",
          fontWeight: 600, letterSpacing: "-0.02em",
        }}>
          {pct}
        </div>
        <div style={{
          fontSize: 10, color: "#64748b",
          fontFamily: "var(--u2-font-mono)",
          textTransform: "uppercase", letterSpacing: "0.1em",
        }}>
          {label}
        </div>
      </div>
    </div>
  );
}
