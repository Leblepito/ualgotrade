"use client";

import { useState, type MouseEventHandler } from "react";
import { Icon, type IconName } from "./Icon";

export type IconButtonSize = "xs" | "sm" | "md" | "lg";
export type IconButtonVariant = "ghost" | "primary";

export interface IconButtonProps {
  name: IconName;
  size?: IconButtonSize;
  variant?: IconButtonVariant;
  label?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  active?: boolean;
}

const DIMS: Record<IconButtonSize, number> = { xs: 24, sm: 28, md: 32, lg: 40 };
const ICON_SIZE: Record<IconButtonSize, number> = { xs: 12, sm: 14, md: 16, lg: 20 };

export function IconButton({ name, size = "md", variant = "ghost", label, onClick, active = false }: IconButtonProps) {
  const [hover, setHover] = useState(false);
  const dims = DIMS[size];
  const iconSize = ICON_SIZE[size];
  const bg = variant === "primary"
    ? (hover ? "rgba(0,240,255,0.14)" : "rgba(0,240,255,0.08)")
    : active
      ? "rgba(255,255,255,0.08)"
      : hover ? "rgba(255,255,255,0.06)" : "transparent";
  const color = variant === "primary" ? "#00f0ff" : (active ? "#fff" : "#94a3b8");

  return (
    <button
      aria-label={label}
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: dims,
        height: dims,
        display: "grid",
        placeItems: "center",
        background: bg,
        color,
        border: `1px solid ${variant === "primary" ? "rgba(0,240,255,0.2)" : "transparent"}`,
        borderRadius: 8,
        cursor: "pointer",
        transition: "all 150ms",
      }}
    >
      <Icon name={name} size={iconSize} />
    </button>
  );
}
