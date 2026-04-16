"use client";

interface StrategyStatusProps {
  status: string;
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  draft: {
    label: "Draft",
    bg: "bg-slate-500/10",
    text: "text-slate-400",
    dot: "bg-slate-400",
  },
  backtested: {
    label: "Backtested",
    bg: "bg-[#ffaa00]/10",
    text: "text-[#ffaa00]",
    dot: "bg-[#ffaa00]",
  },
  live: {
    label: "Live",
    bg: "bg-[#00ff88]/10",
    text: "text-[#00ff88]",
    dot: "bg-[#00ff88]",
  },
  stopped: {
    label: "Stopped",
    bg: "bg-[#ff3366]/10",
    text: "text-[#ff3366]",
    dot: "bg-[#ff3366]",
  },
};

export default function StrategyStatus({ status }: StrategyStatusProps) {
  const config = STATUS_CONFIG[status.toLowerCase()] || STATUS_CONFIG.draft;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-full ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}
