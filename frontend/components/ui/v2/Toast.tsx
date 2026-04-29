"use client";

import { Icon, type IconName } from "./Icon";

export type ToastStatus = "info" | "success" | "warning" | "danger";

export interface ToastProps {
  status?: ToastStatus;
  title?: string;
  description?: string;
  onClose?: () => void;
}

const MAP: Record<ToastStatus, { icon: IconName; color: string }> = {
  info:    { icon: "Info",          color: "#00f0ff" },
  success: { icon: "CheckCircle2",  color: "#00ff88" },
  warning: { icon: "AlertTriangle", color: "#ffaa00" },
  danger:  { icon: "AlertCircle",   color: "#ff3366" },
};

export function Toast({ status = "info", title, description, onClose }: ToastProps) {
  const map = MAP[status];
  return (
    <div style={{
      display: "flex", alignItems: "flex-start", gap: 12,
      padding: 14, borderRadius: 12,
      background: "rgba(15,23,42,0.85)", backdropFilter: "blur(20px)",
      border: `1px solid ${map.color}33`,
      boxShadow: `0 20px 40px -12px rgba(0,0,0,0.5), 0 0 0 1px ${map.color}11 inset`,
      minWidth: 300, maxWidth: 420,
    }}>
      <div style={{
        width: 28, height: 28, borderRadius: 8,
        background: `${map.color}22`,
        display: "grid", placeItems: "center",
        color: map.color, flexShrink: 0,
      }}>
        <Icon name={map.icon} size={15} strokeWidth={2.25} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>{title}</div>
        {description && (
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{description}</div>
        )}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          style={{ background: "transparent", border: 0, color: "#64748b", cursor: "pointer" }}
        >
          <Icon name="X" size={14} />
        </button>
      )}
    </div>
  );
}
