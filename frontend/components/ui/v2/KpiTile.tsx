import { Icon } from "./Icon";
import { Sparkline } from "./Sparkline";

export interface KpiTileProps {
  label?: string;
  value: string | number;
  delta?: number;
  spark?: number[];
  sparkColor?: string;
  prefix?: string;
  suffix?: string;
}

export function KpiTile({
  label, value, delta, spark, sparkColor = "#00f0ff", prefix, suffix,
}: KpiTileProps) {
  const positive = delta != null && delta >= 0;
  return (
    <div style={{
      position: "relative", padding: 24, borderRadius: 16,
      background: "var(--u2-card-bg)",
      border: "1px solid var(--u2-card-border)",
      overflow: "hidden",
    }}>
      {spark && (
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.35 }}>
          <Sparkline data={spark} color={sparkColor} width={400} height={140} />
        </svg>
      )}
      <div style={{ position: "relative" }}>
        <div style={{
          color: "#64748b", fontSize: 12,
          fontFamily: "var(--u2-font-mono)",
          textTransform: "uppercase", letterSpacing: "0.1em",
        }}>
          {label}
        </div>
        <div style={{
          marginTop: 8, fontSize: 40,
          fontFamily: "var(--u2-font-mono)",
          fontVariantNumeric: "tabular-nums",
          color: "#fff", fontWeight: 500,
          letterSpacing: "-0.03em", lineHeight: 1,
        }}>
          {prefix}{value}{suffix}
        </div>
        {delta != null && (
          <div style={{
            marginTop: 6, display: "inline-flex", alignItems: "center", gap: 4,
            color: positive ? "#00ff88" : "#ff3366",
            fontSize: 12, fontFamily: "var(--u2-font-mono)", fontWeight: 600,
          }}>
            <Icon name={positive ? "ArrowUpRight" : "ArrowDownRight"} size={12} />
            {positive ? "+" : ""}{delta}% vs 7d
          </div>
        )}
      </div>
    </div>
  );
}
