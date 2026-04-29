"use client";

export interface SliderProps {
  value?: number;
  onChange?: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  color?: string;
  marks?: (string | number)[];
  label?: string;
  suffix?: string;
}

export function Slider({
  value = 0, onChange, min = 0, max = 100, step = 1,
  color = "#00f0ff", marks, label, suffix,
}: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      {label && (
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 12, color: "#94a3b8" }}>{label}</span>
          <span style={{ fontSize: 12, fontFamily: "var(--u2-font-mono)", color: "#fff" }}>
            {value}{suffix}
          </span>
        </div>
      )}
      <div style={{ position: "relative", height: 24, display: "flex", alignItems: "center" }}>
        <div style={{ position: "absolute", left: 0, right: 0, height: 4, background: "rgba(255,255,255,0.08)", borderRadius: 4 }} />
        <div style={{
          position: "absolute", left: 0, width: `${pct}%`, height: 4,
          background: `linear-gradient(90deg, ${color}, ${color}cc)`,
          borderRadius: 4, boxShadow: `0 0 12px ${color}66`,
        }} />
        <input
          type="range"
          value={value}
          onChange={(e) => onChange?.(Number(e.target.value))}
          min={min} max={max} step={step}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%", height: "100%" }}
        />
        <div style={{
          position: "absolute", left: `calc(${pct}% - 9px)`,
          width: 18, height: 18, borderRadius: 9,
          background: "#fff", border: `3px solid ${color}`,
          boxShadow: `0 0 12px ${color}99`, pointerEvents: "none",
        }} />
      </div>
      {marks && (
        <div style={{
          display: "flex", justifyContent: "space-between", marginTop: 6,
          fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)",
        }}>
          {marks.map((m) => <span key={String(m)}>{m}</span>)}
        </div>
      )}
    </div>
  );
}
