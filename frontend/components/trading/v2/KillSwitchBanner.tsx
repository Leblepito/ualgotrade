"use client";

import { Icon } from "@/components/ui/v2/Icon";

export interface KillSwitchBannerProps {
  reason?: string;
  triggeredAt?: string;
  trader?: string;
  onDismiss?: () => void;
  onResume?: () => void;
}

export function KillSwitchBanner({
  reason = "Manual trigger",
  triggeredAt = "14:32 UTC",
  trader = "account-admin",
  onDismiss,
  onResume,
}: KillSwitchBannerProps) {
  return (
    <div style={{
      position: "relative", padding: "14px 18px", borderRadius: 12,
      background: "linear-gradient(90deg, rgba(255,51,102,0.18), rgba(255,51,102,0.06) 45%, rgba(255,170,0,0.06) 70%, transparent)",
      border: "1px solid rgba(255,51,102,0.4)",
      boxShadow: "0 0 30px rgba(255,51,102,0.15), inset 0 0 60px rgba(255,51,102,0.08)",
      overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 2,
        background: "linear-gradient(90deg, #ff3366, transparent 60%)",
        animation: "live-dot 2s ease-in-out infinite",
      }} />
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 10,
          background: "rgba(255,51,102,0.15)",
          border: "1px solid rgba(255,51,102,0.3)",
          display: "grid", placeItems: "center",
          color: "#ff3366", flexShrink: 0,
        }}>
          <Icon name="Siren" size={20} strokeWidth={2} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{
              fontFamily: "var(--u2-font-display)",
              fontWeight: 700, color: "#fff", fontSize: 15, letterSpacing: "-0.01em",
            }}>
              KILL SWITCH ENGAGED
            </span>
            <span style={{
              fontSize: 10, padding: "2px 6px",
              background: "rgba(255,51,102,0.2)",
              color: "#ff3366", borderRadius: 4,
              fontFamily: "var(--u2-font-mono)", fontWeight: 700,
            }}>
              ACTIVE
            </span>
          </div>
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 3 }}>
            All bots suspended. Reason: <span style={{ color: "#fff" }}>{reason}</span> · {triggeredAt} · by{" "}
            <span style={{ fontFamily: "var(--u2-font-mono)", color: "#ffaa00" }}>{trader}</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={onResume}
            style={{
              padding: "8px 14px", borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.15)",
              background: "rgba(255,255,255,0.04)",
              color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer",
            }}
          >
            Resume trading
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss"
            style={{
              width: 32, height: 32, borderRadius: 8, border: 0,
              background: "rgba(255,255,255,0.04)",
              color: "#94a3b8", cursor: "pointer",
              display: "grid", placeItems: "center",
            }}
          >
            <Icon name="X" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
