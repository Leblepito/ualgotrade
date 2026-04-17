"use client";

interface Vote {
  agent: string;
  vote: "approve" | "reject" | "abstain";
  confidence: number;
}

interface ConsensusViewerProps {
  signalId: number;
  symbol: string;
  direction: string;
  votes: Vote[];
  weightedConfidence: number;
  approved: boolean;
}

export function ConsensusViewer({ symbol, direction, votes, weightedConfidence, approved }: ConsensusViewerProps) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-sm font-semibold text-white">{symbol} {direction}</span>
        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
          approved ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
        }`}>
          {approved ? "APPROVED" : "REJECTED"}
        </span>
        <span className="text-xs text-slate-400 ml-auto">{((weightedConfidence ?? 0) * 100).toFixed(0)}%</span>
      </div>
      <div className="space-y-1">
        {votes.map(v => (
          <div key={v.agent} className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 w-32">{v.agent}</span>
            <span className={v.vote === "approve" ? "text-[#00ff88]" : v.vote === "reject" ? "text-[#ff3366]" : "text-slate-500"}>
              {v.vote.toUpperCase()}
            </span>
            <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${v.vote === "approve" ? "bg-[#00ff88]" : v.vote === "reject" ? "bg-[#ff3366]" : "bg-slate-500"}`}
                style={{ width: `${v.confidence * 100}%` }}
              />
            </div>
            <span className="text-slate-500 w-10 text-right">{((v.confidence ?? 0) * 100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
