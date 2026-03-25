"use client";

import { useState, useRef, useEffect } from "react";
import { CalendarDays, TrendingUp, TrendingDown, Minus } from "lucide-react";

// ------------------------------------------------------------------
// Types
// ------------------------------------------------------------------
interface DayData {
  date: string; // "YYYY-MM-DD"
  pnl: number;
}

interface PerformanceHeatmapProps {
  data: DayData[];
  title?: string;
}

// ------------------------------------------------------------------
// Mock data — 365 days with realistic PnL distribution
// ------------------------------------------------------------------
function generateMockData(): DayData[] {
  const result: DayData[] = [];
  const start = new Date("2024-01-01");

  for (let i = 0; i < 365; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);

    // ~15% zero (weekend or no-trade day)
    const roll = Math.random();
    let pnl = 0;

    if (roll < 0.85) {
      // Skew slightly positive; use normal-ish distribution
      const base = (Math.random() - 0.46) * 800;
      // Occasional outlier big win (top 5%)
      const isBigWin = Math.random() < 0.05;
      // Occasional big loss (3%)
      const isBigLoss = Math.random() < 0.03;
      pnl = isBigWin
        ? +(1200 + Math.random() * 1800).toFixed(0)
        : isBigLoss
          ? -(900 + Math.random() * 1400).toFixed(0)
          : +base.toFixed(0);
    }

    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    result.push({ date: `${yyyy}-${mm}-${dd}`, pnl });
  }

  return result;
}

export const MOCK_HEATMAP_DATA: DayData[] = generateMockData();

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const DAY_LABELS = ["M", "", "W", "", "F", "", ""];

/** Returns ISO week's Monday date for a given date */
function startOfWeek(d: Date): Date {
  const day = d.getDay(); // 0=Sun
  const diff = day === 0 ? -6 : 1 - day;
  const m = new Date(d);
  m.setDate(d.getDate() + diff);
  return m;
}

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatUSD(n: number, compact = false): string {
  if (n === 0) return "$0";
  const sign = n > 0 ? "+" : "-";
  const abs = Math.abs(n);
  if (compact && abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
  return `${sign}$${abs.toLocaleString()}`;
}

/** Build a 52-week x 7-day grid anchored on the first Monday on or before data[0] */
function buildGrid(data: DayData[]): {
  weeks: (DayData | null)[][];
  pnlMap: Map<string, number>;
  monthCols: { label: string; col: number }[];
} {
  const pnlMap = new Map<string, number>(data.map((d) => [d.date, d.pnl]));

  // Anchor: first Monday on or before data[0]
  const firstDataDate = new Date(data[0].date + "T00:00:00");
  const anchor = startOfWeek(firstDataDate);

  const weeks: (DayData | null)[][] = [];
  const monthCols: { label: string; col: number }[] = [];
  let lastMonth = -1;

  for (let w = 0; w < 53; w++) {
    const week: (DayData | null)[] = [];
    for (let day = 0; day < 7; day++) {
      const d = new Date(anchor);
      d.setDate(anchor.getDate() + w * 7 + day);
      const key = toDateKey(d);
      if (pnlMap.has(key)) {
        week.push({ date: key, pnl: pnlMap.get(key)! });
      } else {
        week.push(null);
      }
      // Track first week index where a new month starts
      if (day === 0 && d.getMonth() !== lastMonth) {
        lastMonth = d.getMonth();
        monthCols.push({ label: MONTHS[d.getMonth()], col: w });
      }
    }
    weeks.push(week);
  }

  return { weeks, pnlMap, monthCols };
}

/** Determine cell color based on PnL and thresholds */
function cellColor(
  pnl: number,
  strongPosThreshold: number,
  strongNegThreshold: number
): string {
  if (pnl === 0) return "rgba(255,255,255,0.06)";
  if (pnl > 0) {
    return pnl >= strongPosThreshold
      ? "#00ff88"
      : "rgba(0,255,136,0.32)";
  }
  return Math.abs(pnl) >= Math.abs(strongNegThreshold)
    ? "#ff3366"
    : "rgba(255,51,102,0.32)";
}

// ------------------------------------------------------------------
// Tooltip
// ------------------------------------------------------------------
interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  date: string;
  pnl: number;
}

// ------------------------------------------------------------------
// Main component
// ------------------------------------------------------------------
export function PerformanceHeatmap({
  data = MOCK_HEATMAP_DATA,
  title = "Daily PnL Heatmap",
}: PerformanceHeatmapProps) {
  const [tooltip, setTooltip] = useState<TooltipState>({
    visible: false,
    x: 0,
    y: 0,
    date: "",
    pnl: 0,
  });
  const containerRef = useRef<HTMLDivElement>(null);

  const { weeks, monthCols } = buildGrid(data);

  // Compute thresholds: top 20% / bottom 20%
  const nonZero = data.filter((d) => d.pnl !== 0).map((d) => d.pnl);
  const sorted = [...nonZero].sort((a, b) => a - b);
  const p80 = sorted[Math.floor(sorted.length * 0.8)] ?? 200;
  const p20 = sorted[Math.floor(sorted.length * 0.2)] ?? -200;

  // Summary stats
  const allPnls = data.map((d) => d.pnl);
  const tradedDays = data.filter((d) => d.pnl !== 0);
  const profitDays = tradedDays.filter((d) => d.pnl > 0).length;
  const totalPnl = allPnls.reduce((a, b) => a + b, 0);
  const avgDaily =
    tradedDays.length > 0 ? totalPnl / tradedDays.length : 0;
  const bestDay = Math.max(...allPnls);
  const worstDay = Math.min(...allPnls);

  const CELL = 13; // px
  const GAP = 2; // px
  const DAY_LABEL_W = 18; // px

  function handleCellHover(
    e: React.MouseEvent<SVGRectElement>,
    date: string,
    pnl: number
  ) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setTooltip({
      visible: true,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      date,
      pnl,
    });
  }

  function handleCellLeave() {
    setTooltip((t) => ({ ...t, visible: false }));
  }

  // SVG dimensions
  const svgW = weeks.length * (CELL + GAP) + DAY_LABEL_W;
  const svgH = 7 * (CELL + GAP) + 20; // +20 for month labels at top

  return (
    <div
      ref={containerRef}
      className="relative rounded-xl bg-white/[0.03] border border-white/[0.06] p-5 w-full"
    >
      {/* ── Title ── */}
      <div className="flex items-center gap-2 mb-4">
        <CalendarDays size={16} className="text-[#00f0ff]" />
        <span className="text-white font-semibold text-base">{title}</span>
      </div>

      {/* ── Summary stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
        <StatChip
          label="Total Days"
          value={String(data.length)}
          icon={<Minus size={12} className="text-slate-400" />}
          color="text-white"
        />
        <StatChip
          label="Profitable Days"
          value={`${profitDays} / ${tradedDays.length}`}
          icon={<TrendingUp size={12} className="text-[#00ff88]" />}
          color="text-[#00ff88]"
        />
        <StatChip
          label="Avg Daily PnL"
          value={formatUSD(Math.round(avgDaily), true)}
          icon={
            avgDaily >= 0 ? (
              <TrendingUp size={12} className="text-[#00ff88]" />
            ) : (
              <TrendingDown size={12} className="text-[#ff3366]" />
            )
          }
          color={avgDaily >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}
        />
        <StatChip
          label="Best Day"
          value={formatUSD(bestDay, true)}
          icon={<TrendingUp size={12} className="text-[#00ff88]" />}
          color="text-[#00ff88]"
        />
        <StatChip
          label="Worst Day"
          value={formatUSD(worstDay, true)}
          icon={<TrendingDown size={12} className="text-[#ff3366]" />}
          color="text-[#ff3366]"
        />
      </div>

      {/* ── Grid — horizontal scroll on mobile ── */}
      <div className="overflow-x-auto pb-2">
        <svg
          width={svgW}
          height={svgH}
          style={{ display: "block", minWidth: svgW }}
        >
          {/* Month labels */}
          {monthCols.map(({ label, col }) => (
            <text
              key={`m-${col}-${label}`}
              x={DAY_LABEL_W + col * (CELL + GAP)}
              y={12}
              fontSize="10"
              fill="#64748b"
            >
              {label}
            </text>
          ))}

          {/* Day-of-week labels (M W F) — sticky left */}
          {DAY_LABELS.map((lbl, row) => (
            <text
              key={`dl-${row}`}
              x={0}
              y={20 + row * (CELL + GAP) + CELL / 2 + 3}
              fontSize="9"
              fill="#64748b"
            >
              {lbl}
            </text>
          ))}

          {/* Cells */}
          {weeks.map((week, col) =>
            week.map((day, row) => {
              if (!day) {
                return (
                  <rect
                    key={`e-${col}-${row}`}
                    x={DAY_LABEL_W + col * (CELL + GAP)}
                    y={20 + row * (CELL + GAP)}
                    width={CELL}
                    height={CELL}
                    rx="2"
                    fill="rgba(255,255,255,0.04)"
                  />
                );
              }
              const bg = cellColor(day.pnl, p80, p20);
              return (
                <rect
                  key={`c-${col}-${row}`}
                  x={DAY_LABEL_W + col * (CELL + GAP)}
                  y={20 + row * (CELL + GAP)}
                  width={CELL}
                  height={CELL}
                  rx="2"
                  fill={bg}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={(e) => handleCellHover(e, day.date, day.pnl)}
                  onMouseLeave={handleCellLeave}
                />
              );
            })
          )}
        </svg>
      </div>

      {/* ── Legend ── */}
      <div className="flex items-center gap-3 mt-4 flex-wrap">
        <span className="text-[11px] text-slate-500">Less</span>
        <div className="flex items-center gap-1">
          {[
            "#ff3366",
            "rgba(255,51,102,0.32)",
            "rgba(255,255,255,0.06)",
            "rgba(0,255,136,0.32)",
            "#00ff88",
          ].map((c, i) => (
            <div
              key={i}
              className="w-3 h-3 rounded-sm"
              style={{ background: c }}
            />
          ))}
        </div>
        <span className="text-[11px] text-slate-500">More</span>
        <span className="text-[11px] text-slate-600 ml-2">
          {formatUSD(Math.round(p20), true)} → 0 → {formatUSD(Math.round(p80), true)}
        </span>
      </div>

      {/* ── Tooltip ── */}
      {tooltip.visible && (
        <div
          className="pointer-events-none absolute z-20 px-3 py-2 rounded-lg bg-slate-900 border border-white/[0.10] shadow-lg text-sm"
          style={{
            left: tooltip.x + 12,
            top: tooltip.y - 44,
            transform: tooltip.x > 400 ? "translateX(-110%)" : undefined,
          }}
        >
          <div className="text-slate-400 text-[11px] mb-0.5">{tooltip.date}</div>
          <div className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm"
              style={{
                background:
                  tooltip.pnl === 0
                    ? "rgba(255,255,255,0.06)"
                    : tooltip.pnl > 0
                      ? "#00ff88"
                      : "#ff3366",
              }}
            />
            <span
              className={`font-semibold ${tooltip.pnl > 0 ? "text-[#00ff88]" : tooltip.pnl < 0 ? "text-[#ff3366]" : "text-slate-400"}`}
            >
              {tooltip.pnl === 0 ? "No trade" : formatUSD(tooltip.pnl)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Stat chip sub-component
// ------------------------------------------------------------------
function StatChip({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="flex flex-col gap-0.5 bg-white/[0.02] border border-white/[0.05] rounded-xl px-3 py-2">
      <div className="flex items-center gap-1 text-[11px] text-slate-500">
        {icon}
        {label}
      </div>
      <span className={`text-sm font-bold ${color}`}>{value}</span>
    </div>
  );
}
