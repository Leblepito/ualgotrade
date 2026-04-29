import { Icon, type IconName } from "./Icon";
import { Sparkline } from "./Sparkline";

export interface StatCardProps {
  label?: string;
  value: string | number;
  /** Numeric percentage delta. Positive renders green, negative red. */
  delta?: number;
  icon?: IconName;
  spark?: number[];
  sparkColor?: string;
  prefix?: string;
  suffix?: string;
  compact?: boolean;
}

export function StatCard({
  label, value, delta, icon, spark, sparkColor, prefix, suffix, compact = false,
}: StatCardProps) {
  const positive = delta != null && delta >= 0;
  const deltaColor = positive ? "#00ff88" : "#ff3366";
  return (
    <div style={{
      padding: compact ? 14 : 18, borderRadius: 14,
      background: "var(--u2-card-bg)",
      border: "1px solid var(--u2-card-border)",
      display: "flex", flexDirection: "column", gap: 8,
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{
          display: "flex", alignItems: "center", gap: 8,
          color: "#64748b", fontSize: 11,
          fontFamily: "var(--u2-font-mono)",
          textTransform: "uppercase", letterSpacing: "0.08em",
        }}>
          {icon && <Icon name={icon} size={13} />}
          {label}
        </div>
        {delta != null && (
          <span style={{
            display: "inline-flex", alignItems: "center", gap: 2,
            color: deltaColor, fontSize: 11,
            fontFamily: "var(--u2-font-mono)", fontWeight: 600,
          }}>
            <Icon name={positive ? "TrendingUp" : "TrendingDown"} size={11} />
            {positive ? "+" : ""}{delta}%
          </span>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <div style={{
          fontSize: compact ? 22 : 28,
          fontFamily: "var(--u2-font-mono)",
          fontVariantNumeric: "tabular-nums",
          color: "#fff", fontWeight: 600, letterSpacing: "-0.02em",
        }}>
          {prefix}{value}{suffix}
        </div>
        {spark && (
          <Sparkline
            data={spark}
            color={sparkColor || (positive ? "#00ff88" : "#ff3366")}
            width={compact ? 60 : 80}
            height={compact ? 20 : 24}
          />
        )}
      </div>
    </div>
  );
}
