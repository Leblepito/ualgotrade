"use client";

import { POSITIONS } from "./mock-data";

export function PositionsTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-white/[0.05]">
            {["Symbol", "Side", "Entry", "PnL", "SL", "TP"].map((h) => (
              <th
                key={h}
                className="pb-2 px-2 text-[9px] font-semibold text-white/20 uppercase tracking-[0.15em]"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {POSITIONS.map((pos) => (
            <tr
              key={pos.symbol}
              className="border-b border-white/[0.03] last:border-0"
            >
              <td className="py-2 px-2 text-[11px] font-mono font-medium text-white/80">
                {pos.symbol}
              </td>
              <td className="py-2 px-2">
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                    pos.side === "LONG"
                      ? "bg-[#00ff88]/10 text-[#00ff88]"
                      : "bg-[#ff3366]/10 text-[#ff3366]"
                  }`}
                >
                  {pos.side}
                </span>
              </td>
              <td className="py-2 px-2 text-[11px] font-mono text-white/50">
                {pos.entry}
              </td>
              <td
                className={`py-2 px-2 text-[11px] font-mono font-medium ${
                  pos.pnlPositive ? "text-[#00ff88]" : "text-[#ff3366]"
                }`}
              >
                {pos.pnl}
              </td>
              <td className="py-2 px-2 text-[11px] font-mono text-[#ff3366]/50">
                {pos.sl}
              </td>
              <td className="py-2 px-2 text-[11px] font-mono text-[#00ff88]/50">
                {pos.tp}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
