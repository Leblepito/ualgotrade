import type { ReactNode } from "react";

export interface PillProps {
  /** Hex color string. Per HANDOFF API: --u2-cyan default. Use Badge for semantic tones. */
  color?: string;
  children?: ReactNode;
  dot?: boolean;
}

export function Pill({ color = "#00f0ff", children, dot = true }: PillProps) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: "3px 10px", borderRadius: 999,
      background: `${color}15`, border: `1px solid ${color}33`,
      color, fontSize: 11, fontWeight: 600, letterSpacing: "0.04em",
      textTransform: "uppercase", lineHeight: 1.4,
    }}>
      {dot && (
        <span style={{
          width: 5, height: 5, borderRadius: 999,
          background: color, boxShadow: `0 0 8px ${color}`,
        }} />
      )}
      {children}
    </span>
  );
}
