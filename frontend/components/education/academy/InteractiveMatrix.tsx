"use client";

import { useState } from "react";
import { useCorrelationMatrix } from "@/hooks/useCorrelationMatrix";

function getColor(val: number): string {
  if (val >= 0.7) return "bg-red-500/60";
  if (val >= 0.3) return "bg-orange-500/40";
  if (val >= -0.3) return "bg-white/[0.04]";
  if (val >= -0.7) return "bg-blue-500/40";
  return "bg-blue-500/70";
}

function getInterpretation(val: number): string {
  if (val >= 0.7) return "Strong positive correlation — these assets tend to move together.";
  if (val >= 0.3) return "Moderate positive correlation — some co-movement.";
  if (val >= -0.3) return "Weak/no correlation — good diversification potential.";
  if (val >= -0.7) return "Moderate negative correlation — partial hedge.";
  return "Strong negative correlation — natural hedge.";
}

export default function InteractiveMatrix() {
  const { matrix, coins, loading, error, lastUpdate } = useCorrelationMatrix();
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-slate-400">Loading live Binance data...</span>
        </div>
      </div>
    );
  }

  if (error || matrix.length === 0) {
    return (
      <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-4 text-center">
        <p className="text-sm text-red-400">Failed to load correlation data</p>
        <p className="text-xs text-slate-500 mt-1">{error}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="inline-block w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
        <span className="text-xs text-slate-500">
          Live data (1h candles, 7d) {lastUpdate && `— updated ${new Date(lastUpdate).toLocaleTimeString()}`}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full max-w-md mx-auto">
          <thead>
            <tr>
              <th className="p-2" />
              {coins.map((c) => (
                <th key={c} className="p-2 text-xs font-bold text-slate-300 text-center">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {coins.map((rowCoin, ri) => (
              <tr key={rowCoin}>
                <td className="p-2 text-xs font-bold text-slate-300">{rowCoin}</td>
                {coins.map((_, ci) => {
                  const val = matrix[ri][ci];
                  const isSelected = selected?.row === ri && selected?.col === ci;
                  return (
                    <td key={ci} className="p-1">
                      <button
                        type="button"
                        onClick={() => setSelected({ row: ri, col: ci })}
                        className={`w-full aspect-square rounded-lg ${getColor(val)} flex items-center justify-center text-xs font-mono font-bold transition-all ${
                          isSelected ? "ring-2 ring-[#00f0ff] scale-110" : "hover:scale-105"
                        }`}
                      >
                        <span className="text-white/80">{val.toFixed(2)}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Color legend */}
      <div className="flex items-center justify-center gap-3 mt-3 text-[10px] text-slate-500">
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-500/60" /> r &gt; 0.7</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-orange-500/40" /> 0.3–0.7</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-white/[0.08]" /> -0.3–0.3</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-500/40" /> &lt; -0.3</span>
      </div>

      {selected && (
        <div className="mt-4 rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
          <p className="text-sm text-white font-semibold">
            {coins[selected.row]} / {coins[selected.col]}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Correlation: <span className="text-[#00f0ff] font-bold">{matrix[selected.row][selected.col].toFixed(4)}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {getInterpretation(matrix[selected.row][selected.col])}
          </p>
        </div>
      )}
    </div>
  );
}
