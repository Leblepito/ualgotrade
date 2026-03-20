"use client";

import CountdownTimer from "./CountdownTimer";

interface PredictionCardProps {
  id: string;
  coinSymbol: string;
  question: string;
  yesOdds: number;
  noOdds: number;
  poolSize: number;
  endTime: number;
  onBet: (id: string, side: "yes" | "no") => void;
}

export default function PredictionCard({
  id,
  coinSymbol,
  question,
  yesOdds,
  noOdds,
  poolSize,
  endTime,
  onBet,
}: PredictionCardProps) {
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-white">{coinSymbol}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ffaa00]/10 border border-[#ffaa00]/20 text-[#ffaa00] font-semibold">
            Arena
          </span>
        </div>
        <CountdownTimer endTime={endTime} />
      </div>

      <p className="text-sm text-slate-300">{question}</p>

      <div className="flex items-center gap-2 text-xs">
        <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden flex">
          <div className="h-full bg-[#00ff88]/60 transition-all" style={{ width: `${yesOdds}%` }} />
          <div className="h-full bg-[#ff3366]/60 transition-all" style={{ width: `${noOdds}%` }} />
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>Pool: <span className="text-[#ffaa00] font-bold">{poolSize.toLocaleString()} u2coin</span></span>
        <span className="text-[#00ff88] font-bold">{yesOdds}%</span>
        <span className="text-[#ff3366] font-bold">{noOdds}%</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onBet(id, "yes")}
          className="rounded-lg bg-[#00ff88]/10 border border-[#00ff88]/30 text-[#00ff88] py-2 text-sm font-semibold hover:bg-[#00ff88]/20 transition-colors"
        >
          Bet YES
        </button>
        <button
          type="button"
          onClick={() => onBet(id, "no")}
          className="rounded-lg bg-[#ff3366]/10 border border-[#ff3366]/30 text-[#ff3366] py-2 text-sm font-semibold hover:bg-[#ff3366]/20 transition-colors"
        >
          Bet NO
        </button>
      </div>
    </div>
  );
}
