"use client";

import { useState, type CSSProperties, type MouseEventHandler, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

export interface ButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leading?: IconName;
  trailing?: IconName;
  loading?: boolean;
  disabled?: boolean;
  glow?: boolean;
  full?: boolean;
  type?: "button" | "submit" | "reset";
  className?: string;
  style?: CSSProperties;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  children?: ReactNode;
}

const SIZES: Record<ButtonSize, { padY: number; padX: number; fs: number; gap: number; radius: number; icon: number }> = {
  xs: { padY: 6, padX: 10, fs: 12, gap: 6, radius: 6, icon: 12 },
  sm: { padY: 8, padX: 14, fs: 13, gap: 8, radius: 8, icon: 14 },
  md: { padY: 10, padX: 18, fs: 14, gap: 8, radius: 10, icon: 16 },
  lg: { padY: 14, padX: 24, fs: 16, gap: 10, radius: 12, icon: 18 },
};

const VARIANTS: Record<ButtonVariant, CSSProperties> = {
  primary: { background: "linear-gradient(90deg,#00f0ff 0%, #0080ff 100%)", color: "#001018", border: "1px solid transparent", fontWeight: 700 },
  secondary: { background: "rgba(255,255,255,0.04)", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", fontWeight: 600 },
  ghost: { background: "transparent", color: "#f8fafc", border: "1px solid transparent", fontWeight: 500 },
  danger: { background: "linear-gradient(90deg,#ff3366 0%, #b91c52 100%)", color: "#fff", border: "1px solid transparent", fontWeight: 700 },
  success: { background: "linear-gradient(90deg,#00ff88 0%, #00c46a 100%)", color: "#001a0e", border: "1px solid transparent", fontWeight: 700 },
};

export function Button({
  variant = "primary",
  size = "md",
  leading,
  trailing,
  loading = false,
  disabled,
  glow = false,
  full = false,
  type = "button",
  className = "",
  style,
  onClick,
  children,
}: ButtonProps) {
  const sizes = SIZES[size];
  const variants = VARIANTS[variant];
  const [hover, setHover] = useState(false);
  const [active, setActive] = useState(false);
  const heavy = variant === "primary" || variant === "danger" || variant === "success";

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => { setHover(false); setActive(false); }}
      onMouseDown={() => setActive(true)}
      onMouseUp={() => setActive(false)}
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: sizes.gap,
        padding: `${sizes.padY}px ${sizes.padX}px`,
        fontSize: sizes.fs,
        borderRadius: sizes.radius,
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        fontFamily: "var(--u2-font-sans)",
        letterSpacing: "-0.005em",
        cursor: disabled || loading ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transform: active ? "scale(0.97)" : "scale(1)",
        transition: "all 200ms cubic-bezier(0.22,1,0.36,1)",
        filter: hover && !disabled ? "brightness(1.08)" : "none",
        boxShadow: glow && variant === "primary"
          ? (hover ? "0 0 30px rgba(0,240,255,0.45)" : "0 0 20px rgba(0,240,255,0.28)")
          : (hover && variant !== "ghost" ? "0 8px 20px -8px rgba(0,0,0,0.5)" : "none"),
        width: full ? "100%" : "auto",
        ...variants,
        ...style,
      }}
    >
      {loading ? (
        <span
          style={{
            width: sizes.icon,
            height: sizes.icon,
            border: "2px solid currentColor",
            borderRightColor: "transparent",
            borderRadius: 999,
            animation: "spin 0.7s linear infinite",
          }}
        />
      ) : (
        leading && <Icon name={leading} size={sizes.icon} strokeWidth={heavy ? 2.25 : 1.75} />
      )}
      {children}
      {trailing && !loading && <Icon name={trailing} size={sizes.icon} strokeWidth={heavy ? 2.25 : 1.75} />}
    </button>
  );
}
