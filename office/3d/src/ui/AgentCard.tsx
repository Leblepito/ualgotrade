import type { Agent } from "../types";

interface AgentCardProps {
  agent: Agent;
}

export default function AgentCard({ agent }: AgentCardProps) {
  return (
    <div className="card">
      <div className="card__title">
        <span className={`status-dot status-dot--${agent.status}`} />
        {agent.name}
        <span
          className={`type-badge type-badge--${agent.type}`}
          style={{ marginLeft: 8 }}
        >
          {agent.type}
        </span>
      </div>

      <div className="card__meta">
        {agent.status} &middot; {agent.domain}
        {agent.currentRoom ? ` &middot; room: ${agent.currentRoom}` : ""}
      </div>

      {agent.skills.length > 0 && (
        <div className="card__meta" style={{ marginTop: 2 }}>
          {agent.skills.join(", ")}
        </div>
      )}

      <div className="progress-bar">
        <div
          className="progress-bar__fill"
          style={{ width: `${Math.min(agent.promotionScore, 100)}%` }}
        />
      </div>
    </div>
  );
}
