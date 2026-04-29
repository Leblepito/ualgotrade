"use client";

import { useState, type ChangeEvent, type CSSProperties, type HTMLInputTypeAttribute } from "react";
import { Icon, type IconName } from "./Icon";

export type TextInputSize = "sm" | "md" | "lg";

export interface TextInputProps {
  label?: string;
  hint?: string;
  error?: string;
  leading?: IconName;
  trailing?: IconName;
  value?: string;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: HTMLInputTypeAttribute;
  size?: TextInputSize;
  disabled?: boolean;
  style?: CSSProperties;
}

const HEIGHT: Record<TextInputSize, number> = { sm: 32, md: 40, lg: 48 };

export function TextInput({
  label, hint, error, leading, trailing, value, onChange, placeholder,
  type = "text", size = "md", disabled, style,
}: TextInputProps) {
  const [focus, setFocus] = useState(false);
  const h = HEIGHT[size];

  return (
    <label style={{ display: "block", ...style }}>
      {label && (
        <div style={{ fontSize: 12, fontWeight: 500, color: "#94a3b8", marginBottom: 6, fontFamily: "var(--u2-font-sans)" }}>
          {label}
        </div>
      )}
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        height: h, padding: "0 12px",
        background: "rgba(255,255,255,0.03)",
        border: `1px solid ${error ? "#ff3366" : focus ? "rgba(0,240,255,0.5)" : "rgba(255,255,255,0.10)"}`,
        borderRadius: 10,
        boxShadow: focus ? "0 0 0 3px rgba(0,240,255,0.12)" : "none",
        transition: "all 150ms",
        opacity: disabled ? 0.5 : 1,
      }}>
        {leading && <Icon name={leading} size={15} style={{ color: focus ? "#00f0ff" : "#64748b" }} />}
        <input
          type={type}
          value={value ?? ""}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={{
            flex: 1, background: "transparent", border: 0, outline: 0,
            color: "#fff", fontSize: 14, fontFamily: "var(--u2-font-sans)",
          }}
        />
        {trailing && <Icon name={trailing} size={15} style={{ color: "#64748b" }} />}
      </div>
      {(hint || error) && (
        <div style={{ fontSize: 11, marginTop: 6, color: error ? "#ff3366" : "#64748b" }}>
          {error || hint}
        </div>
      )}
    </label>
  );
}
