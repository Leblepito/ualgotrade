"use client";

import { useState } from "react";

interface BetSlipProps {
  side: "yes" | "no";
  odds: number;
  balance: number;
  onConfirm: (amount: number) => void;
  onCancel: () => void;
}

const QUICK_AMOUNTS = [10, 50, 100, 500];

export default function BetSlip({ side, odds, balance, onConfirm, onCancel }: BetSlipProps) {
  const [amount, setAmount] = useState(10);

  const payout = odds > 0 ? (amount / (odds / 100)) : 0;

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">Place Bet</h3>
        <span
          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
            side === "yes"
              ? "bg-[#00ff88]/10 text-[#00ff88]"
              : "bg-[#ff3366]/10 text-[#ff3366]"
          }`}
        >
          {side.toUpperCase()}
        </span>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>Balance</span>
        <span className="text-[#ffaa00] font-bold">{balance.toLocaleString()} u2coin</span>
      </div>

      <div>
        <label className="text-xs text-slate-400 block mb-1">Amount</label>
        <input
          type="number"
          value={amount}
          min={1}
          max={balance}
          onChange={(e) => setAmount(Math.min(Number(e.target.value), balance))}
          className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#00f0ff]/50 focus:outline-none"
        />
      </div>

      <div className="flex gap-2">
        {QUICK_AMOUNTS.map((qa) => (
          <button
            key={qa}
            type="button"
            onClick={() => setAmount(Math.min(qa, balance))}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
              amount === qa
                ? "border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff]"
                : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:text-white"
            }`}
          >
            {qa}
          </button>
        ))}
      </div>

      <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-3 text-center">
        <div className="text-[10px] text-slate-500 mb-1">Potential Payout</div>
        <div className="text-lg font-bold text-[#00ff88]">{payout.toFixed(1)} u2coin</div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-white/[0.06] bg-white/[0.02] py-2 text-sm font-semibold text-slate-400 hover:text-white transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onConfirm(amount)}
          className={`rounded-lg py-2 text-sm font-semibold text-white transition-colors ${
            side === "yes"
              ? "bg-[#00ff88]/20 border border-[#00ff88]/40 hover:bg-[#00ff88]/30"
              : "bg-[#ff3366]/20 border border-[#ff3366]/40 hover:bg-[#ff3366]/30"
          }`}
        >
          Confirm Bet
        </button>
      </div>
    </div>
  );
}
