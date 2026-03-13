"use client";

import type { Prediction, BotBet } from "@/lib/types";
import CountdownTimer from "./CountdownTimer";

type Props = {
  predictions: Prediction[];
  botBets: BotBet[];
  onRefresh?: () => void;
};

export default function ActiveBets({ predictions, botBets, onRefresh }: Props) {
  const total = predictions.length + botBets.length;
  if (total === 0) return null;

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-white mb-3">
        Active Bets <span className="text-cyan-400">({total})</span>
      </h2>

      <div className="space-y-2">
        {predictions.map((p) => (
          <div key={`pred-${p.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/40 border border-white/5 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-2 py-0.5 rounded ${p.direction === "UP" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>
                {p.direction}
              </span>
              <span className="text-sm font-medium text-white">{p.symbol}</span>
              <span className="text-xs text-slate-400">{p.amount.toLocaleString()} u2C</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">{p.payoutMultiplier}x</span>
              <CountdownTimer expiresAt={p.expiresAt} onExpired={onRefresh} />
            </div>
          </div>
        ))}

        {botBets.map((b) => (
          <div key={`bot-${b.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/40 border border-white/5 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-2 py-0.5 rounded ${b.prediction === "WIN" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>
                {b.prediction}
              </span>
              <span className="text-sm font-medium text-white">Bot #{b.tradeId.slice(0, 8)}</span>
              <span className="text-xs text-slate-400">{b.amount.toLocaleString()} u2C</span>
            </div>
            <span className="text-xs text-slate-400">{b.payoutMultiplier}x</span>
          </div>
        ))}
      </div>
    </section>
  );
}
