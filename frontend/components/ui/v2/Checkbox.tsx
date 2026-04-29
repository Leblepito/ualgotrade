"use client";

import { Icon } from "./Icon";

export interface CheckboxProps {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Checkbox({ checked = false, onChange, label, disabled }: CheckboxProps) {
  return (
    <label style={{
      display: "inline-flex", alignItems: "center", gap: 10,
      cursor: disabled ? "not-allowed" : "pointer",
      opacity: disabled ? 0.5 : 1, position: "relative",
    }}>
      <span style={{
        width: 18, height: 18, borderRadius: 5,
        background: checked ? "linear-gradient(135deg,#00f0ff,#0080ff)" : "rgba(255,255,255,0.04)",
        border: `1.5px solid ${checked ? "transparent" : "rgba(255,255,255,0.20)"}`,
        display: "grid", placeItems: "center",
        transition: "all 150ms",
        boxShadow: checked ? "0 0 8px rgba(0,240,255,0.4)" : "none",
      }}>
        {checked && <Icon name="Check" size={12} strokeWidth={3} style={{ color: "#001018" }} />}
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange?.(e.target.checked)}
          disabled={disabled}
          style={{ position: "absolute", opacity: 0, pointerEvents: "none" }}
        />
      </span>
      {label && <span style={{ fontSize: 13, color: "#94a3b8" }}>{label}</span>}
    </label>
  );
}
