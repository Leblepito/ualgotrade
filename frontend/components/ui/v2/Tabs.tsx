"use client";

import { Icon, type IconName } from "./Icon";

export interface TabItem {
  value: string;
  label: string;
  icon?: IconName;
  count?: number;
}

export type TabsVariant = "underline" | "segmented";

export interface TabsProps {
  tabs: TabItem[];
  value: string;
  onChange: (value: string) => void;
  variant?: TabsVariant;
}

export function Tabs({ tabs, value, onChange, variant = "underline" }: TabsProps) {
  if (variant === "segmented") {
    return (
      <div style={{
        display: "inline-flex", padding: 4,
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.06)",
        borderRadius: 10,
      }}>
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.value}
            onClick={() => onChange(tab.value)}
            style={{
              padding: "6px 14px", border: 0, borderRadius: 7,
              background: value === tab.value ? "rgba(0,240,255,0.12)" : "transparent",
              color: value === tab.value ? "#00f0ff" : "#94a3b8",
              fontSize: 12, fontWeight: 600, cursor: "pointer",
              transition: "all 150ms",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", gap: 2, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
      {tabs.map((tab) => (
        <button
          type="button"
          key={tab.value}
          onClick={() => onChange(tab.value)}
          style={{
            padding: "10px 16px", border: 0, background: "transparent",
            color: value === tab.value ? "#fff" : "#94a3b8",
            fontSize: 13, fontWeight: 500, cursor: "pointer",
            position: "relative",
            display: "inline-flex", alignItems: "center", gap: 6,
          }}
        >
          {tab.icon && <Icon name={tab.icon} size={13} />}
          {tab.label}
          {tab.count != null && (
            <span style={{
              fontSize: 10, padding: "1px 6px", borderRadius: 999,
              background: "rgba(255,255,255,0.08)", color: "#fff",
              fontFamily: "var(--u2-font-mono)",
            }}>
              {tab.count}
            </span>
          )}
          {value === tab.value && (
            <span style={{
              position: "absolute", left: 12, right: 12, bottom: -1,
              height: 2, background: "#00f0ff", borderRadius: 2,
              boxShadow: "0 0 8px rgba(0,240,255,0.6)",
            }} />
          )}
        </button>
      ))}
    </div>
  );
}
