"use client";

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ */
/*  Composite Skeleton Loader Patterns (uses shadcn Skeleton base)      */
/* ------------------------------------------------------------------ */

export function SkeletonPulse({ className = "" }: { className?: string }) {
  return <Skeleton className={cn("rounded-lg", className)} />;
}

export function SkeletonText({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn("h-3.5 rounded-lg", i === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={cn("rounded-2xl p-5 space-y-4", className)}
      style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
    >
      <Skeleton className="h-10 w-10 rounded-lg" />
      <Skeleton className="h-5 w-1/2 rounded-lg" />
      <SkeletonText lines={2} />
    </div>
  );
}

export function SkeletonChart({ className = "" }: { className?: string }) {
  return (
    <div
      className={cn("rounded-2xl p-4", className)}
      style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
    >
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4">
        <Skeleton className="h-8 w-24 rounded-lg" />
        <Skeleton className="h-8 w-20 rounded-lg" />
        <div className="flex-1" />
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>
      {/* Chart area */}
      <Skeleton className="h-[300px] w-full rounded-lg" />
    </div>
  );
}

export function SkeletonTable({
  rows = 5,
  cols = 4,
  className = "",
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("rounded-2xl overflow-hidden", className)}
      style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
    >
      {/* Header */}
      <div className="flex gap-4 px-4 py-3" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-4 flex-1 max-w-[120px] rounded-lg" />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 px-4 py-3" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-4 flex-1 max-w-[120px] rounded-lg" />
          ))}
        </div>
      ))}
    </div>
  );
}

/* Full-page skeleton for loading states */
export function PageSkeleton() {
  return (
    <div className="min-h-screen p-6 space-y-6 animate-fade-in">
      {/* Page title */}
      <div className="space-y-2">
        <Skeleton className="h-8 w-64 rounded-lg" />
        <Skeleton className="h-4 w-96 rounded-lg" />
      </div>
      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg p-4 space-y-2"
            style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
          >
            <Skeleton className="h-3 w-16 rounded-lg" />
            <Skeleton className="h-7 w-24 rounded-lg" />
          </div>
        ))}
      </div>
      {/* Chart */}
      <SkeletonChart />
    </div>
  );
}
