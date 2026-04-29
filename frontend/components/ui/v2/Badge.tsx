"use client";

import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export type BadgeStatus = "neutral" | "info" | "success" | "danger" | "warning" | "accent";
export type BadgeSize = "xs" | "sm" | "md";

export interface BadgeProps {
  status?: BadgeStatus;
  icon?: IconName;
  children?: ReactNode;
  size?: BadgeSize;
  solid?: boolean;
}

const MAP: Record<BadgeStatus, { fg: string; bg: string; border: string }> = {
  neutral: { fg: "#94a3b8", bg: "rgba(148,163,184,0.12)", border: "rgba(148,163,184,0.25)" },
  info:    { fg: "#00f0ff", bg: "rgba(0,240,255,0.10)",   border: "rgba(0,240,255,0.30)" },
  success: { fg: "#00ff88", bg: "rgba(0,255,136,0.10)",   border: "rgba(0,255,136,0.30)" },
  danger:  { fg: "#ff3366", bg: "rgba(255,51,102,0.10)",  border: "rgba(255,51,102,0.30)" },
  warning: { fg: "#ffaa00", bg: "rgba(255,170,0,0.10)",   border: "rgba(255,170,0,0.30)" },
  accent:  { fg: "#a855f7", bg: "rgba(168,85,247,0.10)",  border: "rgba(168,85,247,0.30)" },
};

const DIMS: Record<BadgeSize, { padY: number; padX: number; fs: number; icon: number }> = {
  xs: { padY: 2, padX: 6, fs: 10, icon: 10 },
  sm: { padY: 3, padX: 8, fs: 11, icon: 11 },
  md: { padY: 4, padX: 10, fs: 12, icon: 13 },
};

export function Badge({ status = "neutral", icon, children, size = "sm", solid = false }: BadgeProps) {
  const map = MAP[status];
  const dims = DIMS[size];
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: `${dims.padY}px ${dims.padX}px`,
      background: solid ? map.fg : map.bg,
      color: solid ? "#0a0a1a" : map.fg,
      border: solid ? "1px solid transparent" : `1px solid ${map.border}`,
      borderRadius: 999,
      fontSize: dims.fs, fontWeight: 600, lineHeight: 1,
      fontFamily: "var(--u2-font-sans)",
      letterSpacing: "0.01em",
      textTransform: "uppercase",
    }}>
      {icon && <Icon name={icon} size={dims.icon} strokeWidth={2.25} />}
      {children}
    </span>
  );
}
