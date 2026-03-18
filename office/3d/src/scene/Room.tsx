import { Text } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { Agent, Room } from "../types";
import AgentAvatar from "./Agent";

interface RoomBoxProps {
  room: Room;
  agents: Agent[];
  position: [number, number, number];
  onClick: () => void;
}

const BOX_W = 5;
const BOX_H = 3.5;
const BOX_D = 4;

export default function RoomBox({ room, agents, position, onClick }: RoomBoxProps) {
  const isActive = room.status === "active";

  const glassColor = isActive ? "#00e5ff" : "#333355";
  const emissive = isActive ? "#00e5ff" : "#111122";
  const emissiveIntensity = isActive ? 0.08 : 0.02;

  const edgesGeo = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(BOX_W, BOX_H, BOX_D)),
    [],
  );

  /** Place agents in a line inside the room. */
  const agentSlots = useMemo(() => {
    const count = agents.length;
    return agents.map((_, i) => {
      const offsetX = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * (BOX_W - 1.6);
      return [offsetX, 0.5, 0] as [number, number, number];
    });
  }, [agents.length]);

  return (
    <group position={position}>
      {/* Glass box */}
      <mesh onClick={onClick}>
        <boxGeometry args={[BOX_W, BOX_H, BOX_D]} />
        <meshPhysicalMaterial
          color={glassColor}
          transmission={0.85}
          roughness={0.1}
          thickness={0.3}
          ior={1.4}
          transparent
          opacity={0.18}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Glowing border wireframe */}
      <lineSegments geometry={edgesGeo}>
        <lineBasicMaterial
          color={isActive ? "#00e5ff" : "#2a2a4a"}
          transparent
          opacity={isActive ? 0.7 : 0.3}
        />
      </lineSegments>

      {/* Room name label */}
      <Text
        position={[0, BOX_H / 2 + 0.4, 0]}
        fontSize={0.35}
        color={isActive ? "#00e5ff" : "#6666aa"}
        anchorX="center"
        anchorY="bottom"
      >
        {room.name.toUpperCase()}
      </Text>

      {/* Domain sub-label */}
      <Text
        position={[0, BOX_H / 2 + 0.1, 0]}
        fontSize={0.18}
        color="#6666aa"
        anchorX="center"
        anchorY="bottom"
      >
        {room.domain}
      </Text>

      {/* Desk mesh inside */}
      <mesh position={[0, 0.25, -0.8]}>
        <boxGeometry args={[2.5, 0.08, 1]} />
        <meshStandardMaterial color="#1a1a3a" metalness={0.5} roughness={0.6} />
      </mesh>

      {/* Monitor on desk */}
      <mesh position={[0, 0.8, -1.1]}>
        <boxGeometry args={[1.4, 0.9, 0.05]} />
        <meshStandardMaterial
          color="#000010"
          emissive={isActive ? "#003344" : "#0a0a1a"}
          emissiveIntensity={0.5}
        />
      </mesh>

      {/* Agents */}
      {agents.map((agent, i) => (
        <AgentAvatar
          key={agent.id}
          agent={agent}
          position={agentSlots[i]}
        />
      ))}
    </group>
  );
}
