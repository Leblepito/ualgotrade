"use client";

import { useState } from "react";

interface XPtoCoinConverterProps {
  currentXP: number;
  conversionRate: number; // how many XP per 1 u2coin
  onConvert: (xpAmount: number) => void;
}

export default function XPtoCoinConverter({ currentXP, conversionRate, onConvert }: XPtoCoinConverterProps) {
  const [xpToConvert, setXpToConvert] = useState(0);
  const coinsToReceive = conversionRate > 0 ? Math.floor(xpToConvert / conversionRate) : 0;

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-5 space-y-4">
      <h3 className="text-sm font-bold text-white">Convert XP to u2coin</h3>

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>Available XP</span>
        <span className="text-[#00f0ff] font-bold">{currentXP.toLocaleString()} XP</span>
      </div>

      <div className="text-[10px] text-slate-500">
        Rate: {conversionRate} XP = 1 u2coin
      </div>

      <label className="block">
        <span className="text-xs text-slate-400">XP to Convert</span>
        <input
          type="number"
          value={xpToConvert}
          min={0}
          max={currentXP}
          onChange={(e) => setXpToConvert(Math.min(Number(e.target.value), currentXP))}
          className="mt-1 w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00f0ff]/50 focus:outline-none"
        />
      </label>

      <div className="rounded-lg bg-[#ffaa00]/5 border border-[#ffaa00]/20 p-3 text-center">
        <div className="text-[10px] text-slate-500 mb-1">You will receive</div>
        <div className="text-xl font-bold text-[#ffaa00]">{coinsToReceive.toLocaleString()} u2coin</div>
      </div>

      <button
        type="button"
        disabled={coinsToReceive <= 0}
        onClick={() => onConvert(xpToConvert)}
        className="w-full rounded-xl bg-gradient-to-r from-[#ffaa00] to-orange-500 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Convert
      </button>
    </div>
  );
}
