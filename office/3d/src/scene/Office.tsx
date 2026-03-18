import { Stars } from "@react-three/drei";
import type { Agent, Room } from "../types";
import RoomBox from "./Room";
import SupervisorDesk from "./SupervisorDesk";
import DataFlow from "./DataFlow";

interface OfficeProps {
  rooms: Room[];
  agents: Agent[];
  onRoomClick: (roomId: string) => void;
}

/** Lay rooms in a circle of this radius around the center. */
const CIRCLE_RADIUS = 12;

function roomPosition(index: number, total: number): [number, number, number] {
  const angle = (index / Math.max(total, 1)) * Math.PI * 2 - Math.PI / 2;
  return [Math.cos(angle) * CIRCLE_RADIUS, 0, Math.sin(angle) * CIRCLE_RADIUS];
}

export default function Office({ rooms, agents, onRoomClick }: OfficeProps) {
  const activeRoomIds = rooms
    .filter((r) => r.status === "active")
    .map((r) => r.id);

  const roomPositions = rooms.map((_, i) => roomPosition(i, rooms.length));

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.15} color="#8080ff" />
      <pointLight position={[10, 15, 10]} intensity={0.8} color="#00e5ff" />
      <pointLight position={[-10, 15, -10]} intensity={0.6} color="#b388ff" />
      <pointLight position={[0, 8, 0]} intensity={0.4} color="#ffffff" />

      {/* Stars background */}
      <Stars radius={80} depth={60} count={3000} factor={3} saturation={0.2} fade speed={0.5} />

      {/* Dark floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#080818" roughness={0.9} metalness={0.1} />
      </mesh>

      {/* Grid overlay */}
      <gridHelper
        args={[60, 60, "#1a1a3a", "#0e0e24"]}
        position={[0, 0, 0]}
      />

      {/* Center: Supervisor */}
      <SupervisorDesk roomPositions={roomPositions} />

      {/* Rooms in circle */}
      {rooms.map((room, i) => {
        const pos = roomPositions[i];
        const roomAgents = agents.filter((a) => a.currentRoom === room.id);
        return (
          <RoomBox
            key={room.id}
            room={room}
            agents={roomAgents}
            position={pos}
            onClick={() => onRoomClick(room.id)}
          />
        );
      })}

      {/* Data flow lines */}
      <DataFlow
        roomPositions={roomPositions}
        activeRoomIds={activeRoomIds}
        rooms={rooms}
      />
    </>
  );
}
