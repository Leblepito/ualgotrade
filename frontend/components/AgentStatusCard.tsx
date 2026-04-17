"use client";

import type { AgentInfo } from "@/types/swarm";

const statusColors = {
  alive: "bg-[#00ff88]",
  degraded: "bg-[#ffaa00]",
  dead: "bg-[#ff3366]",
};

const agentIcons: Record<string, string> = {
  alpha_scout: "\uD83D\uDD0D",
  technical_analyst: "\uD83D\uDCCA",
  risk_sentinel: "\uD83D\uDEE1\uFE0F",
  orchestrator: "\uD83E\uDDE0",
  quant_lab: "\u2697\uFE0F",
};

/** Bouncing thinking dots — shown when agent is alive and has active tasks. */
function ThinkingDots() {
  return (
    <span className="inline-flex items-end gap-[3px] h-3" aria-label="thinking">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1 h-1 rounded-full bg-[#00f0ff] opacity-80"
          style={{
            animation: "thinkingBounce 1.2s ease-in-out infinite",
            animationDelay: `${i * 0.2}s`,
          }}
        />
      ))}
    </span>
  );
}

export function AgentStatusCard({ agent }: { agent: AgentInfo }) {
  const icon = agentIcons[agent.name] || "\uD83E\uDD16";
  const dotColor = statusColors[agent.status] || "bg-gray-500";
  const timeSince = agent.last_heartbeat
    ? formatTimeSince(new Date(agent.last_heartbeat))
    : "Never";
  const isThinking = agent.status === "alive" && (agent.active_tasks ?? 0) > 0;

  return (
    <div className="bg-[#0d1117] border border-white/[0.06] rounded-lg p-4 hover:border-[#00f0ff]/20 transition-colors">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">{icon}</span>
          <h3 className="text-sm font-semibold text-white capitalize font-display">
            {agent.name.replace("_", " ")}
          </h3>
          {isThinking && <ThinkingDots />}
        </div>
        <div className="flex items-center gap-1.5" role="status" aria-label={`${agent.name.replace("_", " ")} status: ${agent.status}`}>
          <div className={`w-2 h-2 rounded-full ${dotColor} ${agent.status === "alive" ? "animate-live-dot" : "animate-pulse"}`} aria-hidden="true" />
          <span className="text-xs text-slate-400 capitalize">{agent.status}</span>
        </div>
      </div>
      <p className="text-xs text-slate-400 mb-2 line-clamp-1">{agent.role}</p>
      <div className="flex items-center justify-between text-xs text-slate-400 font-mono-nums">
        <span>Last: {timeSince}</span>
        <span>Tasks: {agent.active_tasks || 0}</span>
      </div>
    </div>
  );
}

function formatTimeSince(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}
