export interface DrawdownMeterProps {
  current?: number;
  max?: number;
  limit?: number;
}

export function DrawdownMeter({ current = -3.2, max = -12.5, limit = -20 }: DrawdownMeterProps) {
  const pctCurrent = Math.min(100, Math.abs(current / limit) * 100);
  const pctMax = Math.min(100, Math.abs(max / limit) * 100);
  return (
    <div style={{
      padding: 14, borderRadius: 12,
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.06)",
    }}>
      <div style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "baseline", marginBottom: 10,
      }}>
        <div>
          <div style={{
            fontSize: 10, color: "#64748b",
            fontFamily: "var(--u2-font-mono)",
            textTransform: "uppercase", letterSpacing: "0.1em",
          }}>
            Drawdown
          </div>
          <div style={{
            fontSize: 20, fontFamily: "var(--u2-font-mono)",
            fontVariantNumeric: "tabular-nums",
            color: "#ff3366", fontWeight: 600, marginTop: 2,
          }}>
            {current.toFixed(2)}%
          </div>
        </div>
        <div style={{
          textAlign: "right", fontSize: 11,
          fontFamily: "var(--u2-font-mono)", color: "#64748b",
        }}>
          <div>MAX <span style={{ color: "#fff" }}>{max.toFixed(2)}%</span></div>
          <div>LIMIT <span style={{ color: "#ffaa00" }}>{limit.toFixed(2)}%</span></div>
        </div>
      </div>
      <div style={{
        position: "relative", height: 8,
        background: "rgba(255,51,102,0.08)",
        borderRadius: 4, overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0,
          background: "linear-gradient(90deg, rgba(0,255,136,0.25), rgba(255,170,0,0.25), rgba(255,51,102,0.25))",
        }} />
        <div style={{
          position: "absolute", left: 0, top: 0, bottom: 0,
          width: `${pctMax}%`,
          background: "rgba(255,255,255,0.10)",
          borderRight: "2px solid rgba(255,255,255,0.3)",
        }} />
        <div style={{
          position: "absolute", left: 0, top: 0, bottom: 0,
          width: `${pctCurrent}%`,
          background: "linear-gradient(90deg, #ff336688, #ff3366)",
          boxShadow: "0 0 8px rgba(255,51,102,0.4)",
        }} />
      </div>
      <div style={{
        display: "flex", justifyContent: "space-between",
        marginTop: 4, fontSize: 9,
        fontFamily: "var(--u2-font-mono)", color: "#64748b",
      }}>
        <span>0%</span>
        <span>{(limit / 2).toFixed(0)}%</span>
        <span>{limit.toFixed(0)}%</span>
      </div>
    </div>
  );
}
