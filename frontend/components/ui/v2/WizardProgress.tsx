"use client";

export interface WizardProgressProps {
  step?: number;
  total?: number;
  labels?: string[];
  onStepClick?: (i: number) => void;
}

export function WizardProgress({
  step = 0, total = 1, labels = [], onStepClick,
}: WizardProgressProps) {
  const pct = ((step + 1) / total) * 100;
  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{
          color: "#94a3b8", fontSize: 11,
          fontFamily: "var(--u2-font-mono)",
          textTransform: "uppercase", letterSpacing: "0.12em",
        }}>
          Step {step + 1} of {total}
        </span>
        {labels[step] && (
          <span style={{
            color: "#00f0ff", fontSize: 11,
            fontFamily: "var(--u2-font-mono)",
          }}>
            {labels[step]}
          </span>
        )}
      </div>
      <div style={{
        height: 3, borderRadius: 2,
        background: "rgba(255,255,255,0.05)", overflow: "hidden",
      }}>
        <div style={{
          width: `${pct}%`, height: "100%",
          background: "linear-gradient(90deg,#00f0ff,#a855f7)",
          transition: "width 300ms cubic-bezier(0.22, 1, 0.36, 1)",
        }} />
      </div>
      {onStepClick && (
        <div style={{ display: "flex", gap: 4, marginTop: 10 }}>
          {labels.map((l, i) => (
            <button
              type="button"
              key={i}
              onClick={() => onStepClick(i)}
              disabled={i > step}
              style={{
                flex: 1, padding: "4px 8px", borderRadius: 4, border: 0,
                cursor: i <= step ? "pointer" : "default",
                background:
                  i === step ? "rgba(0,240,255,0.12)"
                  : i < step ? "rgba(0,255,136,0.08)"
                  : "rgba(255,255,255,0.03)",
                color:
                  i === step ? "#00f0ff"
                  : i < step ? "#00ff88"
                  : "#475569",
                fontFamily: "var(--u2-font-mono)", fontSize: 10,
                textTransform: "uppercase", letterSpacing: "0.1em",
              }}
            >
              {l}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
