"use client";

export type SwitchSize = "sm" | "md" | "lg";

export interface SwitchProps {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  size?: SwitchSize;
  label?: string;
  disabled?: boolean;
}

const DIMS: Record<SwitchSize, { w: number; h: number; k: number }> = {
  sm: { w: 28, h: 16, k: 12 },
  md: { w: 36, h: 20, k: 16 },
  lg: { w: 44, h: 24, k: 20 },
};

export function Switch({ checked = false, onChange, size = "md", label, disabled }: SwitchProps) {
  const dims = DIMS[size];
  return (
    <label style={{
      display: "inline-flex", alignItems: "center", gap: 10,
      cursor: disabled ? "not-allowed" : "pointer",
      opacity: disabled ? 0.5 : 1,
    }}>
      <span style={{
        width: dims.w, height: dims.h, borderRadius: 999,
        background: checked ? "linear-gradient(90deg,#00f0ff,#0080ff)" : "rgba(255,255,255,0.10)",
        position: "relative",
        transition: "all 200ms cubic-bezier(0.22,1,0.36,1)",
        boxShadow: checked ? "0 0 12px rgba(0,240,255,0.4)" : "inset 0 0 0 1px rgba(255,255,255,0.08)",
        flexShrink: 0,
      }}>
        <span style={{
          position: "absolute", top: 2,
          left: checked ? dims.w - dims.k - 2 : 2,
          width: dims.k, height: dims.k, borderRadius: 999,
          background: "#fff",
          transition: "left 200ms cubic-bezier(0.22,1,0.36,1)",
          boxShadow: "0 2px 4px rgba(0,0,0,0.3)",
        }} />
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange?.(e.target.checked)}
          disabled={disabled}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: disabled ? "not-allowed" : "pointer" }}
        />
      </span>
      {label && <span style={{ fontSize: 13, color: "#94a3b8" }}>{label}</span>}
    </label>
  );
}
