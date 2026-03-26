"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const CX = 0;
const CZ = -40;
const SAND_COLOR = "#C2B280";
const STONE_WALL = "#8B8682";
const FLAME_ORANGE = "#FF6600";
const WOOD_BROWN = "#8B6914";

function Torch({ position }: { position: [number, number, number] }) {
  const flameRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (flameRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 4 + position[0]) * 0.15;
      flameRef.current.scale.set(s, s * 1.1, s);
    }
  });

  return (
    <group position={position}>
      {/* Pole */}
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 3, 6]} />
        <meshStandardMaterial color={WOOD_BROWN} roughness={0.85} />
      </mesh>
      {/* Flame */}
      <mesh ref={flameRef} position={[0, 3.2, 0]}>
        <coneGeometry args={[0.2, 0.5, 6]} />
        <meshStandardMaterial
          color={FLAME_ORANGE}
          emissive={FLAME_ORANGE}
          emissiveIntensity={2}
        />
      </mesh>
      <pointLight
        position={[0, 3.2, 0]}
        color={FLAME_ORANGE}
        intensity={1.5}
        distance={8}
      />
    </group>
  );
}

export function PhoenixArena() {
  // 12 wall segments arranged in a circle
  const wallSegments = useMemo(() => {
    const segs = [];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const r = 12;
      segs.push({
        x: CX + Math.cos(angle) * r,
        z: CZ + Math.sin(angle) * r,
        rotY: -angle + Math.PI / 2,
      });
    }
    return segs;
  }, []);

  // 3 tiers of grandstand
  const grandstandTiers = useMemo(() => {
    const tiers = [];
    for (let tier = 0; tier < 3; tier++) {
      const segs = [];
      const r = 14 + tier * 1.5;
      // Only the back half (spectator side)
      for (let i = 0; i < 8; i++) {
        const angle = ((i / 8) * Math.PI) + Math.PI;
        segs.push({
          x: CX + Math.cos(angle) * r,
          z: CZ + Math.sin(angle) * r,
          rotY: -angle + Math.PI / 2,
          y: tier * 0.8,
        });
      }
      tiers.push(segs);
    }
    return tiers;
  }, []);

  return (
    <group>
      {/* Sand floor */}
      <mesh
        position={[CX, 0.01, CZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[11, 32]} />
        <meshStandardMaterial color={SAND_COLOR} roughness={0.95} />
      </mesh>

      {/* Colosseum wall segments */}
      {wallSegments.map((seg, i) => (
        <mesh
          key={`wall-${i}`}
          position={[seg.x, 2, seg.z]}
          rotation={[0, seg.rotY, 0]}
          castShadow
        >
          <boxGeometry args={[6.5, 4, 0.6]} />
          <meshStandardMaterial color={STONE_WALL} roughness={0.9} />
        </mesh>
      ))}

      {/* 4 torches at cardinal points */}
      <Torch position={[CX + 8, 0, CZ]} />
      <Torch position={[CX - 8, 0, CZ]} />
      <Torch position={[CX, 0, CZ + 8]} />
      <Torch position={[CX, 0, CZ - 8]} />

      {/* Grandstand — 3 tiers of steps */}
      {grandstandTiers.map((tier, tIdx) =>
        tier.map((seg, sIdx) => (
          <mesh
            key={`stand-${tIdx}-${sIdx}`}
            position={[seg.x, seg.y + 0.4, seg.z]}
            rotation={[0, seg.rotY, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[5.5, 0.6, 1.2]} />
            <meshStandardMaterial color="#7A7570" roughness={0.85} />
          </mesh>
        )),
      )}
    </group>
  );
}
