"use client";

import { useId } from "react";

interface MiniLineChartProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  strokeWidth?: number;
  showArea?: boolean;
  className?: string;
}

export function MiniLineChart({
  data,
  width = 200,
  height = 50,
  color,
  strokeWidth = 1.5,
  showArea = true,
  className,
}: MiniLineChartProps) {
  const gradId = useId();

  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const padding = 5;
  const drawHeight = height - padding * 2;

  const points = data
    .map(
      (v, i) =>
        `${(i / (data.length - 1)) * width},${height - padding - ((v - min) / range) * drawHeight}`
    )
    .join(" ");

  const isUp = data[data.length - 1] >= data[0];
  const strokeColor = color ?? (isUp ? "#00ff88" : "#ff3366");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={className ?? "w-full"}
      style={{ height }}
      aria-hidden="true"
    >
      {showArea && (
        <>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.3} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <path
            d={`M0,${height} L${points.split(" ").map((p) => p).join(" L")} L${width},${height} Z`}
            fill={`url(#${gradId})`}
          />
        </>
      )}
      <polyline
        points={points}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
