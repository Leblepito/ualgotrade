"use client";

import { useId } from "react";
import { TrendingUp, BarChart3, ShieldAlert, Activity, Shield } from "lucide-react";
import { calculateRiskScore, getRiskLevel, getRiskColor } from "@/lib/marketplace-metrics";

interface StrategyMetrics {
  name: string;
  symbol: string;
  timeframe: string;
  winRate: number;
  sharpeRatio: number;
  maxDrawdown: number;
  profitFactor: number;
  totalTrades: number;
  netPnl: number;
  equityCurve: number[];
}

interface StrategyCompareTableProps {
  strategies: StrategyMetrics[];
}

const MOCK_STRATEGIES: StrategyMetrics[] = [
  {
    name: "EW-SMC Alpha",
    symbol: "BTCUSDT",
    timeframe: "4h",
    winRate: 73.2,
    sharpeRatio: 2.41,
    maxDrawdown: 8.3,
    profitFactor: 2.87,
    totalTrades: 156,
    netPnl: 12847,
    equityCurve: [100, 105, 103, 112, 118, 115, 124, 130, 128, 135, 142, 138, 145, 152, 148, 155, 162, 168, 165, 172],
  },
  {
    name: "Momentum Scalper",
    symbol: "ETHUSDT",
    timeframe: "15m",
    winRate: 68.5,
    sharpeRatio: 1.92,
    maxDrawdown: 12.1,
    profitFactor: 2.14,
    totalTrades: 432,
    netPnl: 8234,
    equityCurve: [100, 102, 98, 104, 101, 108, 112, 106, 114, 118, 115, 120, 124, 119, 126, 130, 128, 134, 132, 138],
  },
  {
    name: "BB Squeeze Pro",
    symbol: "SOLUSDT",
    timeframe: "1h",
    winRate: 65.8,
    sharpeRatio: 1.68,
    maxDrawdown: 15.4,
    profitFactor: 1.89,
    totalTrades: 287,
    netPnl: 5612,
    equityCurve: [100, 97, 102, 99, 105, 108, 104, 110, 107, 114, 112, 118, 116, 122, 119, 125, 121, 128, 126, 131],
  },
];

function MiniEquityCurve({ data, color }: { data: number[]; color: string }) {
  const gid = useId();
  const w = 160, h = 40;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`).join(" ");
  const area = `M0,${h} L${pts.split(" ").map(p => p).join(" L")} L${w},${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: h }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.25} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function bestIdx(values: number[], mode: "max" | "min"): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) {
    if (mode === "max" ? values[i] > values[best] : values[i] < values[best]) best = i;
  }
  return best;
}

function MetricRow({ label, values, mode, format, icon: Icon }: {
  label: string;
  values: number[];
  mode: "max" | "min";
  format: (v: number) => string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const bi = bestIdx(values, mode);
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `140px repeat(${values.length}, 1fr)` }}>
      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <Icon className="w-3.5 h-3.5 text-slate-400" />
        {label}
      </div>
      {values.map((v, i) => (
        <div key={i} className={`text-sm font-bold tabular-nums text-center ${i === bi ? "text-[#00ff88]" : "text-white"}`}>
          {format(v)}
          {i === bi && <span className="ml-1 text-[9px] text-[#00ff88]/60">BEST</span>}
        </div>
      ))}
    </div>
  );
}

export function StrategyCompareTable({ strategies }: StrategyCompareTableProps) {
  const strats = strategies.length > 0 ? strategies : MOCK_STRATEGIES;
  const cols = strats.length;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden">
      {/* Header */}
      <div className="border-b border-white/[0.06] px-5 py-4">
        <h3 className="text-sm font-bold text-white">Strategy Comparison</h3>
        <p className="text-[11px] text-slate-500 mt-0.5">Side-by-side performance metrics</p>
      </div>

      <div className="p-5 space-y-4 overflow-x-auto">
        {/* Strategy names */}
        <div className="grid gap-3" style={{ gridTemplateColumns: `140px repeat(${cols}, 1fr)` }}>
          <div />
          {strats.map((s, i) => (
            <div key={i} className="text-center">
              <div className="text-sm font-bold text-white">{s.name}</div>
              <div className="flex items-center justify-center gap-1.5 mt-1">
                <span className="text-[10px] text-[#00f0ff] bg-[#00f0ff]/10 px-1.5 py-0.5 rounded">{s.symbol.replace("USDT", "")}</span>
                <span className="text-[10px] text-slate-500 bg-white/[0.04] px-1.5 py-0.5 rounded">{s.timeframe}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Equity curves */}
        <div className="grid gap-3" style={{ gridTemplateColumns: `140px repeat(${cols}, 1fr)` }}>
          <div className="flex items-center text-[11px] text-slate-500">
            <Activity className="w-3.5 h-3.5 text-slate-400 mr-2" />
            Equity Curve
          </div>
          {strats.map((s, i) => {
            const up = s.equityCurve[s.equityCurve.length - 1] >= s.equityCurve[0];
            return (
              <div key={i} className="rounded-lg bg-white/[0.02] border border-white/[0.04] p-2">
                <MiniEquityCurve data={s.equityCurve} color={up ? "#00ff88" : "#ff3366"} />
              </div>
            );
          })}
        </div>

        <div className="border-t border-white/[0.04] pt-4 space-y-3">
          <MetricRow label="Net PnL" values={strats.map(s => s.netPnl)} mode="max" format={v => `$${v.toLocaleString()}`} icon={TrendingUp} />
          <MetricRow label="Win Rate" values={strats.map(s => s.winRate)} mode="max" format={v => `${v.toFixed(1)}%`} icon={BarChart3} />
          <MetricRow label="Sharpe Ratio" values={strats.map(s => s.sharpeRatio)} mode="max" format={v => v.toFixed(2)} icon={Activity} />
          <MetricRow label="Profit Factor" values={strats.map(s => s.profitFactor)} mode="max" format={v => v.toFixed(2)} icon={TrendingUp} />
          <MetricRow label="Max Drawdown" values={strats.map(s => s.maxDrawdown)} mode="min" format={v => `${v.toFixed(1)}%`} icon={ShieldAlert} />
          {/* Risk Score Row */}
          <div className="grid gap-3" style={{ gridTemplateColumns: `140px repeat(${cols}, 1fr)` }}>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <Shield className="w-3.5 h-3.5 text-slate-400" />
              Risk Score
            </div>
            {strats.map((s, i) => {
              const score = calculateRiskScore({
                worstDrawdown: s.maxDrawdown,
                sharpeRatio: s.sharpeRatio,
                winRate: s.winRate,
              });
              if (score == null) return <div key={i} className="text-sm text-center text-slate-600">—</div>;
              const level = getRiskLevel(score);
              const color = getRiskColor(level);
              const isBest = strats.every((other, j) => {
                if (j === i) return true;
                const otherScore = calculateRiskScore({ worstDrawdown: other.maxDrawdown, sharpeRatio: other.sharpeRatio, winRate: other.winRate });
                return otherScore == null || score <= otherScore;
              });
              return (
                <div key={i} className="flex items-center justify-center gap-1.5 text-sm font-bold tabular-nums">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                  <span style={{ color }}>{score}/10</span>
                  {isBest && <span className="ml-1 text-[9px] text-[#00ff88]/60">BEST</span>}
                </div>
              );
            })}
          </div>
          <MetricRow label="Total Trades" values={strats.map(s => s.totalTrades)} mode="max" format={v => v.toLocaleString()} icon={BarChart3} />
        </div>
      </div>
    </div>
  );
}

export function MockStrategyCompareTable() {
  return <StrategyCompareTable strategies={MOCK_STRATEGIES} />;
}
