"use client";

import { useState } from "react";
import {
  RotateCcw,
  Rocket,
  TrendingUp,
  TrendingDown,
  Clock,
  BarChart2,
} from "lucide-react";

interface BacktestResultCardProps {
  strategyName: string;
  symbol: string;
  timeframe: string;
  period: string;
  netPnl: number;
  netPnlPercent: number;
  totalTrades: number;
  winRate: number;
  profitFactor: number;
  maxDrawdown: number;
  sharpeRatio: number;
  equityCurve: number[];
  avgWin: number;
  avgLoss: number;
}

// ------------------------------------------------------------------
// Mock default data — profitable BTC scalping backtest
// ------------------------------------------------------------------
const MOCK_EQUITY: number[] = (() => {
  const pts: number[] = [];
  let v = 10000;
  for (let i = 0; i < 50; i++) {
    v += (Math.random() - 0.38) * 420;
    pts.push(Math.max(8000, v));
  }
  // Ensure final value is above start so the curve is clearly profitable
  pts[49] = 22847;
  return pts;
})();

export const MOCK_BACKTEST_PROPS: BacktestResultCardProps = {
  strategyName: "EW+SMC Breakout",
  symbol: "BTCUSDT",
  timeframe: "4h",
  period: "2024-01 → 2024-12",
  netPnl: 12847,
  netPnlPercent: 128.47,
  totalTrades: 184,
  winRate: 63.6,
  profitFactor: 2.41,
  maxDrawdown: 8.3,
  sharpeRatio: 2.18,
  equityCurve: MOCK_EQUITY,
  avgWin: 312,
  avgLoss: 147,
};

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------
function formatUSD(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${n.toFixed(0)}`;
}

function polylinePoints(data: number[], w: number, h: number): string {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  return data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / range) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function areaPath(data: number[], w: number, h: number): string {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `M0,${h} L${pts.join(" L")} L${w},${h} Z`;
}

// ------------------------------------------------------------------
// Win Rate Donut
// ------------------------------------------------------------------
function WinRateDonut({ winRate }: { winRate: number }) {
  const r = 32;
  const cx = 40;
  const cy = 40;
  const circ = 2 * Math.PI * r;
  const filled = (winRate / 100) * circ;

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="80" height="80" viewBox="0 0 80 80">
        {/* Track */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="8"
        />
        {/* Win arc */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#00ff88"
          strokeWidth="8"
          strokeDasharray={`${filled} ${circ - filled}`}
          strokeDashoffset={circ / 4}
          strokeLinecap="round"
        />
        <text
          x={cx}
          y={cy + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="13"
          fontWeight="700"
          fill="#00ff88"
        >
          {winRate.toFixed(1)}%
        </text>
      </svg>
      <span className="text-[11px] text-slate-400">Win Rate</span>
    </div>
  );
}

// ------------------------------------------------------------------
// Equity Curve SVG
// ------------------------------------------------------------------
function EquityCurveSVG({
  data,
  positive,
  period,
}: {
  data: number[];
  positive: boolean;
  period: string;
}) {
  const W = 600;
  const H = 130;
  const color = positive ? "#00f0ff" : "#ff3366";
  const gradId = `ecg-${positive ? "pos" : "neg"}`;
  const [start, end] = period.split(" → ");

  const line = polylinePoints(data, W, H);
  const area = areaPath(data, W, H);

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${W} ${H + 24}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height: "160px" }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.25" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {/* Area fill */}
        <path d={area} fill={`url(#${gradId})`} />
        {/* Line */}
        <polyline
          points={line}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {/* X axis labels */}
        <text x="0" y={H + 18} fontSize="11" fill="#64748b">
          {start}
        </text>
        <text
          x={W}
          y={H + 18}
          fontSize="11"
          fill="#64748b"
          textAnchor="end"
        >
          {end}
        </text>
      </svg>
    </div>
  );
}

// ------------------------------------------------------------------
// Metric cell
// ------------------------------------------------------------------
interface MetricCellProps {
  label: string;
  value: string;
  sentiment?: "good" | "bad" | "neutral";
}

function MetricCell({ label, value, sentiment = "neutral" }: MetricCellProps) {
  const valueColor =
    sentiment === "good"
      ? "text-[#00ff88]"
      : sentiment === "bad"
        ? "text-[#ff3366]"
        : "text-white";

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] text-slate-500 uppercase tracking-wide">
        {label}
      </span>
      <span className={`text-base font-bold ${valueColor}`}>{value}</span>
    </div>
  );
}

// ------------------------------------------------------------------
// Main component
// ------------------------------------------------------------------
export function BacktestResultCard(props: BacktestResultCardProps) {
  const {
    strategyName,
    symbol,
    timeframe,
    period,
    netPnl,
    netPnlPercent,
    totalTrades,
    winRate,
    profitFactor,
    maxDrawdown,
    sharpeRatio,
    equityCurve,
    avgWin,
    avgLoss,
  } = props;

  const [deploying, setDeploying] = useState(false);
  const positive = netPnl >= 0;
  const pnlColor = positive ? "text-[#00ff88]" : "text-[#ff3366]";
  const pnlSign = positive ? "+" : "";
  const winLossRatio = avgLoss !== 0 ? (avgWin / avgLoss).toFixed(2) : "—";

  function handleDeploy() {
    setDeploying(true);
    setTimeout(() => setDeploying(false), 1800);
  }

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden w-full max-w-2xl">
      {/* ── Header ── */}
      <div className="px-5 pt-5 pb-4 flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06]">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <BarChart2 size={16} className="text-[#00f0ff] shrink-0" />
            <span className="text-white font-semibold text-base leading-none">
              {strategyName}
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20">
              {symbol}
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-300 border border-white/[0.08]">
              {timeframe}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-500 text-[12px]">
            <Clock size={12} />
            <span>{period}</span>
          </div>
        </div>

        {/* PnL headline */}
        <div className="text-right">
          <div className={`text-2xl font-black tracking-tight ${pnlColor}`}>
            {pnlSign}
            {formatUSD(netPnl)}
          </div>
          <div className={`text-sm font-semibold ${pnlColor} opacity-80`}>
            {pnlSign}
            {netPnlPercent.toFixed(2)}%
          </div>
          <div className="flex items-center justify-end gap-1 mt-0.5">
            {positive ? (
              <TrendingUp size={13} className="text-[#00ff88]" />
            ) : (
              <TrendingDown size={13} className="text-[#ff3366]" />
            )}
            <span className="text-[11px] text-slate-500">Net PnL</span>
          </div>
        </div>
      </div>

      {/* ── Equity curve ── */}
      <div className="px-5 pt-4 pb-1">
        <EquityCurveSVG
          data={equityCurve}
          positive={positive}
          period={period}
        />
      </div>

      {/* ── Win rate + metrics grid ── */}
      <div className="px-5 pt-3 pb-4 flex flex-wrap gap-6 items-start">
        {/* Donut */}
        <WinRateDonut winRate={winRate} />

        {/* Grid */}
        <div className="grid grid-cols-3 gap-x-8 gap-y-4 flex-1 min-w-[240px]">
          <MetricCell
            label="Total Trades"
            value={String(totalTrades)}
            sentiment="neutral"
          />
          <MetricCell
            label="Win Rate"
            value={`${winRate.toFixed(1)}%`}
            sentiment={winRate >= 55 ? "good" : winRate >= 45 ? "neutral" : "bad"}
          />
          <MetricCell
            label="Profit Factor"
            value={profitFactor.toFixed(2)}
            sentiment={
              profitFactor >= 2 ? "good" : profitFactor >= 1.2 ? "neutral" : "bad"
            }
          />
          <MetricCell
            label="Max Drawdown"
            value={`${maxDrawdown.toFixed(1)}%`}
            sentiment={
              maxDrawdown <= 10 ? "good" : maxDrawdown <= 20 ? "neutral" : "bad"
            }
          />
          <MetricCell
            label="Sharpe Ratio"
            value={sharpeRatio.toFixed(2)}
            sentiment={
              sharpeRatio >= 1.5 ? "good" : sharpeRatio >= 0.8 ? "neutral" : "bad"
            }
          />
          <MetricCell
            label="Avg W / Avg L"
            value={`${winLossRatio}x`}
            sentiment={
              avgWin / (avgLoss || 1) >= 1.5
                ? "good"
                : avgWin / (avgLoss || 1) >= 1
                  ? "neutral"
                  : "bad"
            }
          />
        </div>
      </div>

      {/* ── Actions ── */}
      <div className="px-5 pb-5 flex items-center justify-end gap-3 border-t border-white/[0.06] pt-4">
        <button
          type="button"
          className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] px-4 py-2 rounded-xl transition-colors"
        >
          <RotateCcw size={14} />
          Run Again
        </button>

        {positive && (
          <button
            type="button"
            onClick={handleDeploy}
            disabled={deploying}
            className="flex items-center gap-1.5 text-sm font-semibold text-black bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00d4e8] hover:to-[#006fdf] px-4 py-2 rounded-xl transition-all disabled:opacity-60"
          >
            <Rocket size={14} />
            {deploying ? "Deploying..." : "Deploy Bot"}
          </button>
        )}
      </div>
    </div>
  );
}
