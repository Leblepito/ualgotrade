"use client";

import { CheckCircle2, XCircle } from "lucide-react";

interface BetResultProps {
  won: boolean;
  amount: number;
  coinSymbol: string;
  question: string;
}

export default function BetResult({ won, amount, coinSymbol, question }: BetResultProps) {
  return (
    <div
      className={`rounded-xl border p-5 text-center ${
        won
          ? "bg-[#00ff88]/5 border-[#00ff88]/20 shadow-lg shadow-[#00ff88]/5"
          : "bg-[#ff3366]/5 border-[#ff3366]/20 shadow-lg shadow-[#ff3366]/5"
      }`}
    >
      <div className="mb-2 flex justify-center">
        {won ? <CheckCircle2 className="w-8 h-8 text-[#00ff88]" strokeWidth={1.5} /> : <XCircle className="w-8 h-8 text-[#ff3366]" strokeWidth={1.5} />}
      </div>
      <div className={`text-lg font-bold ${won ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
        {won ? "You Won!" : "You Lost"}
      </div>
      <div className={`text-2xl font-bold mt-1 ${won ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
        {won ? "+" : "-"}{amount.toLocaleString()} u2coin
      </div>
      <div className="text-xs text-slate-400 mt-2">
        {coinSymbol} — {question}
      </div>
    </div>
  );
}
