"use client";

import React from "react";

/* ------------------------------------------------------------------ */
/*  Reusable Skeleton Loader Components                                 */
/* ------------------------------------------------------------------ */

export function SkeletonPulse({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg ${className}`}
      style={{ background: "var(--u2-surface-hover, rgba(255,255,255,0.02))" }}
    />
  );
}

export function SkeletonText({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div className={`space-y-2.5 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonPulse
          key={i}
          className={`h-3.5 ${i === lines - 1 ? "w-2/3" : "w-full"}`}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`rounded-2xl p-5 space-y-4 ${className}`}
      style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
    >
      <SkeletonPulse className="h-10 w-10 rounded-lg" />
      <SkeletonPulse className="h-5 w-1/2" />
      <SkeletonText lines={2} />
    </div>
  );
}

export function SkeletonChart({ className = "" }: { className?: string }) {
  return (
    <div
      className={`rounded-2xl p-4 ${className}`}
      style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
    >
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4">
        <SkeletonPulse className="h-8 w-24 rounded-lg" />
        <SkeletonPulse className="h-8 w-20 rounded-lg" />
        <div className="flex-1" />
        <SkeletonPulse className="h-8 w-32 rounded-lg" />
      </div>
      {/* Chart area */}
      <SkeletonPulse className="h-[300px] w-full rounded-lg" />
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4, className = "" }: { rows?: number; cols?: number; className?: string }) {
  return (
    <div
      className={`rounded-2xl overflow-hidden ${className}`}
      style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
    >
      {/* Header */}
      <div className="flex gap-4 px-4 py-3" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonPulse key={i} className="h-4 flex-1 max-w-[120px]" />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 px-4 py-3" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          {Array.from({ length: cols }).map((_, c) => (
            <SkeletonPulse key={c} className="h-4 flex-1 max-w-[120px]" />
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
        <SkeletonPulse className="h-8 w-64" />
        <SkeletonPulse className="h-4 w-96" />
      </div>
      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg p-4 space-y-2"
            style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
          >
            <SkeletonPulse className="h-3 w-16" />
            <SkeletonPulse className="h-7 w-24" />
          </div>
        ))}
      </div>
      {/* Chart */}
      <SkeletonChart />
    </div>
  );
}
