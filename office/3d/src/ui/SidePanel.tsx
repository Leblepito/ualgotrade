import { useState, useRef, useEffect } from "react";
import type { OfficeState } from "../types";
import AgentCard from "./AgentCard";

type Tab = "rooms" | "agents" | "logs" | "commands";

interface SidePanelProps {
  office: OfficeState;
  onRoomClick: (roomId: string) => void;
}

export default function SidePanel({ office, onRoomClick }: SidePanelProps) {
  const [tab, setTab] = useState<Tab>("rooms");
  const [cmdInput, setCmdInput] = useState("");
  const logsEndRef = useRef<HTMLDivElement>(null);

  const tabs: Tab[] = ["rooms", "agents", "logs", "commands"];

  // Auto-scroll logs
  useEffect(() => {
    if (tab === "logs") logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [office.logs.length, tab]);

  const handleCommand = () => {
    const raw = cmdInput.trim();
    if (!raw) return;

    // Simple command parser
    const parts = raw.split(/\s+/);
    const cmd = parts[0]?.toLowerCase();

    switch (cmd) {
      case "status":
        office.send({ kind: "status" });
        break;
      case "create-room":
        if (parts[1] && parts[2]) {
          office.send({ kind: "create-room", name: parts[1], domain: parts[2] });
        }
        break;
      case "assign":
        if (parts[1] && parts[2]) {
          office.send({ kind: "assign", agentId: parts[1], roomId: parts[2] });
        }
        break;
      case "promote":
        if (parts[1]) {
          office.send({ kind: "promote", agentId: parts[1] });
        }
        break;
      case "talk":
        if (parts[1]) {
          office.send({ kind: "talk", agentId: parts[1], message: parts.slice(2).join(" ") });
        }
        break;
    }
    setCmdInput("");
  };

  return (
    <div className="side-panel">
      {/* Header */}
      <div className="side-panel__header">
        <div className={`connection-dot ${office.connected ? "connection-dot--on" : "connection-dot--off"}`} />
        <h2>u2Algo Office</h2>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {tabs.map((t) => (
          <button
            key={t}
            className={`tab-btn ${tab === t ? "tab-btn--active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="tab-content">
        {tab === "rooms" && (
          <>
            {office.rooms.length === 0 && (
              <p className="card__meta">No rooms yet</p>
            )}
            {office.rooms.map((room) => {
              const agentCount = office.agents.filter(
                (a) => a.currentRoom === room.id,
              ).length;
              return (
                <div
                  key={room.id}
                  className="card"
                  onClick={() => onRoomClick(room.id)}
                >
                  <div className="card__title">
                    <span
                      className={`status-dot status-dot--${room.status === "active" ? "working" : "sleeping"}`}
                    />
                    {room.name}
                  </div>
                  <div className="card__meta">
                    {room.domain} &middot; {agentCount} agent{agentCount !== 1 ? "s" : ""} &middot; {room.status}
                  </div>
                </div>
              );
            })}
          </>
        )}

        {tab === "agents" && (
          <>
            {office.agents.length === 0 && (
              <p className="card__meta">No agents online</p>
            )}
            {office.agents.map((agent) => (
              <AgentCard key={agent.id} agent={agent} />
            ))}
          </>
        )}

        {tab === "logs" && (
          <>
            {office.logs.length === 0 && (
              <p className="card__meta">No logs yet</p>
            )}
            {office.logs.slice(-20).map((log, i) => (
              <div key={i} className={`log-entry log-entry--${log.level}`}>
                {log.text}
              </div>
            ))}
            <div ref={logsEndRef} />
          </>
        )}

        {tab === "commands" && (
          <div style={{ fontSize: "12px", color: "var(--text-muted)", lineHeight: 1.8 }}>
            <p><strong style={{ color: "var(--brand-cyan)" }}>Commands:</strong></p>
            <p><code>status</code> — refresh state</p>
            <p><code>create-room &lt;name&gt; &lt;domain&gt;</code></p>
            <p><code>assign &lt;agentId&gt; &lt;roomId&gt;</code></p>
            <p><code>promote &lt;agentId&gt;</code></p>
            <p><code>talk &lt;agentId&gt; &lt;message&gt;</code></p>
          </div>
        )}
      </div>

      {/* Command input */}
      <div className="command-bar">
        <input
          className="command-input"
          placeholder="Type a command..."
          value={cmdInput}
          onChange={(e) => setCmdInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleCommand()}
        />
      </div>
    </div>
  );
}
