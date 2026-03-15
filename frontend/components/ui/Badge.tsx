"use client";

import { cn } from "@/lib/cn";
import type { HTMLAttributes } from "react";

export type BadgeVariant = "success" | "danger" | "warning" | "info" | "neutral" | "accent";
export type BadgeSize = "sm" | "md";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  success: "bg-[#00ff88]/10 text-[#00ff88] border-[#00ff88]/20",
  danger: "bg-[#ff3366]/10 text-[#ff3366] border-[#ff3366]/20",
  warning: "bg-[#ffaa00]/10 text-[#ffaa00] border-[#ffaa00]/20",
  info: "bg-[#00f0ff]/10 text-[#00f0ff] border-[#00f0ff]/20",
  neutral: "bg-[var(--u2-surface-overlay)] text-[var(--u2-text-secondary)] border-[var(--u2-border-default)]",
  accent: "bg-violet-500/10 text-violet-400 border-violet-500/20",
};

const dotColors: Record<BadgeVariant, string> = {
  success: "bg-[#00ff88]",
  danger: "bg-[#ff3366]",
  warning: "bg-[#ffaa00]",
  info: "bg-[#00f0ff]",
  neutral: "bg-slate-400",
  accent: "bg-violet-400",
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "px-1.5 py-0.5 text-[10px]",
  md: "px-2 py-1 text-xs",
};

export function Badge({ variant = "neutral", size = "md", dot, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-medium rounded-full border",
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    >
      {dot && <span className={cn("w-1.5 h-1.5 rounded-full", dotColors[variant])} aria-hidden="true" />}
      {children}
    </span>
  );
}
