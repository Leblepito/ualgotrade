"use client";

import { useState } from "react";
import MathFormula from "@/components/education/MathFormula";

export default function ProbabilitySimulator() {
  const [winRate, setWinRate] = useState(55);
  const [avgWin, setAvgWin] = useState(200);
  const [avgLoss, setAvgLoss] = useState(100);
  const [results, setResults] = useState<number[] | null>(null);

  const ev = (winRate / 100) * avgWin - ((100 - winRate) / 100) * avgLoss;

  function runSimulation() {
    const outcomes: number[] = [];
    for (let sim = 0; sim < 1000; sim++) {
      let pnl = 0;
      for (let trade = 0; trade < 100; trade++) {
        pnl += Math.random() * 100 < winRate ? avgWin : -avgLoss;
      }
      outcomes.push(pnl);
    }
    outcomes.sort((a, b) => a - b);
    setResults(outcomes);
  }

  const bucketCount = 20;
  const histogram = results ? (() => {
    const min = results[0];
    const max = results[results.length - 1];
    const range = max - min || 1;
    const bucketSize = range / bucketCount;
    const buckets = new Array(bucketCount).fill(0) as number[];
    for (const v of results) {
      const idx = Math.min(Math.floor((v - min) / bucketSize), bucketCount - 1);
      buckets[idx]++;
    }
    const maxBucket = Math.max(...buckets);
    return buckets.map((count, i) => ({
      count,
      pct: maxBucket > 0 ? (count / maxBucket) * 100 : 0,
      rangeStart: min + i * bucketSize,
      positive: min + i * bucketSize + bucketSize / 2 >= 0,
    }));
  })() : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="block">
          <span className="text-xs text-slate-400">Win Rate: <span className="text-white font-bold">{winRate}%</span></span>
          <input
            type="range"
            min={10}
            max={90}
            step={1}
            value={winRate}
            onChange={(e) => setWinRate(Number(e.target.value))}
            className="mt-2 w-full accent-[#00f0ff]"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-400">Avg Win ($)</span>
          <input
            type="number"
            value={avgWin}
            onChange={(e) => setAvgWin(Number(e.target.value))}
            className="mt-1 w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00ff88]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-400">Avg Loss ($)</span>
          <input
            type="number"
            value={avgLoss}
            onChange={(e) => setAvgLoss(Number(e.target.value))}
            className="mt-1 w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#ff3366]/50 focus:outline-none"
          />
        </label>
      </div>

      <MathFormula
        label="Expected Value per Trade"
        formula={`EV = (WinRate x AvgWin) - (LossRate x AvgLoss) = (${winRate}% x $${avgWin}) - (${100 - winRate}% x $${avgLoss}) = $${ev.toFixed(2)}`}
      />

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={runSimulation}
          className="rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
        >
          Run 1000 Simulations
        </button>
        <div className={`text-sm font-bold ${ev >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
          EV: ${ev.toFixed(2)}/trade
        </div>
      </div>

      {histogram && results && (
        <div>
          <div className="text-xs text-slate-400 mb-2">Distribution of outcomes (100 trades x 1000 simulations)</div>
          <div className="flex items-end gap-0.5 h-32">
            {histogram.map((b, i) => (
              <div
                key={i}
                className={`flex-1 rounded-t transition-all ${b.positive ? "bg-[#00ff88]/40" : "bg-[#ff3366]/40"}`}
                style={{ height: `${b.pct}%` }}
                title={`$${b.rangeStart.toFixed(0)}: ${b.count} sims`}
              />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4">
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-center">
              <div className="text-sm font-bold text-[#ff3366]">${results[Math.floor(results.length * 0.05)].toFixed(0)}</div>
              <div className="text-[10px] text-slate-500">5th Percentile</div>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-center">
              <div className="text-sm font-bold text-white">${results[Math.floor(results.length * 0.5)].toFixed(0)}</div>
              <div className="text-[10px] text-slate-500">Median</div>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-center">
              <div className="text-sm font-bold text-[#00ff88]">${results[Math.floor(results.length * 0.95)].toFixed(0)}</div>
              <div className="text-[10px] text-slate-500">95th Percentile</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
