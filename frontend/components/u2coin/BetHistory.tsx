"use client";

import type { Prediction, BotBet } from "@/lib/u2coin-types";

type Props = {
  predictions: Prediction[];
  botBets: BotBet[];
};

export default function BetHistory({ predictions, botBets }: Props) {
  const items = [
    ...predictions.map((p) => ({
      key: `pred-${p.id}`,
      label: `${p.symbol} ${p.direction}`,
      amount: p.amount,
      payout: p.payoutAmount ?? 0,
      status: p.status,
      date: p.settledAt ?? p.placedAt,
    })),
    ...botBets.map((b) => ({
      key: `bot-${b.id}`,
      label: `Bot #${b.tradeId.slice(0, 8)} ${b.prediction}`,
      amount: b.amount,
      payout: b.payoutAmount ?? 0,
      status: b.status,
      date: b.settledAt ?? b.placedAt,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (items.length === 0) {
    return <p className="text-sm text-slate-400">No settled bets yet.</p>;
  }

  return (
    <div className="space-y-1.5">
      {items.map((item) => (
        <div key={item.key} className="flex items-center justify-between gap-3 rounded-lg bg-[#0d1117] border border-white/[0.06] px-3 py-2">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${item.status === "won" ? "bg-[#00ff88]" : item.status === "lost" ? "bg-[#ff3366]" : "bg-slate-500"}`} />
            <span className="text-sm text-white">{item.label}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">-{item.amount.toLocaleString()}</span>
            {item.status === "won" && (
              <span className="text-xs font-semibold text-[#00ff88]">+{item.payout.toLocaleString()}</span>
            )}
            <span className={`text-xs font-semibold ${item.status === "won" ? "text-[#00ff88]" : item.status === "lost" ? "text-[#ff3366]" : "text-slate-400"}`}>
              {item.status.toUpperCase()}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
