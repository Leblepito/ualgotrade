"use client";

import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export type ValueCardVariant = "outline" | "glow";

export interface ValueCardProps {
  icon?: IconName;
  title: ReactNode;
  body?: ReactNode;
  tag?: string;
  variant?: ValueCardVariant;
  onClick?: () => void;
}

export function ValueCard({
  icon, title, body, tag, variant = "outline", onClick,
}: ValueCardProps) {
  const glow = variant === "glow";
  return (
    <article
      onClick={onClick}
      style={{
        padding: 24, borderRadius: 16,
        cursor: onClick ? "pointer" : "default",
        background: glow
          ? "linear-gradient(135deg, rgba(0,240,255,0.06), rgba(10,10,26,0.2) 70%)"
          : "rgba(255,255,255,0.02)",
        border: `1px solid ${glow ? "rgba(0,240,255,0.2)" : "rgba(255,255,255,0.06)"}`,
        position: "relative", overflow: "hidden",
        display: "flex", flexDirection: "column", gap: 12,
        transition: "all 200ms var(--u2-ease-standard)",
      }}
    >
      {glow && (
        <div
          aria-hidden
          style={{
            position: "absolute", top: 0, right: 0, width: 120, height: 120,
            background: "radial-gradient(circle at top right, rgba(0,240,255,0.1), transparent 70%)",
            pointerEvents: "none",
          }}
        />
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 10, position: "relative" }}>
        {icon && (
          <div style={{
            width: 40, height: 40, borderRadius: 11,
            background: "rgba(0,240,255,0.08)",
            border: "1px solid rgba(0,240,255,0.2)",
            display: "grid", placeItems: "center", color: "#00f0ff",
          }}>
            <Icon name={icon} size={18} strokeWidth={1.75} />
          </div>
        )}
        {tag && (
          <span style={{
            fontFamily: "var(--u2-font-mono)", fontSize: 10,
            color: "#64748b", textTransform: "uppercase", letterSpacing: "0.14em",
          }}>
            {tag}
          </span>
        )}
      </div>
      <h3 style={{
        fontFamily: "var(--u2-font-display)", fontSize: 22,
        color: "#fff", fontWeight: 600, margin: 0, letterSpacing: "-0.02em",
      }}>
        {title}
      </h3>
      {body && (
        <p style={{ color: "#94a3b8", fontSize: 14, lineHeight: 1.6, margin: 0 }}>
          {body}
        </p>
      )}
    </article>
  );
}
