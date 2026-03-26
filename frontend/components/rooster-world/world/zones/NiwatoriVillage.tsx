"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const ZONE_CENTER: [number, number, number] = [0, 0, 0];
const SAKURA_PINK = "#FFB7C5";
const HOUSE_WOOD = "#8B6914";
const ROOF_RED = "#8B0000";
const STONE_GRAY = "#666666";
const LANTERN_GLOW = "#FFAA00";
const TORII_RED = "#CC3333";

function SakuraTree({ position }: { position: [number, number, number] }) {
  const canopyRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (canopyRef.current) {
      canopyRef.current.rotation.y += delta * 0.05;
    }
  });

  return (
    <group position={position}>
      {/* Trunk */}
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.18, 3, 8]} />
        <meshStandardMaterial color="#5c3a1e" roughness={0.9} />
      </mesh>
      {/* Canopy — 3 overlapping pink spheres */}
      <group ref={canopyRef} position={[0, 3.5, 0]}>
        <mesh position={[0, 0, 0]} castShadow>
          <sphereGeometry args={[1.6, 10, 10]} />
          <meshStandardMaterial
            color={SAKURA_PINK}
            roughness={0.8}
            transparent
            opacity={0.85}
          />
        </mesh>
        <mesh position={[-0.8, 0.3, 0.5]} castShadow>
          <sphereGeometry args={[1.2, 10, 10]} />
          <meshStandardMaterial
            color={SAKURA_PINK}
            roughness={0.8}
            transparent
            opacity={0.8}
          />
        </mesh>
        <mesh position={[0.7, -0.2, -0.6]} castShadow>
          <sphereGeometry args={[1.3, 10, 10]} />
          <meshStandardMaterial
            color={SAKURA_PINK}
            roughness={0.8}
            transparent
            opacity={0.82}
          />
        </mesh>
      </group>
    </group>
  );
}

function WoodenHouse({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Walls */}
      <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[3, 2.4, 2.5]} />
        <meshStandardMaterial color={HOUSE_WOOD} roughness={0.85} />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 3, 0]} castShadow>
        <coneGeometry args={[2.5, 1.5, 4]} />
        <meshStandardMaterial color={ROOF_RED} roughness={0.7} />
      </mesh>
    </group>
  );
}

function LanternPost({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Pole */}
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 2.4, 6]} />
        <meshStandardMaterial color="#444444" roughness={0.9} />
      </mesh>
      {/* Lantern box */}
      <mesh position={[0, 2.6, 0]} castShadow>
        <boxGeometry args={[0.3, 0.35, 0.3]} />
        <meshStandardMaterial
          color={LANTERN_GLOW}
          emissive={LANTERN_GLOW}
          emissiveIntensity={0.8}
          transparent
          opacity={0.9}
        />
      </mesh>
      <pointLight position={[0, 2.6, 0]} color={LANTERN_GLOW} intensity={0.6} distance={6} />
    </group>
  );
}

export function NiwatoriVillage() {
  const cx = ZONE_CENTER[0];
  const cz = ZONE_CENTER[2];

  const treePositions = useMemo<[number, number, number][]>(
    () => [
      [cx - 12, 0, cz - 8],
      [cx + 10, 0, cz - 10],
      [cx - 8, 0, cz + 6],
      [cx + 14, 0, cz + 4],
      [cx + 3, 0, cz - 15],
    ],
    [cx, cz],
  );

  return (
    <group>
      {/* Sakura trees */}
      {treePositions.map((pos, i) => (
        <SakuraTree key={`sakura-${i}`} position={pos} />
      ))}

      {/* Wooden houses */}
      <WoodenHouse position={[cx + 8, 0, cz + 4]} rotation={0.2} />
      <WoodenHouse position={[cx - 10, 0, cz + 6]} rotation={-0.15} />
      <WoodenHouse position={[cx + 6, 0, cz - 6]} rotation={0.4} />

      {/* Stone path */}
      <mesh
        position={[cx, 0.02, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[2.5, 20]} />
        <meshStandardMaterial color={STONE_GRAY} roughness={0.95} />
      </mesh>

      {/* Lantern posts */}
      <LanternPost position={[cx - 3, 0, cz - 5]} />
      <LanternPost position={[cx + 3, 0, cz - 5]} />
      <LanternPost position={[cx - 3, 0, cz + 8]} />
      <LanternPost position={[cx + 3, 0, cz + 8]} />

      {/* Torii gate at entrance */}
      <group position={[cx, 0, cz - 18]}>
        <mesh position={[-1.5, 2, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.15, 4, 8]} />
          <meshStandardMaterial color={TORII_RED} roughness={0.6} />
        </mesh>
        <mesh position={[1.5, 2, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.15, 4, 8]} />
          <meshStandardMaterial color={TORII_RED} roughness={0.6} />
        </mesh>
        <mesh position={[0, 4.1, 0]} castShadow>
          <boxGeometry args={[4, 0.2, 0.35]} />
          <meshStandardMaterial color={TORII_RED} roughness={0.6} />
        </mesh>
        <mesh position={[0, 3.6, 0]} castShadow>
          <boxGeometry args={[3.2, 0.15, 0.25]} />
          <meshStandardMaterial color={TORII_RED} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}
