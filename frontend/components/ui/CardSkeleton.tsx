"use client";

import { Skeleton } from "./skeleton";
import { cn } from "@/lib/cn";
import { tw } from "@/lib/design-tokens";

interface CardSkeletonProps {
  className?: string;
}

export function CardSkeleton({ className }: CardSkeletonProps) {
  return (
    <div className={cn(tw.card, "p-6 space-y-4", className)}>
      <div className="flex justify-between items-center">
        <Skeleton className="h-4 w-1/3 opacity-40" />
        <Skeleton className="h-4 w-12 opacity-30" />
      </div>
      <Skeleton className="h-10 w-2/3 opacity-50" />
      <div className="space-y-2 pt-2">
        <Skeleton className="h-3 w-full opacity-30" />
        <Skeleton className="h-3 w-5/6 opacity-20" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className={cn(tw.card, "overflow-hidden")}>
      <div className="px-5 py-4 border-b border-white/[0.06]">
        <Skeleton className="h-4 w-1/4 opacity-40" />
      </div>
      <div className="p-0">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className={cn(
              "px-5 py-4 flex items-center justify-between border-b border-white/[0.03] last:border-0"
            )}
          >
            <div className="flex items-center gap-3 w-1/3">
              <Skeleton className="h-8 w-8 rounded-full opacity-30" />
              <Skeleton className="h-4 w-full opacity-40" />
            </div>
            <Skeleton className="h-4 w-1/6 opacity-30" />
            <Skeleton className="h-4 w-1/6 opacity-30" />
          </div>
        ))}
      </div>
    </div>
  );
}
