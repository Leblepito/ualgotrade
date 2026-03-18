"use client";

interface AgentStatusCardProps {
  name: string;
  role: string;
  status: "active" | "idle" | "error";
  signalCount: number;
  accuracy: number;
  lastActive: string;
}

export function AgentStatusCard({ name, role, status, signalCount, accuracy, lastActive }: AgentStatusCardProps) {
  const statusColors = {
    active: "bg-[#00ff88]/10 text-[#00ff88]",
    idle: "bg-slate-500/10 text-slate-400",
    error: "bg-[#ff3366]/10 text-[#ff3366]",
  };

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-white">{name}</span>
        <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusColors[status]}`}>
          {status}
        </span>
      </div>
      <div className="text-xs text-slate-500 mb-3">{role}</div>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <div className="text-slate-500">Signals</div>
          <div className="text-white">{signalCount}</div>
        </div>
        <div>
          <div className="text-slate-500">Accuracy</div>
          <div className="text-white">{accuracy}%</div>
        </div>
        <div>
          <div className="text-slate-500">Last</div>
          <div className="text-white">{lastActive}</div>
        </div>
      </div>
    </div>
  );
}
