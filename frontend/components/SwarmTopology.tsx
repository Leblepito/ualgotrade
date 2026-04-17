"use client";

import type { AgentInfo } from "@/types/swarm";

const statusColors = {
  alive: "border-[#00ff88] shadow-[#00ff88]/20",
  degraded: "border-[#ffaa00] shadow-[#ffaa00]/20",
  dead: "border-[#ff3366] shadow-[#ff3366]/20",
};

export function SwarmTopology({ agents }: { agents: AgentInfo[] }) {
  const orchestrator = agents.find((a) => a.name === "orchestrator");
  const workers = agents.filter((a) => a.name !== "orchestrator" && a.name !== "quant_lab");
  const quantLab = agents.find((a) => a.name === "quant_lab");

  return (
    <div className="bg-[#0d1117] border border-white/[0.06] rounded-lg p-6">
      <h3 className="text-sm font-semibold text-white mb-6 text-center font-display">Swarm Topology</h3>

      {/* Orchestrator at top */}
      <div className="flex justify-center mb-6">
        {orchestrator && <AgentNode agent={orchestrator} size="lg" />}
      </div>

      {/* Connection lines */}
      <div className="flex justify-center mb-2">
        <div className="w-px h-6 bg-[#00f0ff]/30" />
      </div>
      <div className="flex justify-center mb-2">
        <div className="w-48 h-px bg-[#00f0ff]/30" />
      </div>

      {/* Worker agents */}
      <div className="flex justify-center gap-6 mb-6">
        {workers.map((agent) => (
          <div key={agent.name} className="flex flex-col items-center gap-1">
            <div className="w-px h-4 bg-[#00f0ff]/30" />
            <AgentNode agent={agent} size="sm" />
          </div>
        ))}
      </div>

      {/* Quant Lab at bottom */}
      {quantLab && (
        <>
          <div className="flex justify-center mb-2">
            <div className="w-px h-4 bg-slate-600/30" />
          </div>
          <div className="flex justify-center">
            <AgentNode agent={quantLab} size="sm" />
          </div>
          <p className="text-center text-xs text-slate-400 mt-1">Nightly optimization</p>
        </>
      )}
    </div>
  );
}

function AgentNode({ agent, size }: { agent: AgentInfo; size: "sm" | "lg" }) {
  const borderClass = statusColors[agent.status] || "border-gray-500";
  const isLg = size === "lg";

  return (
    <div
      className={`
        ${isLg ? "px-5 py-3" : "px-3 py-2"}
        rounded-lg border-2 ${borderClass}
        bg-[#0a0a0f]/80 text-center shadow-lg
      `}
    >
      <p className={`${isLg ? "text-sm" : "text-xs"} font-bold text-white capitalize font-display`}>
        {agent.name.replace("_", " ")}
      </p>
      <p className={`${isLg ? "text-xs" : "text-[10px]"} text-slate-400 capitalize`}>
        {agent.status}
      </p>
    </div>
  );
}
