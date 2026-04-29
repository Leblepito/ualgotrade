import { Icon } from "@/components/ui/v2/Icon";
import { ConfidenceGauge } from "./ConfidenceGauge";

export type ConsensusVote = "LONG" | "SHORT" | "HOLD";
export type ConsensusDecision = "LONG" | "SHORT";

export interface ConsensusAgent {
  name: string;
  vote: ConsensusVote;
  weight: number;
}

export interface ConsensusViewerProps {
  agents?: ConsensusAgent[];
  decision?: ConsensusDecision;
  confidence?: number;
}

export function ConsensusViewer({
  agents = [], decision = "LONG", confidence = 72,
}: ConsensusViewerProps) {
  const longs = agents.filter((a) => a.vote === "LONG").length;
  const shorts = agents.filter((a) => a.vote === "SHORT").length;
  const hold = agents.filter((a) => a.vote === "HOLD").length;

  return (
    <div style={{
      padding: 18, borderRadius: 14,
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.06)",
    }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        marginBottom: 14,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Icon name="BrainCircuit" size={16} style={{ color: "#a855f7" }} />
          <span style={{
            fontFamily: "var(--u2-font-display)",
            fontWeight: 600, color: "#fff",
          }}>
            Agent Consensus
          </span>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          <Pill bg="rgba(0,255,136,0.1)" color="#00ff88" text={`${longs} LONG`} />
          <Pill bg="rgba(148,163,184,0.1)" color="#94a3b8" text={`${hold} HOLD`} />
          <Pill bg="rgba(255,51,102,0.1)" color="#ff3366" text={`${shorts} SHORT`} />
        </div>
      </div>
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8,
      }}>
        {agents.map((a, i) => {
          const color =
            a.vote === "LONG" ? "#00ff88"
            : a.vote === "SHORT" ? "#ff3366"
            : "#64748b";
          return (
            <div
              key={i}
              style={{
                padding: 10, borderRadius: 10,
                background: `${color}14`,
                border: `1px solid ${color}33`,
                position: "relative",
              }}
            >
              <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
              }}>
                <span style={{ fontSize: 11, color: "#fff", fontWeight: 600 }}>{a.name}</span>
                <span style={{
                  width: 6, height: 6, borderRadius: 999,
                  background: color, boxShadow: `0 0 6px ${color}`,
                }} />
              </div>
              <div style={{
                fontSize: 9, color: "#64748b",
                fontFamily: "var(--u2-font-mono)",
                textTransform: "uppercase", letterSpacing: "0.08em",
                marginTop: 2,
              }}>
                {a.vote}
              </div>
              <div style={{
                height: 3,
                background: "rgba(255,255,255,0.06)",
                marginTop: 8, borderRadius: 2, overflow: "hidden",
              }}>
                <div style={{
                  width: `${a.weight}%`, height: "100%",
                  background: color, boxShadow: `0 0 4px ${color}`,
                }} />
              </div>
            </div>
          );
        })}
      </div>
      <div style={{
        marginTop: 14, padding: "10px 14px", borderRadius: 10,
        background: decision === "LONG" ? "rgba(0,255,136,0.08)" : "rgba(255,51,102,0.08)",
        border: `1px solid ${decision === "LONG" ? "rgba(0,255,136,0.2)" : "rgba(255,51,102,0.2)"}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div>
          <div style={{
            fontSize: 10, color: "#64748b",
            fontFamily: "var(--u2-font-mono)",
            textTransform: "uppercase", letterSpacing: "0.1em",
          }}>
            Decision
          </div>
          <div style={{
            fontFamily: "var(--u2-font-display)",
            fontWeight: 700,
            color: decision === "LONG" ? "#00ff88" : "#ff3366",
            fontSize: 18, letterSpacing: "-0.01em",
          }}>
            {decision}
          </div>
        </div>
        <ConfidenceGauge value={confidence} size={50} />
      </div>
    </div>
  );
}

function Pill({ bg, color, text }: { bg: string; color: string; text: string }) {
  return (
    <span style={{
      fontSize: 10, padding: "2px 7px", borderRadius: 4,
      background: bg, color,
      fontFamily: "var(--u2-font-mono)", fontWeight: 700,
    }}>
      {text}
    </span>
  );
}
