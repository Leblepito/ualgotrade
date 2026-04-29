"use client";

import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { IconButton } from "./IconButton";

export type BannerStatus = "info" | "success" | "warning" | "danger";

export interface BannerProps {
  status?: BannerStatus;
  icon?: IconName;
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  dismissible?: boolean;
  onDismiss?: () => void;
}

const COLOR: Record<BannerStatus, string> = {
  info:    "#00f0ff",
  success: "#00ff88",
  warning: "#ffaa00",
  danger:  "#ff3366",
};

export function Banner({ status = "info", icon, title, description, action, dismissible, onDismiss }: BannerProps) {
  const color = COLOR[status];
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 14,
      padding: "12px 16px", borderRadius: 12,
      background: `linear-gradient(90deg, ${color}18, ${color}08 40%, transparent)`,
      border: `1px solid ${color}33`,
    }}>
      {icon && <Icon name={icon} size={18} style={{ color }} />}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>{title}</div>
        {description && (
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{description}</div>
        )}
      </div>
      {action}
      {dismissible && <IconButton name="X" size="sm" onClick={onDismiss} label="Dismiss" />}
    </div>
  );
}
