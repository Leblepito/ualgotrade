"use client";

import { useState, useId } from "react";
import { Bot, Power, Pause, Play, AlertTriangle } from "lucide-react";
/** Simple seeded PRNG (mulberry32). */
function seededRandom(seed: number): () => number {
  return () => { let t = (seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

interface BotStatusCardProps {
  botName: string;
  status: "running" | "paused" | "stopped" | "error";
  pnl: number;
  pnlPercent: number;
  todayPnl: number;
  winRate: number;
  totalTrades: number;
  sparklineData: number[];
  recentTrades: Array<{
    symbol: string;
    side: "BUY" | "SELL";
    pnl: number;
    time: string;
  }>;
  onKillSwitch?: () => void;
  onTogglePause?: () => void;
}

const STATUS_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
  running: { color: "#00ff88", bg: "rgba(0,255,136,0.15)", label: "Running" },
  paused: { color: "#ffaa00", bg: "rgba(255,170,0,0.15)", label: "Paused" },
  stopped: { color: "#ff3366", bg: "rgba(255,51,102,0.15)", label: "Stopped" },
  error: { color: "#ff3366", bg: "rgba(255,51,102,0.15)", label: "Error" },
};

const _mockRng = seededRandom(42);
const MOCK_SPARKLINE = Array.from({ length: 30 }, (_, i) => 1000 + Math.sin(i * 0.4) * 200 + i * 15 + (_mockRng() - 0.3) * 80);

const MOCK_TRADES = [
  { symbol: "BTCUSDT", side: "BUY" as const, pnl: 234.5, time: "2m ago" },
  { symbol: "ETHUSDT", side: "SELL" as const, pnl: -45.2, time: "18m ago" },
  { symbol: "SOLUSDT", side: "BUY" as const, pnl: 87.3, time: "1h ago" },
  { symbol: "BTCUSDT", side: "BUY" as const, pnl: 156.8, time: "2h ago" },
  { symbol: "BNBUSDT", side: "SELL" as const, pnl: -23.1, time: "3h ago" },
];

function Sparkline({ data, width = 200, height = 50 }: { data: number[]; width?: number; height?: number }) {
  const gradId = useId();
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const points = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - ((v - min) / range) * height}`).join(" ");
  const areaPath = `M0,${height} L${points.split(" ").map((p) => p).join(" L")} L${width},${height} Z`;
  const isUp = data[data.length - 1] >= data[0];
  const color = isUp ? "#00ff88" : "#ff3366";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BotStatusCard(props: BotStatusCardProps) {
  const { botName, status, pnl, pnlPercent, todayPnl, winRate, totalTrades, sparklineData, recentTrades, onKillSwitch, onTogglePause } = props;
  const [killConfirm, setKillConfirm] = useState(false);
  const [paused, setPaused] = useState(status === "paused");
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.stopped;
  const pnlColor = pnl >= 0 ? "#00ff88" : "#ff3366";

  function handleKill() {
    if (!killConfirm) { setKillConfirm(true); return; }
    onKillSwitch?.();
    setKillConfirm(false);
  }

  function handlePause() {
    setPaused(!paused);
    onTogglePause?.();
  }

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden">
      <div className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#00f0ff]/60" />
            <span className="text-white font-bold text-sm">{botName}</span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: cfg.bg, color: cfg.color }}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: cfg.color }} />
            {cfg.label}
          </div>
        </div>

        {/* PnL */}
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums" style={{ color: pnlColor }}>
              {pnl >= 0 ? "+" : ""}${Math.abs(pnl).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
            <span className="text-xs tabular-nums" style={{ color: pnlColor }}>
              ({pnlPercent >= 0 ? "+" : ""}{pnlPercent.toFixed(2)}%)
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Today: <span style={{ color: todayPnl >= 0 ? "#00ff88" : "#ff3366" }}>{todayPnl >= 0 ? "+" : ""}${Math.abs(todayPnl).toFixed(2)}</span>
          </div>
        </div>

        {/* Sparkline */}
        <Sparkline data={sparklineData} height={40} />

        {/* Stats */}
        <div className="flex items-center gap-3 text-[11px]">
          <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.06] text-[#00ff88]">{winRate.toFixed(1)}% WR</span>
          <span className="text-slate-500">{totalTrades} trades</span>
        </div>

        {/* Recent trades */}
        <div className="space-y-1">
          <div className="text-[10px] text-slate-500 uppercase tracking-wider">Recent Trades</div>
          {recentTrades.slice(0, 5).map((t, i) => (
            <div key={i} className="flex items-center justify-between text-[11px] py-0.5">
              <div className="flex items-center gap-1.5">
                <span className="px-1 py-0.5 rounded text-[9px] font-bold" style={{ backgroundColor: t.side === "BUY" ? "rgba(0,255,136,0.15)" : "rgba(255,51,102,0.15)", color: t.side === "BUY" ? "#00ff88" : "#ff3366" }}>
                  {t.side}
                </span>
                <span className="text-slate-300">{t.symbol.replace("USDT", "")}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums" style={{ color: t.pnl >= 0 ? "#00ff88" : "#ff3366" }}>
                  {t.pnl >= 0 ? "+" : ""}${Math.abs(t.pnl).toFixed(1)}
                </span>
                <span className="text-slate-400 text-[10px]">{t.time}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
          <button
            onClick={handleKill}
            onBlur={() => setKillConfirm(false)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
              killConfirm
                ? "bg-[#ff3366] text-white animate-pulse"
                : "border border-[#ff3366]/30 text-[#ff3366] hover:bg-[#ff3366]/10"
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            {killConfirm ? "Confirm Kill" : "Kill Switch"}
          </button>
          <button onClick={handlePause} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.04] text-[11px] font-semibold transition-all">
            {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            {paused ? "Resume" : "Pause"}
          </button>
          <div className="ml-auto">
            <Power className="w-3.5 h-3.5 text-slate-400" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MockBotStatusCard() {
  return (
    <BotStatusCard
      botName="EW-SMC Alpha"
      status="running"
      pnl={2847.32}
      pnlPercent={14.23}
      todayPnl={432.18}
      winRate={73.2}
      totalTrades={156}
      sparklineData={MOCK_SPARKLINE}
      recentTrades={MOCK_TRADES}
    />
  );
}
