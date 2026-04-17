"use client";

import { TrendingUp, TrendingDown, Clock, Zap } from "lucide-react";

interface SignalCardProps {
  symbol: string;
  direction: "long" | "short";
  confidence: number;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  timeframe: string;
  timestamp: string;
  agents: number;
  totalAgents: number;
}

const MOCK_PROPS: SignalCardProps = {
  symbol: "BTCUSDT",
  direction: "long",
  confidence: 87,
  entry: 67420,
  stopLoss: 65800,
  takeProfit: 71200,
  timeframe: "4h",
  timestamp: new Date(Date.now() - 120_000).toISOString(),
  agents: 4,
  totalAgents: 5,
};

function relativeTime(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function confidenceColor(c: number): string {
  if (c >= 70) return "#00ff88";
  if (c >= 40) return "#ffaa00";
  return "#ff3366";
}

function signalHash(ts: string): string {
  return ((new Date(ts).getTime() >>> 0) % 0xffffff).toString(16).padStart(6, "0");
}

export function SignalCard(props: SignalCardProps) {
  const { symbol, direction, confidence, entry, stopLoss, takeProfit, timeframe, timestamp, agents, totalAgents } = props;
  const isLong = direction === "long";
  const dirColor = isLong ? "#00ff88" : "#ff3366";
  const rrRaw = Math.abs((takeProfit ?? 0) - (entry ?? 0)) / Math.abs((entry ?? 0) - (stopLoss ?? 0));
  const rr = isFinite(rrRaw) ? rrRaw : 0;
  const Icon = isLong ? TrendingUp : TrendingDown;

  return (
    <div className="relative rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden" style={{ borderLeftWidth: 3, borderLeftColor: dirColor }}>
      {/* Top gradient strip */}
      <div className="h-0.5 w-full" style={{ background: `linear-gradient(90deg, ${dirColor}40, transparent)` }} />

      <div className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider" style={{ backgroundColor: `${dirColor}20`, color: dirColor }}>
              {direction}
            </span>
            <span className="text-white font-bold text-sm">{symbol.replace("USDT", "")}</span>
            <span className="text-[10px] text-slate-500 bg-white/[0.04] border border-white/[0.06] px-1.5 py-0.5 rounded">{timeframe}</span>
          </div>
          <Icon className="w-4 h-4" style={{ color: dirColor }} />
        </div>

        {/* Confidence */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider">Confidence</span>
            <span className="text-xs font-bold" style={{ color: confidenceColor(confidence) }}>{confidence}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${confidence}%`, backgroundColor: confidenceColor(confidence) }} />
          </div>
        </div>

        {/* Agent consensus */}
        <div className="flex items-center gap-2">
          <Zap className="w-3 h-3 text-[#00f0ff]/60" />
          <span className="text-[11px] text-slate-400">{agents}/{totalAgents} agents agree</span>
          <div className="flex gap-1 ml-auto">
            {Array.from({ length: totalAgents }).map((_, i) => (
              <div key={i} className="w-2 h-2 rounded-full" style={{ backgroundColor: i < agents ? "#00f0ff" : "rgba(255,255,255,0.1)", boxShadow: i < agents ? "0 0 4px #00f0ff40" : "none" }} />
            ))}
          </div>
        </div>

        {/* Price grid */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-2 text-center">
            <div className="text-[9px] text-slate-500 uppercase tracking-wider mb-0.5">Entry</div>
            <div className="text-sm font-bold text-white tabular-nums">${(entry ?? 0).toLocaleString()}</div>
          </div>
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-2 text-center">
            <div className="text-[9px] text-[#ff3366]/60 uppercase tracking-wider mb-0.5">Stop Loss</div>
            <div className="text-sm font-bold text-[#ff3366] tabular-nums">${(stopLoss ?? 0).toLocaleString()}</div>
          </div>
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-2 text-center">
            <div className="text-[9px] text-[#00ff88]/60 uppercase tracking-wider mb-0.5">Take Profit</div>
            <div className="text-sm font-bold text-[#00ff88] tabular-nums">${(takeProfit ?? 0).toLocaleString()}</div>
          </div>
        </div>

        {/* R:R badge */}
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-slate-500">R:R <span className="text-[#00f0ff] font-bold">1:{rr.toFixed(1)}</span></span>
          <div className="flex items-center gap-2 text-slate-400">
            <Clock className="w-3 h-3" />
            <span>{relativeTime(timestamp)}</span>
            <span className="font-mono">#{signalHash(timestamp)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MockSignalCard() {
  return <SignalCard {...MOCK_PROPS} />;
}
