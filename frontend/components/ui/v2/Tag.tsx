import type { ReactNode } from "react";

export interface TagProps {
  color?: string;
  children?: ReactNode;
}

export function Tag({ color = "#00f0ff", children }: TagProps) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center",
      padding: "2px 6px", fontSize: 10, fontWeight: 600,
      background: `${color}14`, color, borderRadius: 4,
      fontFamily: "var(--u2-font-mono)",
      textTransform: "uppercase", letterSpacing: "0.05em",
      border: `1px solid ${color}22`,
    }}>
      {children}
    </span>
  );
}
