"use client";

import { useState } from "react";
import MathFormula from "@/components/education/MathFormula";

export default function RiskCalculator() {
  const [entry, setEntry] = useState(50000);
  const [stopLoss, setStopLoss] = useState(48000);
  const [takeProfit, setTakeProfit] = useState(54000);
  const [balance, setBalance] = useState(10000);
  const [riskPct, setRiskPct] = useState(2);

  const riskPerUnit = Math.abs(entry - stopLoss);
  const rewardPerUnit = Math.abs(takeProfit - entry);
  const rr = riskPerUnit > 0 ? (rewardPerUnit / riskPerUnit) : 0;
  const maxLoss = balance * (riskPct / 100);
  const positionSize = riskPerUnit > 0 ? maxLoss / riskPerUnit : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-xs text-slate-400">Entry Price ($)</span>
          <input
            type="number"
            value={entry}
            onChange={(e) => setEntry(Number(e.target.value))}
            className="mt-1 w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00f0ff]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-400">Stop-Loss ($)</span>
          <input
            type="number"
            value={stopLoss}
            onChange={(e) => setStopLoss(Number(e.target.value))}
            className="mt-1 w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#ff3366]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-400">Take-Profit ($)</span>
          <input
            type="number"
            value={takeProfit}
            onChange={(e) => setTakeProfit(Number(e.target.value))}
            className="mt-1 w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00ff88]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-400">Account Balance ($)</span>
          <input
            type="number"
            value={balance}
            onChange={(e) => setBalance(Number(e.target.value))}
            className="mt-1 w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00f0ff]/50 focus:outline-none"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-xs text-slate-400">Risk %: <span className="text-white font-bold">{riskPct}%</span></span>
        <input
          type="range"
          min={0.5}
          max={10}
          step={0.5}
          value={riskPct}
          onChange={(e) => setRiskPct(Number(e.target.value))}
          className="mt-2 w-full accent-[#00f0ff]"
        />
      </label>

      <MathFormula
        label="Position Size Formula"
        formula={`Position Size = (Balance x Risk%) / |Entry - SL| = ($${balance.toLocaleString()} x ${riskPct}%) / $${riskPerUnit.toLocaleString()} = ${positionSize.toFixed(4)} units`}
      />

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
          <div className="text-lg font-bold text-white">{positionSize.toFixed(4)}</div>
          <div className="text-[10px] text-slate-500">Position Size</div>
        </div>
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
          <div className={`text-lg font-bold ${rr >= 2 ? "text-[#00ff88]" : rr >= 1 ? "text-[#ffaa00]" : "text-[#ff3366]"}`}>
            {rr.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-500">R:R Ratio</div>
        </div>
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
          <div className="text-lg font-bold text-[#ff3366]">${maxLoss.toFixed(2)}</div>
          <div className="text-[10px] text-slate-500">Max Loss</div>
        </div>
      </div>
    </div>
  );
}
