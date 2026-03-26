"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const STAT_LABELS = ["STR", "DEF", "AGI", "WIS", "CHA", "CRIT", "HP", "STA"] as const;
const NUM_AXES = STAT_LABELS.length;
const MAX_VALUE = 30;
const ANGLE_STEP = (2 * Math.PI) / NUM_AXES;
const GRID_LEVELS = [0.33, 0.66, 1.0];

interface StatRadarChartProps {
  baseStats: Record<string, number>;
  equipBonus: Record<string, number>;
  buffBonus?: Record<string, number>;
  size?: number;
}

/** Calculate polygon points for a set of values mapped to radar axes. */
export function calculatePolygonPoints(
  values: number[],
  cx: number,
  cy: number,
  radius: number,
  maxValue: number,
): string {
  return values
    .map((v, i) => {
      const angle = i * ANGLE_STEP - Math.PI / 2; // start from top
      const r = (Math.min(v, maxValue) / maxValue) * radius;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      return `${x},${y}`;
    })
    .join(" ");
}

function getVertexPosition(
  index: number,
  cx: number,
  cy: number,
  radius: number,
): { x: number; y: number } {
  const angle = index * ANGLE_STEP - Math.PI / 2;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

export function StatRadarChart({
  baseStats,
  equipBonus,
  buffBonus,
  size = 300,
}: StatRadarChartProps) {
  const [scale, setScale] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.38;
  const labelRadius = radius + 18;

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setScale(1);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const statArrays = useMemo(() => {
    const base = STAT_LABELS.map((s) => baseStats[s] ?? 0);
    const baseEquip = STAT_LABELS.map(
      (s) => (baseStats[s] ?? 0) + (equipBonus[s] ?? 0),
    );
    const baseEquipBuff = buffBonus
      ? STAT_LABELS.map(
          (s) =>
            (baseStats[s] ?? 0) +
            (equipBonus[s] ?? 0) +
            (buffBonus[s] ?? 0),
        )
      : null;
    return { base, baseEquip, baseEquipBuff };
  }, [baseStats, equipBonus, buffBonus]);

  const gridOctagons = useMemo(
    () =>
      GRID_LEVELS.map((level) => {
        const points = Array.from({ length: NUM_AXES }, (_, i) => {
          const angle = i * ANGLE_STEP - Math.PI / 2;
          const r = radius * level;
          return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
        }).join(" ");
        return points;
      }),
    [cx, cy, radius],
  );

  const axisLines = useMemo(
    () =>
      Array.from({ length: NUM_AXES }, (_, i) => {
        const pos = getVertexPosition(i, cx, cy, radius);
        return { x2: pos.x, y2: pos.y };
      }),
    [cx, cy, radius],
  );

  const labelPositions = useMemo(
    () =>
      STAT_LABELS.map((_, i) => getVertexPosition(i, cx, cy, labelRadius)),
    [cx, cy, labelRadius],
  );

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let closest = -1;
    let minDist = 30; // pixel threshold
    for (let i = 0; i < NUM_AXES; i++) {
      const pos = getVertexPosition(i, cx, cy, labelRadius);
      const dx = mx - pos.x;
      const dy = my - pos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < minDist) {
        minDist = dist;
        closest = i;
      }
    }
    setHoveredIndex(closest >= 0 ? closest : null);
  };

  const handleMouseLeave = () => setHoveredIndex(null);

  const tooltipContent = useMemo(() => {
    if (hoveredIndex === null) return null;
    const label = STAT_LABELS[hoveredIndex];
    const b = baseStats[label] ?? 0;
    const eq = equipBonus[label] ?? 0;
    const bf = buffBonus?.[label] ?? 0;
    const total = b + eq + bf;
    let text = `${label}: ${b} (base)`;
    if (eq > 0) text += ` + ${eq} (equip)`;
    if (bf > 0) text += ` + ${bf} (buff)`;
    text += ` = ${total}`;
    return text;
  }, [hoveredIndex, baseStats, equipBonus, buffBonus]);

  const tooltipPos = useMemo(() => {
    if (hoveredIndex === null) return { x: 0, y: 0 };
    return getVertexPosition(hoveredIndex, cx, cy, labelRadius + 10);
  }, [hoveredIndex, cx, cy, labelRadius]);

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="select-none"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Grid octagons */}
      {gridOctagons.map((pts, i) => (
        <polygon
          key={`grid-${i}`}
          points={pts}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={0.5}
        />
      ))}

      {/* Axis lines */}
      {axisLines.map((line, i) => (
        <line
          key={`axis-${i}`}
          x1={cx}
          y1={cy}
          x2={line.x2}
          y2={line.y2}
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={0.5}
        />
      ))}

      {/* Data polygons with mount animation */}
      <g
        style={{
          transform: `scale(${scale})`,
          transformOrigin: `${cx}px ${cy}px`,
          transition: "transform 300ms ease-out",
        }}
      >
        {/* Layer 3: Base + equip + buff (bottom layer, drawn first) */}
        {statArrays.baseEquipBuff && (
          <polygon
            points={calculatePolygonPoints(
              statArrays.baseEquipBuff,
              cx,
              cy,
              radius,
              MAX_VALUE,
            )}
            fill="rgba(255,215,0,0.08)"
            stroke="#FFD700"
            strokeWidth={1}
          />
        )}

        {/* Layer 2: Base + equip */}
        <polygon
          points={calculatePolygonPoints(
            statArrays.baseEquip,
            cx,
            cy,
            radius,
            MAX_VALUE,
          )}
          fill="rgba(0,255,136,0.1)"
          stroke="#00ff88"
          strokeWidth={1.5}
        />

        {/* Layer 1: Base stats (top layer) */}
        <polygon
          points={calculatePolygonPoints(
            statArrays.base,
            cx,
            cy,
            radius,
            MAX_VALUE,
          )}
          fill="rgba(0,240,255,0.15)"
          stroke="#00f0ff"
          strokeWidth={2}
        />
      </g>

      {/* Labels */}
      {STAT_LABELS.map((label, i) => {
        const pos = labelPositions[i];
        const b = baseStats[label] ?? 0;
        const eq = equipBonus[label] ?? 0;
        const bf = buffBonus?.[label] ?? 0;
        const total = b + eq + bf;
        return (
          <g key={`label-${label}`}>
            <text
              x={pos.x}
              y={pos.y - 5}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="white"
              fontSize={10}
              fontWeight={600}
            >
              {label}
            </text>
            <text
              x={pos.x}
              y={pos.y + 8}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#00f0ff"
              fontSize={10}
            >
              {total}
            </text>
          </g>
        );
      })}

      {/* Tooltip */}
      {hoveredIndex !== null && tooltipContent && (
        <g>
          <rect
            x={tooltipPos.x - tooltipContent.length * 3.2}
            y={tooltipPos.y - 24}
            width={tooltipContent.length * 6.4}
            height={18}
            rx={4}
            fill="rgba(0,0,0,0.85)"
            stroke="rgba(255,255,255,0.15)"
            strokeWidth={0.5}
          />
          <text
            x={tooltipPos.x}
            y={tooltipPos.y - 13}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="white"
            fontSize={9}
            fontFamily="monospace"
          >
            {tooltipContent}
          </text>
        </g>
      )}
    </svg>
  );
}
