"use client";

import type { MouseEventHandler, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export interface ChipProps {
  selected?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  children?: ReactNode;
  leading?: IconName;
  trailing?: IconName;
  onRemove?: () => void;
}

export function Chip({ selected = false, onClick, children, leading, trailing, onRemove }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: "6px 12px",
        background: selected ? "rgba(0,240,255,0.10)" : "rgba(255,255,255,0.04)",
        border: `1px solid ${selected ? "rgba(0,240,255,0.35)" : "rgba(255,255,255,0.10)"}`,
        borderRadius: 999, cursor: "pointer", fontSize: 13,
        color: selected ? "#00f0ff" : "#94a3b8",
        fontWeight: 500, transition: "all 150ms",
      }}
    >
      {leading && <Icon name={leading} size={13} />}
      {children}
      {trailing && <Icon name={trailing} size={13} />}
      {onRemove && (
        <span
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          style={{ opacity: 0.6, marginLeft: 2 }}
        >
          <Icon name="X" size={12} />
        </span>
      )}
    </button>
  );
}
