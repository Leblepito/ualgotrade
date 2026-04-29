import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export interface EmptyStateProps {
  icon?: IconName;
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon = "Search", title, description, action }: EmptyStateProps) {
  return (
    <div style={{
      textAlign: "center", padding: 40, borderRadius: 16,
      background: "var(--u2-card-bg)",
      border: "1px dashed var(--u2-card-border)",
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 14,
        background: "rgba(0,240,255,0.08)",
        display: "inline-grid", placeItems: "center",
        color: "#00f0ff", marginBottom: 14,
      }}>
        <Icon name={icon} size={22} strokeWidth={1.5} />
      </div>
      <div style={{
        fontSize: 15, fontWeight: 600, color: "#fff",
        fontFamily: "var(--u2-font-display)",
      }}>
        {title}
      </div>
      {description && (
        <div style={{
          fontSize: 13, color: "#94a3b8",
          marginTop: 6, maxWidth: 380, margin: "6px auto 0",
        }}>
          {description}
        </div>
      )}
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  );
}
