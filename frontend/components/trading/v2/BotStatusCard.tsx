"use client";

import { Icon } from "@/components/ui/v2/Icon";

export type BotStatus = "live" | "paused" | "stopped" | "backtest";

export interface BotStatusCardProps {
  name: string;
  strategy: string;
  status?: BotStatus;
  uptime?: string;
  pnl24h?: number;
  trades24h?: number;
  symbol?: string;
  onToggle?: () => void;
}

const STATUS_MAP: Record<BotStatus, { color: string; label: string; pulse: boolean }> = {
  live:     { color: "#00ff88", label: "LIVE",     pulse: true },
  paused:   { color: "#ffaa00", label: "PAUSED",   pulse: false },
  stopped:  { color: "#ff3366", label: "STOPPED",  pulse: false },
  backtest: { color: "#a855f7", label: "BACKTEST", pulse: true },
};

export function BotStatusCard({
  name, strategy, status = "live",
  uptime = "3d 14h", pnl24h = 0, trades24h = 0,
  symbol = "BTC/USDT", onToggle,
}: BotStatusCardProps) {
  const sm = STATUS_MAP[status];
  const positive = pnl24h >= 0;
  return (
    <div style={{
      padding: 16, borderRadius: 14,
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.06)",
      position: "relative", overflow: "hidden",
    }}>
      {status === "live" && (
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, height: 1,
          background: `linear-gradient(90deg, transparent, ${sm.color}, transparent)`,
        }} />
      )}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        marginBottom: 10,
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ position: "relative", display: "inline-flex", width: 8, height: 8 }}>
              {sm.pulse && (
                <span style={{
                  position: "absolute", inset: 0, borderRadius: 999,
                  background: sm.color,
                  animation: "ping 2s ease-out infinite",
                  opacity: 0.5,
                }} />
              )}
              <span style={{
                position: "relative", width: 8, height: 8, borderRadius: 999,
                background: sm.color, boxShadow: `0 0 8px ${sm.color}`,
              }} />
            </span>
            <span style={{
              fontWeight: 600, color: "#fff",
              fontFamily: "var(--u2-font-display)",
            }}>
              {name}
            </span>
            <span style={{
              fontSize: 10, padding: "1px 6px", borderRadius: 4,
              background: `${sm.color}14`, color: sm.color,
              fontFamily: "var(--u2-font-mono)", fontWeight: 700,
            }}>
              {sm.label}
            </span>
          </div>
          <div style={{
            marginTop: 4, fontSize: 12, color: "#64748b",
            fontFamily: "var(--u2-font-mono)",
          }}>
            {strategy} · {symbol}
          </div>
        </div>
        <button
          type="button"
          onClick={onToggle}
          style={{
            width: 28, height: 28, borderRadius: 8, border: 0,
            background: "rgba(255,255,255,0.04)", color: "#fff",
            cursor: "pointer", display: "grid", placeItems: "center",
          }}
        >
          <Icon name={status === "live" ? "Pause" : "Play"} size={13} />
        </button>
      </div>
      <div style={{
        display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8,
        paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.04)",
      }}>
        <Stat label="Uptime" value={uptime} />
        <Stat
          label="24h PnL"
          value={`${positive ? "+" : ""}$${pnl24h.toFixed(2)}`}
          color={positive ? "#00ff88" : "#ff3366"}
          bold
        />
        <Stat label="Trades" value={String(trades24h)} />
      </div>
    </div>
  );
}

function Stat({ label, value, color = "#fff", bold }: { label: string; value: string; color?: string; bold?: boolean }) {
  return (
    <div>
      <div style={{
        fontSize: 10, color: "#64748b",
        fontFamily: "var(--u2-font-mono)",
        textTransform: "uppercase", letterSpacing: "0.08em",
      }}>
        {label}
      </div>
      <div style={{
        fontSize: 13, color,
        fontFamily: "var(--u2-font-mono)",
        fontVariantNumeric: "tabular-nums",
        marginTop: 2, fontWeight: bold ? 600 : 400,
      }}>
        {value}
      </div>
    </div>
  );
}
