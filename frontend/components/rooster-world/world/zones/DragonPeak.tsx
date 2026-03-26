"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const CX = 0;
const CZ = 60;
const MOUNTAIN_GRAY = "#6B6B6B";
const SNOW_WHITE = "#F0F0FF";
const BONE_WHITE = "#E8E0D0";
const GOLD_LIGHT = "#FFD700";

function CloudCluster({ position, speed }: { position: [number, number, number]; speed: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const startX = useRef(position[0]);

  useFrame((state) => {
    if (groupRef.current) {
      const t = state.clock.elapsedTime;
      groupRef.current.position.x = startX.current + Math.sin(t * speed) * 3;
      groupRef.current.position.y = position[1] + Math.sin(t * speed * 0.7) * 0.5;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[1.2, 8, 8]} />
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.5}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[1, -0.2, 0.3]}>
        <sphereGeometry args={[0.9, 8, 8]} />
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[-0.8, 0.1, -0.2]}>
        <sphereGeometry args={[0.8, 8, 8]} />
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.4}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function DragonSkull({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Main skull */}
      <mesh position={[0, 1.2, 0]} castShadow>
        <sphereGeometry args={[1.5, 10, 10]} />
        <meshStandardMaterial color={BONE_WHITE} roughness={0.85} />
      </mesh>
      {/* Left horn */}
      <mesh position={[-0.8, 2.6, -0.3]} rotation={[0.2, 0, -0.4]} castShadow>
        <coneGeometry args={[0.15, 1.2, 6]} />
        <meshStandardMaterial color={BONE_WHITE} roughness={0.8} />
      </mesh>
      {/* Right horn */}
      <mesh position={[0.8, 2.6, -0.3]} rotation={[0.2, 0, 0.4]} castShadow>
        <coneGeometry args={[0.15, 1.2, 6]} />
        <meshStandardMaterial color={BONE_WHITE} roughness={0.8} />
      </mesh>
      {/* Left eye socket */}
      <mesh position={[-0.5, 1.4, 1.2]}>
        <sphereGeometry args={[0.25, 6, 6]} />
        <meshStandardMaterial color="#111111" roughness={0.9} />
      </mesh>
      {/* Right eye socket */}
      <mesh position={[0.5, 1.4, 1.2]}>
        <sphereGeometry args={[0.25, 6, 6]} />
        <meshStandardMaterial color="#111111" roughness={0.9} />
      </mesh>
      {/* Golden light from eyes */}
      <pointLight
        position={[-0.5, 1.4, 1.3]}
        color={GOLD_LIGHT}
        intensity={1.5}
        distance={6}
      />
      <pointLight
        position={[0.5, 1.4, 1.3]}
        color={GOLD_LIGHT}
        intensity={1.5}
        distance={6}
      />
    </group>
  );
}

export function DragonPeak() {
  const cloudData = useMemo(
    () => [
      { pos: [CX - 6, 8, CZ - 3] as [number, number, number], speed: 0.12 },
      { pos: [CX + 5, 9, CZ + 2] as [number, number, number], speed: 0.09 },
      { pos: [CX - 3, 10, CZ + 5] as [number, number, number], speed: 0.15 },
      { pos: [CX + 8, 7, CZ - 4] as [number, number, number], speed: 0.1 },
      { pos: [CX, 11, CZ] as [number, number, number], speed: 0.08 },
    ],
    [],
  );

  return (
    <group>
      {/* Main mountain */}
      <mesh position={[CX, 3, CZ]} castShadow>
        <coneGeometry args={[10, 12, 8]} />
        <meshStandardMaterial color={MOUNTAIN_GRAY} roughness={0.9} />
      </mesh>

      {/* Snow cap */}
      <mesh position={[CX, 8, CZ]} castShadow>
        <coneGeometry args={[4, 3, 8]} />
        <meshStandardMaterial color={SNOW_WHITE} roughness={0.6} />
      </mesh>

      {/* Clouds drifting slowly */}
      {cloudData.map((c, i) => (
        <CloudCluster key={`cloud-${i}`} position={c.pos} speed={c.speed} />
      ))}

      {/* Dragon skull at base of mountain */}
      <DragonSkull position={[CX + 2, 0, CZ + 8]} />
    </group>
  );
}
