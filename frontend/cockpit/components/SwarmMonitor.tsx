"use client";

import { useEffect, useState } from "react";
import { engine, type AgentLog } from "@/lib/api";

interface AgentStatus {
  name: string;
  label: string;
  icon: string;
  lastAction: string;
  lastTime: string;
  isActive: boolean;
}

export default function SwarmMonitor() {
  const [agents, setAgents] = useState<AgentStatus[]>([
    { name: "alpha_scout", label: "Alpha Scout", icon: "🌐", lastAction: "Initializing...", lastTime: "--:--:--", isActive: false },
    { name: "technical_analyst", label: "Tech Analyst", icon: "📊", lastAction: "Initializing...", lastTime: "--:--:--", isActive: false },
    { name: "risk_sentinel", label: "Risk Sentinel", icon: "🛡️", lastAction: "Initializing...", lastTime: "--:--:--", isActive: false },
    { name: "engine", label: "Engine", icon: "⚡", lastAction: "Initializing...", lastTime: "--:--:--", isActive: false },
  ]);

  useEffect(() => {
    const poll = async () => {
      const logs = await engine.getLogs();
      if (!logs || logs.length === 0) return;

      setAgents((prev) =>
        prev.map((agent) => {
          const agentLogs = logs.filter(
            (l: AgentLog) => l.agent === agent.name
          );
          if (agentLogs.length === 0) return agent;
          const latest = agentLogs[0];
          return {
            ...agent,
            lastAction: latest.action,
            lastTime: latest.time,
            isActive: true,
          };
        })
      );
    };

    poll();
    const interval = setInterval(poll, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <h2
        className="text-sm font-semibold tracking-wider uppercase"
        style={{ color: "var(--neon-blue)", fontFamily: "Space Grotesk" }}
      >
        Swarm Intelligence
      </h2>

      {agents.map((agent) => (
        <div
          key={agent.name}
          className="p-3 rounded-lg flex items-start gap-3"
          style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border-color)" }}
        >
          <div className="text-2xl mt-0.5">{agent.icon}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                {agent.label}
              </span>
              <div
                className={`w-2 h-2 rounded-full ${agent.isActive ? "pulse-green" : ""}`}
                style={{ background: agent.isActive ? "var(--neon-green)" : "var(--text-muted)" }}
              />
            </div>
            <p className="text-xs mt-1 truncate" style={{ color: "var(--text-muted)" }}>
              {agent.lastAction}
            </p>
            <p className="text-xs" style={{ color: "var(--neon-blue)", fontFamily: "JetBrains Mono" }}>
              {agent.lastTime}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
