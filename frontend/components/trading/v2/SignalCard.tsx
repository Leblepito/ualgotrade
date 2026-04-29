import { ConfidenceGauge } from "./ConfidenceGauge";

export type SignalDirection = "LONG" | "SHORT";
export type AgentVote = "LONG" | "SHORT" | "HOLD";

export interface SignalAgent {
  name: string;
  vote: AgentVote;
}

export interface SignalCardProps {
  symbol: string;
  direction: SignalDirection;
  confidence: number;
  agents?: SignalAgent[];
  timeframe?: string;
  entry?: string | number;
  target?: string | number;
  stop?: string | number;
  ts?: string;
}

export function SignalCard({
  symbol, direction, confidence, agents = [],
  timeframe = "4H", entry, target, stop, ts = "2m ago",
}: SignalCardProps) {
  const isLong = direction === "LONG";
  const accent = isLong ? "#00ff88" : "#ff3366";
  return (
    <div style={{
      padding: 16, borderRadius: 14,
      background: "rgba(255,255,255,0.03)",
      border: `1px solid ${isLong ? "rgba(0,255,136,0.15)" : "rgba(255,51,102,0.15)"}`,
      position: "relative", overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 2,
        background: accent, boxShadow: `0 0 12px ${accent}`,
      }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{
              fontFamily: "var(--u2-font-display)",
              fontWeight: 700, color: "#fff", fontSize: 16,
            }}>
              {symbol}
            </span>
            <span style={{
              padding: "2px 7px", borderRadius: 4,
              background: isLong ? "rgba(0,255,136,0.12)" : "rgba(255,51,102,0.12)",
              color: accent,
              fontSize: 10, fontWeight: 700,
              fontFamily: "var(--u2-font-mono)", letterSpacing: "0.08em",
            }}>
              {direction}
            </span>
            <span style={{
              fontSize: 10, color: "#64748b",
              fontFamily: "var(--u2-font-mono)",
            }}>
              {timeframe}
            </span>
          </div>
          <div style={{
            fontSize: 11, color: "#64748b",
            marginTop: 3, fontFamily: "var(--u2-font-mono)",
          }}>
            {ts}
          </div>
        </div>
        <ConfidenceGauge value={confidence} />
      </div>
      <div style={{
        display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8,
        marginTop: 14, padding: "10px 0",
        borderTop: "1px solid rgba(255,255,255,0.04)",
        borderBottom: "1px solid rgba(255,255,255,0.04)",
      }}>
        <Stat label="Entry" value={entry} />
        <Stat label="Target" value={target} color="#00ff88" />
        <Stat label="Stop" value={stop} color="#ff3366" />
      </div>
      <div style={{ marginTop: 12 }}>
        <div style={{
          fontSize: 10, color: "#64748b",
          fontFamily: "var(--u2-font-mono)",
          textTransform: "uppercase", letterSpacing: "0.08em",
          marginBottom: 6,
        }}>
          Agent Consensus
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {agents.map((a, i) => {
            const c =
              a.vote === "LONG" ? "#00ff88"
              : a.vote === "SHORT" ? "#ff3366"
              : "#64748b";
            return (
              <span
                key={i}
                style={{
                  padding: "2px 7px", borderRadius: 4,
                  fontSize: 10, fontWeight: 600,
                  fontFamily: "var(--u2-font-mono)",
                  background: `${c}1a`,
                  color: c,
                  border: `1px solid ${c}30`,
                }}
              >
                {a.name}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, color = "#fff" }: { label: string; value?: string | number; color?: string }) {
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
        color, fontFamily: "var(--u2-font-mono)",
        fontVariantNumeric: "tabular-nums",
        fontSize: 13, marginTop: 2,
      }}>
        {value}
      </div>
    </div>
  );
}
