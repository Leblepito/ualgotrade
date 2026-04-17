"use client";

import { useEffect, useRef, useState } from "react";

interface DrawdownGaugeProps {
  /** Current drawdown percentage (0-100, typically 0-15) */
  drawdown: number;
  /** Kill switch threshold (default 15) */
  killSwitch?: number;
  /** Diameter in px */
  size?: number;
  className?: string;
}

function getColor(pct: number, killSwitch: number): string {
  const ratio = pct / killSwitch;
  if (ratio < 0.33) return "#00ff88"; // emerald — safe
  if (ratio < 0.66) return "#ffaa00"; // amber — caution
  return "#ff3366"; // rose — danger
}

function getLabel(pct: number, killSwitch: number): string {
  const ratio = pct / killSwitch;
  if (ratio < 0.33) return "Low Risk";
  if (ratio < 0.66) return "Moderate";
  return "High Risk";
}

/**
 * DrawdownGauge — radial SVG arc showing drawdown level.
 * 0% = safe (emerald), kill switch = danger (rose).
 * Animates on mount and re-animates when drawdown changes.
 */
export function DrawdownGauge({
  drawdown,
  killSwitch = 15,
  size = 120,
  className = "",
}: DrawdownGaugeProps) {
  const [animatedValue, setAnimatedValue] = useState(0);
  const prevPct = useRef<number | null>(null);
  const gaugeRef = useRef<SVGSVGElement>(null);

  const clamped = Math.min(Math.max(drawdown, 0), killSwitch);
  const pct = (clamped / killSwitch) * 100;
  const color = getColor(clamped, killSwitch);
  const label = getLabel(clamped, killSwitch);

  // Animate when pct changes (live updates)
  useEffect(() => {
    if (prevPct.current === pct) return;
    const fromValue = prevPct.current ?? 0;
    prevPct.current = pct;

    const start = performance.now();
    const duration = 800;

    function animate(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValue(fromValue + (pct - fromValue) * eased);
      if (progress < 1) requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
  }, [pct]);

  const center = size / 2;
  const strokeWidth = 8;
  const radius = center - strokeWidth;

  const trackD = describeArc(center, center, radius, 180, 360);
  const fillD = describeArc(center, center, radius, 180, 180 + (animatedValue / 100) * 180);

  return (
    <div
      className={`inline-flex flex-col items-center gap-1 max-w-[200px] mx-auto sm:max-w-none ${className}`}
      role="meter"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={killSwitch}
      aria-label={`Drawdown risk: ${clamped.toFixed(1)}% of ${killSwitch}% kill switch threshold — ${label}`}
    >
      <svg
        ref={gaugeRef}
        width={size}
        height={size / 2 + strokeWidth}
        viewBox={`0 0 ${size} ${size / 2 + strokeWidth}`}
        aria-hidden="true"
      >
        {/* Track */}
        <path
          d={trackD}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        {/* Fill */}
        <path
          d={fillD}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px ${color}40)` }}
        />
        {/* Center text */}
        <text
          x={center}
          y={size / 2 - 4}
          textAnchor="middle"
          className="font-mono-nums"
          style={{ fontSize: size * 0.18, fontWeight: 700, fill: color }}
          aria-hidden="true"
        >
          {clamped.toFixed(1)}%
        </text>
      </svg>
      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color }}>
        {label}
      </span>
      <span className="text-[9px] text-slate-500">
        Kill Switch: {killSwitch}%
      </span>
    </div>
  );
}

/** Describe an SVG arc from startDeg to endDeg. */
function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}
