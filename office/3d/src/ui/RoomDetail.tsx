import type { Agent, Room } from "../types";

interface RoomDetailProps {
  room: Room;
  agents: Agent[];
  onClose: () => void;
}

export default function RoomDetail({ room, agents, onClose }: RoomDetailProps) {
  return (
    <div className="room-detail-overlay">
      <button className="close-btn" onClick={onClose}>
        x
      </button>

      <h3>{room.name}</h3>
      <div className="meta">
        {room.domain} &middot; {room.status} &middot; created{" "}
        {new Date(room.createdAt).toLocaleDateString()}
      </div>

      <div className="section-title">Agents ({agents.length})</div>
      {agents.length === 0 ? (
        <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>
          No agents assigned to this room.
        </p>
      ) : (
        agents.map((agent) => (
          <div key={agent.id} className="card">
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
              {agent.domain} &middot; score: {agent.promotionScore}
            </div>
            {agent.skills.length > 0 && (
              <div className="card__meta" style={{ marginTop: 4 }}>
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
        ))
      )}

      <div className="section-title">Room Info</div>
      <div style={{ fontSize: "12px", color: "var(--text-muted)", lineHeight: 1.6 }}>
        <p>ID: {room.id}</p>
        <p>Status: {room.status}</p>
        <p>Assigned: {room.assignedAgents.length} agent(s)</p>
      </div>
    </div>
  );
}
