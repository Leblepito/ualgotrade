"use client";

import { Coins } from "lucide-react";

interface CoinBalanceProps {
  balance: number;
  totalEarned: number;
  totalSpent: number;
}

export default function CoinBalance({ balance, totalEarned, totalSpent }: CoinBalanceProps) {
  return (
    <div className="rounded-2xl bg-gradient-to-r from-[#ffaa00]/10 via-amber-900/10 to-orange-900/10 border border-[#ffaa00]/20 p-8 text-center">
      <div className="mb-2 flex justify-center"><Coins className="w-10 h-10 text-[#ffaa00]" strokeWidth={1.5} /></div>
      <div className="text-4xl font-bold text-[#ffaa00] tabular-nums mb-1">
        {balance.toLocaleString()}
      </div>
      <div className="text-sm text-[#ffaa00]/70 font-medium mb-6">u2coin</div>

      <div className="grid grid-cols-2 gap-4 max-w-xs mx-auto">
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3">
          <div className="text-sm font-bold text-[#00ff88]">+{totalEarned.toLocaleString()}</div>
          <div className="text-[10px] text-slate-500">Total Earned</div>
        </div>
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3">
          <div className="text-sm font-bold text-[#ff3366]">-{totalSpent.toLocaleString()}</div>
          <div className="text-[10px] text-slate-500">Total Spent</div>
        </div>
      </div>
    </div>
  );
}
