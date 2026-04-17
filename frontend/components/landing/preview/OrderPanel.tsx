"use client";

import { ShieldCheck, Crosshair } from "lucide-react";

const ORDER_ROWS = [
  { label: "Price", value: "67,432.18" },
  { label: "Amount", value: "0.0250 BTC" },
  { label: "Total", value: "$1,685.80" },
] as const;

export function OrderPanel() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex rounded-lg overflow-hidden border border-white/[0.06]">
        <button className="flex-1 py-2 text-xs font-bold bg-[#00ff88]/[0.12] text-[#00ff88] border-r border-white/[0.06] tracking-wide">
          BUY
        </button>
        <button className="flex-1 py-2 text-xs font-bold bg-white/[0.02] text-white/30 tracking-wide">
          SELL
        </button>
      </div>

      <div className="space-y-2">
        {ORDER_ROWS.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.05]"
          >
            <span className="text-[10px] text-white/30 uppercase tracking-wider">
              {row.label}
            </span>
            <span className="text-xs font-mono text-white/70">{row.value}</span>
          </div>
        ))}
      </div>

      <button className="w-full py-2.5 rounded-xl text-xs font-bold text-black bg-gradient-to-r from-[#00ff88] to-[#00cc66] shadow-lg shadow-[#00ff88]/10 tracking-wide cursor-default">
        Place Buy Order
      </button>

      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3 h-3 text-[#00f0ff]/50" />
          <span className="text-[9px] text-white/30 font-mono">Risk: 1.5%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Crosshair className="w-3 h-3 text-[#ffaa00]/50" />
          <span className="text-[9px] text-white/30 font-mono">R:R 1:2.5</span>
        </div>
      </div>
    </div>
  );
}
