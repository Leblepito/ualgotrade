"use client";

import { Icon } from "./Icon";

export interface DateRangeProps {
  value?: [string, string];
  onChange?: (range: [string, string]) => void;
  presets?: string[];
  active?: string;
  onPresetChange?: (preset: string) => void;
}

export function DateRange({
  value = ["2025-01-01", "2025-04-21"],
  presets = ["24h", "7d", "30d", "90d", "YTD", "All"],
  active = "30d",
  onPresetChange,
}: DateRangeProps) {
  return (
    <div style={{
      display: "inline-flex", alignItems: "center", gap: 0, padding: 4,
      borderRadius: 10,
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.08)",
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: 6,
        padding: "4px 10px",
        borderRight: "1px solid rgba(255,255,255,0.06)",
        color: "#94a3b8", fontSize: 12,
      }}>
        <Icon name="CalendarDays" size={13} />
        <span style={{ fontFamily: "var(--u2-font-mono)" }}>
          {value[0]} → {value[1]}
        </span>
      </div>
      {presets.map((p) => (
        <button
          type="button"
          key={p}
          onClick={() => onPresetChange?.(p)}
          style={{
            padding: "4px 10px", border: 0,
            background: p === active ? "rgba(0,240,255,0.12)" : "transparent",
            color: p === active ? "#00f0ff" : "#94a3b8",
            borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer",
          }}
        >
          {p}
        </button>
      ))}
    </div>
  );
}
