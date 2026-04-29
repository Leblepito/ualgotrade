"use client";

import { Icon } from "@/components/ui/v2/Icon";

export interface LeverageSliderProps {
  value?: number;
  onChange?: (v: number) => void;
  max?: number;
}

type Zone = "safe" | "moderate" | "high" | "extreme";

const ZONE_COLOR: Record<Zone, string> = {
  safe: "#00ff88",
  moderate: "#00f0ff",
  high: "#ffaa00",
  extreme: "#ff3366",
};

const ZONE_LABEL: Record<Zone, string> = {
  safe: "SAFE",
  moderate: "MODERATE",
  high: "HIGH RISK",
  extreme: "EXTREME",
};

export function LeverageSlider({ value = 3, onChange, max = 50 }: LeverageSliderProps) {
  const pct = (value / max) * 100;
  const zone: Zone =
    value <= 3 ? "safe"
    : value <= 10 ? "moderate"
    : value <= 25 ? "high"
    : "extreme";
  const zoneColor = ZONE_COLOR[zone];
  const zoneLabel = ZONE_LABEL[zone];

  return (
    <div style={{
      padding: 14, borderRadius: 12,
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.06)",
    }}>
      <div style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "baseline", marginBottom: 12,
      }}>
        <div>
          <div style={{
            fontSize: 10, color: "#64748b",
            fontFamily: "var(--u2-font-mono)",
            textTransform: "uppercase", letterSpacing: "0.1em",
          }}>
            Leverage
          </div>
          <div style={{
            fontSize: 28, fontFamily: "var(--u2-font-mono)",
            fontVariantNumeric: "tabular-nums",
            color: zoneColor, fontWeight: 600, letterSpacing: "-0.03em",
          }}>
            {value}×
          </div>
        </div>
        <span style={{
          padding: "3px 8px", borderRadius: 4,
          fontSize: 10, fontWeight: 700,
          fontFamily: "var(--u2-font-mono)",
          background: `${zoneColor}29`, color: zoneColor,
          border: `1px solid ${zoneColor}55`,
        }}>
          {zoneLabel}
        </span>
      </div>
      <div style={{ position: "relative", height: 14, display: "flex", alignItems: "center" }}>
        <div style={{
          position: "absolute", left: 0, right: 0, height: 5, borderRadius: 3,
          background: "linear-gradient(90deg, rgba(0,255,136,0.25) 0%, rgba(0,255,136,0.25) 6%, rgba(0,240,255,0.25) 6%, rgba(0,240,255,0.25) 20%, rgba(255,170,0,0.25) 20%, rgba(255,170,0,0.25) 50%, rgba(255,51,102,0.30) 50%, rgba(255,51,102,0.30) 100%)",
        }} />
        <div style={{
          position: "absolute", left: 0, width: `${pct}%`,
          height: 5, borderRadius: 3,
          background: `linear-gradient(90deg, #00ff88, ${zoneColor})`,
          boxShadow: `0 0 10px ${zoneColor}99`,
        }} />
        <input
          type="range"
          min={1}
          max={max}
          step={1}
          value={value}
          onChange={(e) => onChange?.(Number(e.target.value))}
          style={{
            position: "absolute", inset: 0, opacity: 0,
            width: "100%", cursor: "pointer",
          }}
        />
        <div style={{
          position: "absolute", left: `calc(${pct}% - 10px)`,
          width: 20, height: 20, borderRadius: 999,
          background: "#fff",
          border: `3px solid ${zoneColor}`,
          boxShadow: `0 0 12px ${zoneColor}cc`,
          pointerEvents: "none",
        }} />
      </div>
      <div style={{
        display: "flex", justifyContent: "space-between",
        marginTop: 6, fontSize: 10,
        fontFamily: "var(--u2-font-mono)", color: "#64748b",
      }}>
        <span>1×</span>
        <span>10×</span>
        <span>25×</span>
        <span>{max}×</span>
      </div>
      {value > 10 && (
        <div style={{
          marginTop: 10, display: "flex", gap: 8,
          padding: "8px 10px", borderRadius: 8,
          background: `${zoneColor}1a`,
          border: `1px solid ${zoneColor}55`,
        }}>
          <Icon name="AlertTriangle" size={14} style={{ color: zoneColor, flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: 11, color: "#94a3b8", lineHeight: 1.5 }}>
            {value > 25
              ? "Extreme leverage. Liquidation risk on minor price moves."
              : "High leverage amplifies losses. Ensure stops are tight."}
          </div>
        </div>
      )}
    </div>
  );
}
