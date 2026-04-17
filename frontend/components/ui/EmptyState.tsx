"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Inbox } from "lucide-react";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-12 px-6 text-center", className)}>
      <div className="w-12 h-12 rounded-lg bg-white/[0.02] border border-[var(--u2-border-subtle)] flex items-center justify-center mb-4">
        {icon || <Inbox className="w-6 h-6 text-[var(--u2-text-muted)]" />}
      </div>
      <h3 className="text-base font-semibold text-[var(--u2-text-primary)] mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-[var(--u2-text-muted)] max-w-xs mb-4">{description}</p>
      )}
      {action}
    </div>
  );
}
