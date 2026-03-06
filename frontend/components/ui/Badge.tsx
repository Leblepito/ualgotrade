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
  success: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  danger: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  warning: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  info: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  neutral: "bg-white/5 text-[var(--u2-text-secondary)] border-[var(--u2-border-default)]",
  accent: "bg-violet-500/10 text-violet-400 border-violet-500/20",
};

const dotColors: Record<BadgeVariant, string> = {
  success: "bg-emerald-400",
  danger: "bg-rose-400",
  warning: "bg-amber-400",
  info: "bg-cyan-400",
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
