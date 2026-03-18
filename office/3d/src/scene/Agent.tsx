import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useMemo } from "react";
import * as THREE from "three";
import type { Agent, AgentStatus, AgentType } from "../types";

interface AgentAvatarProps {
  agent: Agent;
  position: [number, number, number];
}

const STATUS_COLORS: Record<AgentStatus, string> = {
  working: "#00e676",
  idle: "#00e5ff",
  sleeping: "#ffd740",
  reviewing: "#b388ff",
  paused: "#888888",
};

const TYPE_BADGES: Record<AgentType, string> = {
  permanent: "P",
  contract: "C",
  temporary: "T",
};

export default function AgentAvatar({ agent, position }: AgentAvatarProps) {
  const groupRef = useRef<THREE.Group>(null);
  const color = STATUS_COLORS[agent.status] ?? "#888888";
  const badge = TYPE_BADGES[agent.type] ?? "?";

  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.25,
        roughness: 0.4,
        metalness: 0.3,
      }),
    [color],
  );

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;

    if (agent.status === "working") {
      // Gentle bob up/down
      groupRef.current.position.y = position[1] + Math.sin(t * 2.5) * 0.08;
    } else if (agent.status === "idle") {
      // Slow rotation
      groupRef.current.rotation.y = t * 0.3;
      groupRef.current.position.y = position[1];
    } else {
      groupRef.current.position.y = position[1];
      groupRef.current.rotation.y = 0;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Body — capsule */}
      <mesh material={mat}>
        <capsuleGeometry args={[0.2, 0.5, 8, 16]} />
      </mesh>

      {/* Head — sphere */}
      <mesh position={[0, 0.55, 0]} material={mat}>
        <sphereGeometry args={[0.18, 16, 16]} />
      </mesh>

      {/* Left arm */}
      <mesh position={[-0.3, 0.1, 0]} material={mat}>
        <cylinderGeometry args={[0.05, 0.05, 0.35, 8]} />
      </mesh>

      {/* Right arm */}
      <mesh position={[0.3, 0.1, 0]} material={mat}>
        <cylinderGeometry args={[0.05, 0.05, 0.35, 8]} />
      </mesh>

      {/* Type badge floating above */}
      <Html
        position={[0, 1.0, 0]}
        center
        distanceFactor={10}
        style={{ pointerEvents: "none" }}
      >
        <span
          style={{
            fontSize: "9px",
            fontWeight: 700,
            color: "#fff",
            background: color,
            borderRadius: "3px",
            padding: "1px 5px",
            opacity: 0.9,
          }}
        >
          {badge}
        </span>
      </Html>

      {/* Name tag */}
      <Html
        position={[0, 0.82, 0]}
        center
        distanceFactor={10}
        style={{ pointerEvents: "none" }}
      >
        <div className="agent-label">{agent.name}</div>
      </Html>
    </group>
  );
}
