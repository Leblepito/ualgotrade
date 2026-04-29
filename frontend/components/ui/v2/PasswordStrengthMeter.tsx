"use client";

import { useMemo } from "react";

export interface PasswordStrengthMeterProps {
  value?: string;
  /** Optional 0..4 override. If absent, computed from value. */
  score?: number;
}

const LABELS = ["Too short", "Weak", "Okay", "Strong", "Strong"];
const COLORS = ["#475569", "#ff3366", "#ffaa00", "#00ff88", "#00ff88"];

export function PasswordStrengthMeter({ value = "", score }: PasswordStrengthMeterProps) {
  const s = useMemo(() => {
    if (score != null) return Math.max(0, Math.min(4, score));
    if (!value) return 0;
    let x = 0;
    if (value.length >= 8) x++;
    if (value.length >= 12) x++;
    if (/[A-Z]/.test(value)) x++;
    if (/[0-9]/.test(value)) x++;
    if (/[^A-Za-z0-9]/.test(value)) x++;
    return Math.min(x, 4);
  }, [value, score]);

  const label = value ? LABELS[s] : "—";
  const color = COLORS[s];

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{
        flex: 1, height: 4, borderRadius: 2,
        background: "rgba(255,255,255,0.04)",
        display: "flex", gap: 2,
      }}>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              flex: 1,
              background: i < s ? color : "transparent",
              borderRadius: 2,
              transition: "background 200ms",
            }}
          />
        ))}
      </div>
      <span style={{
        fontFamily: "var(--u2-font-mono)",
        fontSize: 11, color, minWidth: 70, textAlign: "right",
      }}>
        {label}
      </span>
    </div>
  );
}
