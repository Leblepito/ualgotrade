"use client";

import { Navbar } from "@/components/layout/Navbar";
import Link from "next/link";

const SAMPLE_HISTORY = [
  { date: "2026-03-20", coin: "BTC", question: "BTC above $100k?", side: "yes" as const, amount: 200, result: "won" as const, payout: 320 },
  { date: "2026-03-19", coin: "ETH", question: "ETH breaks $4k?", side: "no" as const, amount: 100, result: "lost" as const, payout: 0 },
  { date: "2026-03-18", coin: "SOL", question: "SOL outperforms BTC?", side: "yes" as const, amount: 150, result: "won" as const, payout: 270 },
  { date: "2026-03-17", coin: "XRP", question: "XRP above $2.50?", side: "no" as const, amount: 50, result: "won" as const, payout: 90 },
  { date: "2026-03-16", coin: "BNB", question: "BNB breaks $700?", side: "yes" as const, amount: 300, result: "lost" as const, payout: 0 },
];

export default function ArenaHistoryPage() {
  const totalWon = SAMPLE_HISTORY.filter((h) => h.result === "won").reduce((s, h) => s + h.payout, 0);
  const totalLost = SAMPLE_HISTORY.filter((h) => h.result === "lost").reduce((s, h) => s + h.amount, 0);

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <section className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/education/arena" className="text-xs text-slate-500 hover:text-slate-300 mb-4 inline-block">&larr; Back to Arena</Link>
        <h1 className="text-2xl font-bold text-white mb-2">Betting History</h1>
        <p className="text-slate-400 text-sm mb-8">Your complete prediction history.</p>

        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className="text-lg font-bold text-white">{SAMPLE_HISTORY.length}</div>
            <div className="text-[10px] text-slate-500">Total Bets</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className="text-lg font-bold text-[#00ff88]">+{totalWon.toLocaleString()}</div>
            <div className="text-[10px] text-slate-500">Total Won</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className="text-lg font-bold text-[#ff3366]">-{totalLost.toLocaleString()}</div>
            <div className="text-[10px] text-slate-500">Total Lost</div>
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.06]">
                <th className="text-left px-4 py-2 text-[10px] text-slate-500 font-semibold">Date</th>
                <th className="text-left px-4 py-2 text-[10px] text-slate-500 font-semibold">Prediction</th>
                <th className="text-center px-4 py-2 text-[10px] text-slate-500 font-semibold">Side</th>
                <th className="text-right px-4 py-2 text-[10px] text-slate-500 font-semibold">Bet</th>
                <th className="text-center px-4 py-2 text-[10px] text-slate-500 font-semibold">Result</th>
                <th className="text-right px-4 py-2 text-[10px] text-slate-500 font-semibold">Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {SAMPLE_HISTORY.map((h, i) => (
                <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-2.5 text-xs text-slate-400">{h.date}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-300">
                    <span className="font-bold text-white">{h.coin}</span> {h.question}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-center">
                    <span className={`font-bold ${h.side === "yes" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {h.side.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-right text-slate-300 tabular-nums">{h.amount}</td>
                  <td className="px-4 py-2.5 text-xs text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      h.result === "won" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
                    }`}>
                      {h.result.toUpperCase()}
                    </span>
                  </td>
                  <td className={`px-4 py-2.5 text-xs text-right tabular-nums font-bold ${
                    h.result === "won" ? "text-[#00ff88]" : "text-slate-600"
                  }`}>
                    {h.payout > 0 ? `+${h.payout}` : "0"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
