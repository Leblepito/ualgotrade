"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { seededRandom } from "@/lib/rooster-world/random";
import { COLORS } from "@/lib/rooster-world/constants";

function CherryBlossomTree({
  position,
}: {
  position: [number, number, number];
}) {
  const petalsRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (petalsRef.current) {
      petalsRef.current.rotation.y += delta * 0.1;
    }
  });

  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.2, 3, 8]} />
        <meshStandardMaterial color="#5c3a1e" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.5, 0]} castShadow>
        <sphereGeometry args={[2, 12, 12]} />
        <meshStandardMaterial
          color={COLORS.SAKURA_PINK}
          roughness={0.8}
          transparent
          opacity={0.85}
        />
      </mesh>
      <group ref={petalsRef} position={[0, 3, 0]}>
        <Sparkles
          count={15}
          scale={[4, 3, 4]}
          size={2}
          speed={0.5}
          opacity={0.6}
          color={COLORS.SAKURA_DARK}
        />
      </group>
    </group>
  );
}

function BambooCluster({
  position,
}: {
  position: [number, number, number];
}) {
  const stalks = useMemo(() => {
    const rng = seededRandom(1101);
    const s = [];
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const r = 0.3 + rng() * 0.4;
      const h = 4 + rng() * 3;
      const lean = (rng() - 0.5) * 0.15;
      s.push({
        x: Math.cos(angle) * r,
        z: Math.sin(angle) * r,
        height: h,
        lean,
      });
    }
    return s;
  }, []);

  return (
    <group position={position}>
      {stalks.map((s, i) => (
        <mesh
          key={i}
          position={[s.x, s.height / 2, s.z]}
          rotation={[s.lean, 0, s.lean]}
          castShadow
        >
          <cylinderGeometry args={[0.05, 0.07, s.height, 6]} />
          <meshStandardMaterial color={COLORS.BAMBOO} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function ToriiGate({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[-1.5, 2, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.15, 4, 8]} />
        <meshStandardMaterial color={COLORS.TORII_RED} roughness={0.6} />
      </mesh>
      <mesh position={[1.5, 2, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.15, 4, 8]} />
        <meshStandardMaterial color={COLORS.TORII_RED} roughness={0.6} />
      </mesh>
      <mesh position={[0, 4.1, 0]} castShadow>
        <boxGeometry args={[4, 0.2, 0.35]} />
        <meshStandardMaterial color={COLORS.TORII_RED} roughness={0.6} />
      </mesh>
      <mesh position={[0, 3.6, 0]} castShadow>
        <boxGeometry args={[3.2, 0.15, 0.25]} />
        <meshStandardMaterial color={COLORS.TORII_RED} roughness={0.6} />
      </mesh>
    </group>
  );
}

function StoneLantern({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.3, 0.6, 6]} />
        <meshStandardMaterial color={COLORS.LANTERN_STONE} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.4, 6]} />
        <meshStandardMaterial color={COLORS.LANTERN_STONE} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow>
        <boxGeometry args={[0.4, 0.35, 0.4]} />
        <meshStandardMaterial
          color={COLORS.LANTERN_GLOW}
          emissive={COLORS.LANTERN_GLOW}
          emissiveIntensity={0.5}
          transparent
          opacity={0.8}
        />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <coneGeometry args={[0.3, 0.35, 4]} />
        <meshStandardMaterial color={COLORS.LANTERN_STONE} roughness={0.95} />
      </mesh>
    </group>
  );
}

function MiniTemple({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.15, 0]} receiveShadow>
        <boxGeometry args={[6, 0.3, 5]} />
        <meshStandardMaterial color={COLORS.LANTERN_STONE} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[5, 2.4, 4]} />
        <meshStandardMaterial color={COLORS.TEMPLE_WOOD} roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.2, 0]} castShadow>
        <coneGeometry args={[4, 1.5, 4]} />
        <meshStandardMaterial color={COLORS.TEMPLE_ROOF} roughness={0.7} />
      </mesh>
      <mesh position={[0, 4.3, 0]} castShadow>
        <coneGeometry args={[2.5, 1, 4]} />
        <meshStandardMaterial color={COLORS.TEMPLE_ROOF} roughness={0.7} />
      </mesh>
    </group>
  );
}

export function Vegetation() {
  return (
    <group>
      <CherryBlossomTree position={[-8, 0, -5]} />
      <CherryBlossomTree position={[-6, 0, 3]} />
      <CherryBlossomTree position={[7, 0, -8]} />
      <CherryBlossomTree position={[10, 0, 2]} />
      <CherryBlossomTree position={[-3, 0, -12]} />
      <CherryBlossomTree position={[4, 0, 10]} />

      <BambooCluster position={[-15, 0, -10]} />
      <BambooCluster position={[-18, 0, -7]} />
      <BambooCluster position={[-13, 0, -14]} />
      <BambooCluster position={[16, 0, -12]} />
      <BambooCluster position={[18, 0, -8]} />

      <ToriiGate position={[0, 0, -10]} />

      <StoneLantern position={[-4, 0, -7]} />
      <StoneLantern position={[4, 0, -7]} />
      <StoneLantern position={[-2, 0, 8]} />
      <StoneLantern position={[2, 0, 8]} />

      <MiniTemple position={[0, 0, -18]} />
    </group>
  );
}
