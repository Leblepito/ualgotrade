"use client";

import { useEffect, useState, useRef } from "react";
import { engine, type AgentLog } from "@/lib/api";

export default function TerminalFeed() {
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const poll = async () => {
      const data = await engine.getLogs();
      if (data) {
        setLogs(data.slice(0, 50));
      }
    };

    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [logs]);

  const getColor = (action: string) => {
    if (action === "execute" || action === "approve") return "var(--neon-green)";
    if (action === "reject" || action === "panic" || action === "kill_switch") return "var(--neon-red)";
    if (action === "scan" || action === "analyze") return "var(--neon-blue)";
    return "var(--text-muted)";
  };

  return (
    <div className="flex flex-col h-full">
      <h2
        className="text-sm font-semibold tracking-wider uppercase mb-2"
        style={{ color: "var(--neon-green)", fontFamily: "Space Grotesk" }}
      >
        System Terminal
      </h2>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto rounded-lg p-3"
        style={{
          background: "var(--bg-primary)",
          border: "1px solid var(--border-color)",
          fontFamily: "JetBrains Mono",
          fontSize: "11px",
          maxHeight: "200px",
        }}
      >
        {logs.length === 0 ? (
          <div style={{ color: "var(--text-muted)" }}>
            Waiting for system activity...
          </div>
        ) : (
          logs.map((log, i) => (
            <div key={i} className="mb-1 flex gap-2">
              <span style={{ color: "var(--text-muted)" }}>{log.time}</span>
              <span style={{ color: "var(--neon-blue)" }}>[{log.agent}]</span>
              <span style={{ color: getColor(log.action) }}>{log.action}</span>
              {log.confidence !== undefined && (
                <span style={{ color: "var(--neon-yellow)" }}>
                  conf:{log.confidence.toFixed(2)}
                </span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
