"use client";

import { Icon, type IconName } from "./Icon";

export interface SegmentedToggleOption {
  value: string;
  label: string;
  icon?: IconName;
}

export type SegmentedToggleSize = "sm" | "md" | "lg";
export type SegmentedToggleVariant = "bordered" | "ghost";

export interface SegmentedToggleProps {
  options?: SegmentedToggleOption[];
  value?: string;
  onChange?: (value: string) => void;
  size?: SegmentedToggleSize;
  variant?: SegmentedToggleVariant;
}

export function SegmentedToggle({
  options = [], value, onChange,
  size = "md", variant = "bordered",
}: SegmentedToggleProps) {
  const pad = size === "sm" ? "6px 10px" : size === "lg" ? "11px 18px" : "9px 14px";
  const fs = size === "sm" ? 12 : size === "lg" ? 14 : 13;
  const bg = variant === "ghost" ? "transparent" : "rgba(255,255,255,0.03)";
  const bd = variant === "ghost" ? "transparent" : "1px solid rgba(255,255,255,0.06)";

  return (
    <div role="tablist" style={{
      display: "grid",
      gridTemplateColumns: `repeat(${options.length}, 1fr)`,
      padding: 3, borderRadius: 10,
      background: bg, border: bd, gap: 2,
    }}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            type="button"
            key={o.value}
            role="tab"
            aria-selected={on}
            onClick={() => onChange?.(o.value)}
            style={{
              padding: pad, border: 0, cursor: "pointer",
              background: on ? "rgba(0,240,255,0.1)" : "transparent",
              color: on ? "#00f0ff" : "#94a3b8",
              fontSize: fs, fontWeight: 600, borderRadius: 8,
              fontFamily: "var(--u2-font-sans)",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              transition: "all 150ms var(--u2-ease-standard)",
            }}
          >
            {o.icon && <Icon name={o.icon} size={fs + 1} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
