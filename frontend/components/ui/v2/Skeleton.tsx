import type { CSSProperties } from "react";

export interface SkeletonProps {
  w?: number | string;
  h?: number | string;
  r?: number | string;
  style?: CSSProperties;
}

export function Skeleton({ w = "100%", h = 14, r = 4, style }: SkeletonProps) {
  return (
    <div
      className="skeleton-shimmer"
      style={{ width: w, height: h, borderRadius: r, ...style }}
    />
  );
}
