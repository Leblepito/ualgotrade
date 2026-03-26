"use client";

import { useState } from "react";
import { DollarSign, TrendingUp } from "lucide-react";

interface MonthData {
  month: string;
  revenue: number;
  mrr: number;
}

interface RevenueChartProps {
  data: MonthData[];
  title?: string;
}

const MOCK_DATA: MonthData[] = [
  { month: "Apr", revenue: 4200, mrr: 3800 },
  { month: "May", revenue: 5100, mrr: 4300 },
  { month: "Jun", revenue: 4800, mrr: 4600 },
  { month: "Jul", revenue: 6200, mrr: 5100 },
  { month: "Aug", revenue: 7500, mrr: 5800 },
  { month: "Sep", revenue: 6900, mrr: 6200 },
  { month: "Oct", revenue: 8400, mrr: 6800 },
  { month: "Nov", revenue: 9200, mrr: 7400 },
  { month: "Dec", revenue: 8800, mrr: 7900 },
  { month: "Jan", revenue: 10500, mrr: 8600 },
  { month: "Feb", revenue: 11800, mrr: 9400 },
  { month: "Mar", revenue: 13420, mrr: 10200 },
];

export function RevenueChart({ data, title = "Monthly Revenue" }: RevenueChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const months = data.length > 0 ? data : MOCK_DATA;

  const maxRevenue = Math.max(...months.map(m => m.revenue));
  const totalRevenue = months.reduce((s, m) => s + m.revenue, 0);
  const avgRevenue = Math.round(totalRevenue / months.length);

  const svgW = 600, svgH = 240, padL = 50, padR = 20, padT = 20, padB = 40;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;
  const barW = chartW / months.length;
  const barGap = barW * 0.25;

  // MRR trend line points
  const maxMrr = Math.max(...months.map(m => m.mrr));
  const mrrScale = maxMrr > 0 ? chartH / (maxMrr * 1.15) : 1;
  const mrrPoints = months.map((m, i) => {
    const x = padL + i * barW + barW / 2;
    const y = padT + chartH - m.mrr * mrrScale;
    return `${x},${y}`;
  }).join(" ");

  // Y-axis ticks
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(pct => ({
    y: padT + chartH * (1 - pct),
    label: `$${((maxRevenue * 1.1 * pct) / 1000).toFixed(0)}k`,
  }));

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-[#00ff88]/60" />
          <h3 className="text-sm font-bold text-white">{title}</h3>
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="text-slate-400">Total: <span className="text-white font-bold tabular-nums">${(totalRevenue / 1000).toFixed(1)}k</span></span>
          <span className="text-slate-400">Avg: <span className="text-white font-bold tabular-nums">${(avgRevenue / 1000).toFixed(1)}k</span></span>
        </div>
      </div>

      {/* Chart */}
      <div className="p-4 overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full" style={{ minWidth: 400, height: 240 }}>
          {/* Grid lines */}
          {yTicks.map((tick, i) => (
            <g key={i}>
              <line x1={padL} y1={tick.y} x2={svgW - padR} y2={tick.y} stroke="rgba(255,255,255,0.04)" strokeDasharray="4 4" />
              <text x={padL - 8} y={tick.y + 4} textAnchor="end" fill="rgba(255,255,255,0.2)" fontSize={9} fontFamily="monospace">{tick.label}</text>
            </g>
          ))}

          {/* Bars */}
          {months.map((m, i) => {
            const barHeight = (m.revenue / (maxRevenue * 1.1)) * chartH;
            const x = padL + i * barW + barGap / 2;
            const y = padT + chartH - barHeight;
            const isHov = hovered === i;

            return (
              <g key={i} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)} className="cursor-pointer">
                {/* Bar */}
                <rect x={x} y={y} width={barW - barGap} height={barHeight} rx={3}
                  fill={isHov ? "#00f0ff" : "rgba(0,240,255,0.35)"}
                  className="transition-all duration-200"
                />

                {/* Month label */}
                <text x={x + (barW - barGap) / 2} y={svgH - padB + 16} textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize={10}>
                  {m.month}
                </text>

                {/* Tooltip */}
                {isHov && (
                  <g>
                    <rect x={x + (barW - barGap) / 2 - 40} y={y - 38} width={80} height={30} rx={6} fill="rgba(0,0,0,0.9)" stroke="rgba(0,240,255,0.3)" strokeWidth={1} />
                    <text x={x + (barW - barGap) / 2} y={y - 20} textAnchor="middle" fill="#00f0ff" fontSize={11} fontWeight="bold" fontFamily="monospace">
                      ${m.revenue.toLocaleString()}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* MRR trend line */}
          <polyline points={mrrPoints} fill="none" stroke="#ffaa00" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="6 3" />
          {months.map((m, i) => {
            const x = padL + i * barW + barW / 2;
            const y = padT + chartH - m.mrr * mrrScale;
            return <circle key={i} cx={x} cy={y} r={2.5} fill="#ffaa00" opacity={hovered === i ? 1 : 0.5} />;
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 px-5 pb-4 text-[10px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-[#00f0ff]/40" /> Revenue
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-[#ffaa00] rounded-full" style={{ width: 12 }} /> MRR Trend
        </span>
      </div>
    </div>
  );
}

export function MockRevenueChart() {
  return <RevenueChart data={MOCK_DATA} />;
}
