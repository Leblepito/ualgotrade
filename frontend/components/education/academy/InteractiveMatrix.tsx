"use client";

import { useState } from "react";

const COINS = ["BTC", "ETH", "SOL", "BNB", "XRP"];

const CORRELATION_DATA: number[][] = [
  [1.0, 0.85, 0.72, 0.78, 0.65],
  [0.85, 1.0, 0.80, 0.74, 0.60],
  [0.72, 0.80, 1.0, 0.68, 0.55],
  [0.78, 0.74, 0.68, 1.0, 0.62],
  [0.65, 0.60, 0.55, 0.62, 1.0],
];

function getColor(val: number): string {
  if (val >= 0.8) return "bg-emerald-500/70";
  if (val >= 0.6) return "bg-emerald-500/40";
  if (val >= 0.3) return "bg-emerald-500/20";
  if (val >= -0.3) return "bg-white/[0.04]";
  if (val >= -0.6) return "bg-red-500/20";
  if (val >= -0.8) return "bg-red-500/40";
  return "bg-red-500/70";
}

export default function InteractiveMatrix() {
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full max-w-md mx-auto">
          <thead>
            <tr>
              <th className="p-2" />
              {COINS.map((c) => (
                <th key={c} className="p-2 text-xs font-bold text-slate-300 text-center">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COINS.map((rowCoin, ri) => (
              <tr key={rowCoin}>
                <td className="p-2 text-xs font-bold text-slate-300">{rowCoin}</td>
                {COINS.map((_, ci) => {
                  const val = CORRELATION_DATA[ri][ci];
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
      {selected && (
        <div className="mt-4 rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
          <p className="text-sm text-white font-semibold">
            {COINS[selected.row]} / {COINS[selected.col]}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Correlation: <span className="text-[#00f0ff] font-bold">{CORRELATION_DATA[selected.row][selected.col].toFixed(2)}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {CORRELATION_DATA[selected.row][selected.col] > 0.7
              ? "Strong positive correlation — these assets tend to move together."
              : CORRELATION_DATA[selected.row][selected.col] > 0.3
              ? "Moderate correlation — some co-movement."
              : "Weak correlation — diversification benefit."}
          </p>
        </div>
      )}
    </div>
  );
}
