"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface AdminKPICardProps {
  title: string;
  value: string;
  previousValue?: string;
  changePercent: number;
  sparklineData: number[];
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  accentColor?: string;
  prefix?: string;
}

function MiniSparkline({ data, color, width = 80, height = 28 }: { data: number[]; color: string; width?: number; height?: number }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - ((v - min) / range) * (height - 4) - 2}`).join(" ");
  const gid = `kpi-${Math.random().toString(36).slice(2, 8)}`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="shrink-0">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.2} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path
        d={`M0,${height} L${pts.split(" ").map(p => p).join(" L")} L${width},${height} Z`}
        fill={`url(#${gid})`}
      />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AdminKPICard({
  title, value, previousValue, changePercent, sparklineData, icon: Icon, accentColor = "#00f0ff",
}: AdminKPICardProps) {
  const isPositive = changePercent > 0;
  const isNeutral = changePercent === 0;
  const trendColor = isPositive ? "#00ff88" : isNeutral ? "#94a3b8" : "#ff3366";
  const TrendIcon = isPositive ? TrendingUp : isNeutral ? Minus : TrendingDown;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 hover:border-white/[0.12] transition-all duration-300 group">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${accentColor}12`, border: `1px solid ${accentColor}20` }}>
            <Icon className="w-4 h-4" style={{ color: accentColor }} />
          </div>
          <span className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">{title}</span>
        </div>
        <MiniSparkline data={sparklineData} color={trendColor} />
      </div>

      {/* Value */}
      <div className="flex items-end justify-between">
        <div>
          <div className="text-2xl font-bold text-white tabular-nums">{value}</div>
          {previousValue && (
            <div className="text-[10px] text-slate-600 mt-0.5">prev: {previousValue}</div>
          )}
        </div>

        {/* Change badge */}
        <div className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold" style={{ backgroundColor: `${trendColor}12`, color: trendColor }}>
          <TrendIcon className="w-3 h-3" />
          {isPositive ? "+" : ""}{changePercent.toFixed(1)}%
        </div>
      </div>
    </div>
  );
}

/* ---- Mock Demo ---- */
import { Users, DollarSign, BarChart3, Zap } from "lucide-react";

const spark1 = [120, 135, 128, 142, 155, 148, 162, 170, 165, 178, 185, 192];
const spark2 = [8200, 9100, 8800, 9500, 10200, 9800, 10800, 11500, 11200, 12100, 12800, 13400];
const spark3 = [68, 70, 69, 72, 71, 73, 72, 74, 73, 75, 74, 76];
const spark4 = [420, 380, 450, 410, 480, 520, 490, 540, 580, 550, 620, 640];

export function MockAdminKPIGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <AdminKPICard title="Total Users" value="12,847" previousValue="11,923" changePercent={7.7} sparklineData={spark1} icon={Users} accentColor="#00f0ff" />
      <AdminKPICard title="Monthly Revenue" value="$13,420" previousValue="$12,180" changePercent={10.2} sparklineData={spark2} icon={DollarSign} accentColor="#00ff88" />
      <AdminKPICard title="Avg Win Rate" value="73.2%" previousValue="72.8%" changePercent={0.5} sparklineData={spark3} icon={BarChart3} accentColor="#ffaa00" />
      <AdminKPICard title="Active Bots" value="642" previousValue="580" changePercent={10.7} sparklineData={spark4} icon={Zap} accentColor="#a855f7" />
    </div>
  );
}
