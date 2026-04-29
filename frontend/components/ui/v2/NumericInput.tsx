"use client";

import { Icon } from "./Icon";

export type NumericInputSize = "sm" | "md" | "lg";

export interface NumericInputProps {
  label?: string;
  value?: number;
  onChange?: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  prefix?: string;
  size?: NumericInputSize;
}

const HEIGHT: Record<NumericInputSize, number> = { sm: 32, md: 40, lg: 48 };

export function NumericInput({
  label, value = 0, onChange, step = 1, min, max, suffix, prefix, size = "md",
}: NumericInputProps) {
  const h = HEIGHT[size];
  const commit = (v: number) => {
    if (min != null) v = Math.max(min, v);
    if (max != null) v = Math.min(max, v);
    onChange?.(v);
  };

  return (
    <label style={{ display: "block" }}>
      {label && (
        <div style={{ fontSize: 12, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>
          {label}
        </div>
      )}
      <div style={{
        display: "flex", alignItems: "stretch",
        height: h,
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.10)",
        borderRadius: 10,
      }}>
        <button
          type="button"
          onClick={() => commit(value - step)}
          aria-label="Decrement"
          style={{ width: 36, border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", borderRight: "1px solid rgba(255,255,255,0.06)" }}
        >
          <Icon name="Minus" size={14} />
        </button>
        <div style={{
          flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
          fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums",
          color: "#fff", fontSize: 14,
        }}>
          {prefix && <span style={{ color: "#64748b" }}>{prefix}</span>}
          <input
            type="number"
            value={value}
            onChange={(e) => commit(Number(e.target.value || 0))}
            style={{
              width: 80, textAlign: "center",
              background: "transparent", border: 0, outline: 0, color: "#fff",
              fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", fontSize: 14,
            }}
          />
          {suffix && <span style={{ color: "#64748b" }}>{suffix}</span>}
        </div>
        <button
          type="button"
          onClick={() => commit(value + step)}
          aria-label="Increment"
          style={{ width: 36, border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", borderLeft: "1px solid rgba(255,255,255,0.06)" }}
        >
          <Icon name="Plus" size={14} />
        </button>
      </div>
    </label>
  );
}
