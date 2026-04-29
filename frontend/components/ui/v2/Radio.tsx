"use client";

import type { ChangeEventHandler } from "react";

export interface RadioProps {
  checked?: boolean;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  label?: string;
  name?: string;
}

export function Radio({ checked, onChange, label, name }: RadioProps) {
  return (
    <label style={{
      display: "inline-flex", alignItems: "center", gap: 10,
      cursor: "pointer", position: "relative",
    }}>
      <span style={{
        width: 18, height: 18, borderRadius: 999,
        background: "rgba(255,255,255,0.04)",
        border: `1.5px solid ${checked ? "#00f0ff" : "rgba(255,255,255,0.20)"}`,
        display: "grid", placeItems: "center",
      }}>
        {checked && (
          <span style={{
            width: 8, height: 8, borderRadius: 999,
            background: "#00f0ff",
            boxShadow: "0 0 6px #00f0ff",
          }} />
        )}
        <input
          type="radio"
          checked={!!checked}
          name={name}
          onChange={onChange}
          style={{ position: "absolute", opacity: 0 }}
        />
      </span>
      {label && <span style={{ fontSize: 13, color: "#94a3b8" }}>{label}</span>}
    </label>
  );
}
