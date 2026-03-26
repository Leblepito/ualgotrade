"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const CX = 0;
const CZ = 40;
const POOL_BLUE = "#4488CC";
const LOTUS_PINK = "#FF88AA";
const STONE_GRAY = "#888888";

function HotSpringPool({ position, radius }: { position: [number, number, number]; radius: number }) {
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[radius, 24]} />
        <meshStandardMaterial
          color={POOL_BLUE}
          transparent
          opacity={0.6}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

function SteamCloud({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);

  const particles = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 8; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 2,
        y: Math.random() * 1.5,
        z: (Math.random() - 0.5) * 2,
        speed: 0.2 + Math.random() * 0.3,
        phase: Math.random() * Math.PI * 2,
        size: 0.1 + Math.random() * 0.15,
      });
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      const p = particles[i];
      if (!p) return;
      const mesh = child as THREE.Mesh;
      const yOffset = ((t * p.speed + p.phase) % 2.5);
      mesh.position.set(
        p.x + Math.sin(t * 0.5 + p.phase) * 0.3,
        yOffset,
        p.z + Math.cos(t * 0.5 + p.phase) * 0.3,
      );
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.max(0, 0.35 - yOffset * 0.14);
    });
  });

  return (
    <group ref={groupRef} position={position}>
      {particles.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]}>
          <sphereGeometry args={[p.size, 6, 6]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0.3}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function LotusFlower({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Flat petal circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.3, 8]} />
        <meshStandardMaterial
          color={LOTUS_PINK}
          side={THREE.DoubleSide}
          roughness={0.6}
        />
      </mesh>
      {/* Center bud */}
      <mesh position={[0, 0.05, 0]}>
        <sphereGeometry args={[0.08, 6, 6]} />
        <meshStandardMaterial color="#FFDD44" roughness={0.5} />
      </mesh>
    </group>
  );
}

function SteppingStone({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[0.35, 8]} />
      <meshStandardMaterial color={STONE_GRAY} roughness={0.95} />
    </mesh>
  );
}

export function LotusSpring() {
  const lotusPositions = useMemo<[number, number, number][]>(
    () => [
      [CX - 2.5, 0.02, CZ - 3],
      [CX + 1.5, 0.02, CZ - 2.5],
      [CX - 1, 0.02, CZ + 3],
      [CX + 3, 0.02, CZ + 2],
      [CX - 3.5, 0.02, CZ + 1],
      [CX + 0.5, 0.02, CZ - 5],
    ],
    [],
  );

  const stonePositions = useMemo<[number, number, number][]>(
    () => [
      [CX - 5, 0.03, CZ - 4],
      [CX - 4, 0.03, CZ - 2.5],
      [CX - 3.5, 0.03, CZ - 1],
      [CX - 3, 0.03, CZ + 0.5],
      [CX - 2.5, 0.03, CZ + 2],
      [CX - 2, 0.03, CZ + 3.5],
      [CX - 1, 0.03, CZ + 5],
      [CX, 0.03, CZ + 6.5],
    ],
    [],
  );

  return (
    <group>
      {/* 3 hot spring pools */}
      <HotSpringPool position={[CX - 2, -0.05, CZ - 2]} radius={3} />
      <HotSpringPool position={[CX + 4, -0.05, CZ + 2]} radius={2.5} />
      <HotSpringPool position={[CX - 1, -0.05, CZ + 5]} radius={2} />

      {/* Steam above each pool */}
      <SteamCloud position={[CX - 2, 0.1, CZ - 2]} />
      <SteamCloud position={[CX + 4, 0.1, CZ + 2]} />
      <SteamCloud position={[CX - 1, 0.1, CZ + 5]} />

      {/* Lotus flowers on water surface */}
      {lotusPositions.map((pos, i) => (
        <LotusFlower key={`lotus-${i}`} position={pos} />
      ))}

      {/* Stone stepping path */}
      {stonePositions.map((pos, i) => (
        <SteppingStone key={`stone-${i}`} position={pos} />
      ))}
    </group>
  );
}
