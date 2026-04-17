"use client";

import { Bot } from "lucide-react";

/* ─── AI Signal floating badge ───────────────────────────── */
export function AISignalBadge() {
  return (
    <div className="absolute top-4 right-4 z-10">
      <div className="relative">
        <div className="absolute -inset-1 rounded-xl bg-[#00ff88]/20 animate-ping opacity-30" />
        <div className="absolute -inset-0.5 rounded-xl bg-[#00ff88]/10 animate-pulse" />

        <div className="relative flex items-center gap-2 px-3 py-2 rounded-xl bg-[#00ff88]/[0.08] border border-[#00ff88]/20 backdrop-blur-sm">
          <Bot className="w-3.5 h-3.5 text-[#00ff88]" />
          <span className="text-[10px] font-bold text-[#00ff88] tracking-wide uppercase">
            AI Signal
          </span>
          <span className="text-[10px] font-mono text-white/80">BUY BTC</span>
          <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-[#00ff88]/15 text-[#00ff88] font-bold">
            87%
          </span>
        </div>
      </div>
    </div>
  );
}

/* ─── Scan line animation ─────────────────────────────────── */
export function ScanLine() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-[5]">
      <div
        className="absolute left-0 right-0 h-[1px] opacity-[0.04]"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, #00f0ff 30%, #00f0ff 70%, transparent 100%)",
          animation: "scanline 4s linear infinite",
        }}
      />
      <style>{`
        @keyframes scanline {
          0% { top: -1px; }
          100% { top: 100%; }
        }
      `}</style>
    </div>
  );
}
