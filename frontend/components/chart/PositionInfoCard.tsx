"use client";

import { useState } from "react";

export interface PositionInfoCardData {
  symbol: string;
  side: "LONG" | "SHORT" | "BOTH";
  entry: number;
  tp1: number;
  tp2: number;
  sl: number;
  quantity: number;
  positionSizeUsdt: number;
  tp1Filled: boolean;
  tp2Filled: boolean;
  unrealizedPnl?: number;
  currentPrice?: number;
}

interface PositionInfoCardProps {
  data: PositionInfoCardData;
}

export default function PositionInfoCard({ data }: PositionInfoCardProps) {
  const [collapsed, setCollapsed] = useState(false);

  const isLong = data.side !== "SHORT";
  const sideColor = isLong ? "text-green-400" : "text-red-400";

  const pctGain = (target: number) => {
    const pct = isLong
      ? ((target - data.entry) / data.entry) * 100
      : ((data.entry - target) / data.entry) * 100;
    return pct;
  };

  const dollarGain = (target: number) => {
    const diff = isLong ? target - data.entry : data.entry - target;
    return diff * data.quantity;
  };

  const tp1Pct = pctGain(data.tp1);
  const tp2Pct = pctGain(data.tp2);
  const slPct = pctGain(data.sl);
  const tp1Dollar = dollarGain(data.tp1);
  const tp2Dollar = dollarGain(data.tp2);
  const slDollar = dollarGain(data.sl);

  // R:R = avg TP gain / SL loss
  const avgTpDollar = (Math.abs(tp1Dollar) + Math.abs(tp2Dollar)) / 2;
  const rr = Math.abs(slDollar) > 0 ? avgTpDollar / Math.abs(slDollar) : 0;

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="absolute top-2 left-2 z-20 rounded-lg border border-[#2d3748] bg-[#1a1f2e]/90 px-2 py-1 font-mono text-[11px] text-white backdrop-blur-sm"
      >
        {data.symbol} {data.side} &#9658;
      </button>
    );
  }

  return (
    <div
      className="absolute top-2 left-2 z-20 w-[200px] rounded-lg border border-[#2d3748] bg-[#1a1f2e]/90 p-2 font-mono text-[11px] text-white backdrop-blur-sm"
      onClick={() => setCollapsed(true)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") setCollapsed(true);
      }}
    >
      {/* Header */}
      <div className="mb-1 flex items-center justify-between">
        <span className="font-bold">{data.symbol}</span>
        <span className={`font-bold ${sideColor}`}>{data.side}</span>
      </div>

      <div className="border-t border-[#2d3748] pt-1">
        {/* Entry */}
        <div className="flex justify-between">
          <span className="text-gray-400">Entry</span>
          <span>${data.entry.toLocaleString()}</span>
        </div>

        {/* Size */}
        <div className="flex justify-between">
          <span className="text-gray-400">Size</span>
          <span>
            {data.quantity} ({data.positionSizeUsdt.toFixed(1)} USDT)
          </span>
        </div>

        {/* TP1 */}
        <div
          className={`flex justify-between ${data.tp1Filled ? "text-gray-500" : "text-green-400"}`}
        >
          <span>TP1</span>
          <span>
            +{tp1Pct.toFixed(2)}% / ${tp1Dollar.toFixed(2)}
          </span>
        </div>

        {/* TP2 */}
        <div
          className={`flex justify-between ${data.tp2Filled ? "text-gray-500" : "text-green-400"}`}
        >
          <span>TP2</span>
          <span>
            +{tp2Pct.toFixed(2)}% / ${tp2Dollar.toFixed(2)}
          </span>
        </div>

        {/* SL */}
        <div className="flex justify-between text-red-400">
          <span>SL</span>
          <span>
            {slPct.toFixed(2)}% / ${slDollar.toFixed(2)}
          </span>
        </div>

        {/* R:R */}
        <div className="flex justify-between border-t border-[#2d3748] pt-1">
          <span className="text-gray-400">R:R</span>
          <span>{rr.toFixed(2)}</span>
        </div>

        {/* Unrealized PnL */}
        {data.currentPrice != null && data.unrealizedPnl != null && (
          <div className="flex justify-between">
            <span className="text-gray-400">uPnL</span>
            <span
              className={
                data.unrealizedPnl >= 0 ? "text-green-400" : "text-red-400"
              }
            >
              {data.unrealizedPnl >= 0 ? "+" : ""}
              {data.unrealizedPnl.toFixed(2)} USDT
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
