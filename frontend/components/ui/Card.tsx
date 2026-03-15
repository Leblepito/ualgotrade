"use client";

import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type CardVariant = "panel" | "interactive" | "subtle";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
}

const variantStyles: Record<CardVariant, string> = {
  panel: "glass-panel rounded-2xl",
  interactive:
    "glass-card rounded-2xl cursor-pointer hover:scale-[1.01]",
  subtle:
    "rounded-2xl border border-[var(--u2-border-default)] bg-[var(--u2-surface-overlay)] hover:bg-[var(--u2-surface-hover)] transition-all duration-300",
};

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ variant = "panel", className, children, ...props }, ref) => (
    <div ref={ref} className={cn(variantStyles[variant], className)} {...props}>
      {children}
    </div>
  ),
);
Card.displayName = "Card";

// ── Sub-components ──────────────────────────────────────
interface SlotProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function CardHeader({ className, children, ...props }: SlotProps) {
  return (
    <div className={cn("px-5 pt-5 pb-3", className)} {...props}>
      {children}
    </div>
  );
}

export function CardBody({ className, children, ...props }: SlotProps) {
  return (
    <div className={cn("px-5 py-3", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: SlotProps) {
  return (
    <div className={cn("px-5 pt-3 pb-5 border-t border-[var(--u2-border-subtle)]", className)} {...props}>
      {children}
    </div>
  );
}
