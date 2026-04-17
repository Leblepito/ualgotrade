import { ImageResponse } from "next/og";

export const alt = "u2Algo - AI-Powered Algorithmic Trading";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg, #0a0a0f 0%, #0d1117 50%, #0a0a0f 100%)",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "32px" }}>
          <div style={{ fontSize: "72px", fontWeight: "bold", color: "#00f0ff" }}>u2Algo</div>
        </div>
        <div style={{ fontSize: "36px", fontWeight: "bold", color: "#ffffff", marginBottom: "16px", textAlign: "center" }}>
          AI-Powered Algorithmic Trading
        </div>
        <div style={{ fontSize: "20px", color: "#64748b", textAlign: "center", maxWidth: "800px" }}>
          Elliott Wave • Smart Money Concepts • Automated Bots • Real-time Signals
        </div>
        <div style={{ display: "flex", gap: "24px", marginTop: "40px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#00f0ff" }} />
            <span style={{ color: "#94a3b8", fontSize: "16px" }}>5 AI Agents</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#a855f7" }} />
            <span style={{ color: "#94a3b8", fontSize: "16px" }}>24/7 Analysis</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#00ff88" }} />
            <span style={{ color: "#94a3b8", fontSize: "16px" }}>6 Languages</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
