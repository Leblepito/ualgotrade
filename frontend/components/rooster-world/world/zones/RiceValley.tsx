"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const CX = -30;
const CZ = -25;
const PADDY_GREEN = "#5A8A4A";
const WATER_BLUE = "#4499BB";
const WOOD_BROWN = "#8B6914";

function RicePaddy({ position, width, depth }: {
  position: [number, number, number];
  width: number;
  depth: number;
}) {
  return (
    <group position={position}>
      {/* Water underneath */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial
          color={WATER_BLUE}
          transparent
          opacity={0.5}
          roughness={0.2}
        />
      </mesh>
      {/* Green rice surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial
          color={PADDY_GREEN}
          transparent
          opacity={0.7}
          roughness={0.9}
        />
      </mesh>
    </group>
  );
}

function WaterMill({ position }: { position: [number, number, number] }) {
  const wheelRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (wheelRef.current) {
      wheelRef.current.rotation.z -= delta * 0.4;
    }
  });

  return (
    <group position={position}>
      {/* Mill house */}
      <mesh position={[0, 1, 0]} castShadow>
        <boxGeometry args={[2, 2, 1.5]} />
        <meshStandardMaterial color={WOOD_BROWN} roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.4, 0]} castShadow>
        <coneGeometry args={[1.5, 1, 4]} />
        <meshStandardMaterial color="#5c3a1e" roughness={0.8} />
      </mesh>

      {/* Water wheel */}
      <group ref={wheelRef} position={[-1.3, 0.8, 0]}>
        {/* Central cylinder */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.8, 0.8, 0.2, 12]} />
          <meshStandardMaterial color={WOOD_BROWN} roughness={0.8} />
        </mesh>
        {/* 4 paddles */}
        {[0, 1, 2, 3].map((i) => {
          const angle = (i / 4) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[
                Math.cos(angle) * 0.6,
                Math.sin(angle) * 0.6,
                0,
              ]}
              rotation={[0, 0, angle]}
            >
              <boxGeometry args={[0.5, 0.08, 0.18]} />
              <meshStandardMaterial color={WOOD_BROWN} roughness={0.85} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function WoodenBridge({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Planks */}
      <mesh position={[0, 0.3, 0]} receiveShadow castShadow>
        <boxGeometry args={[3, 0.1, 1.2]} />
        <meshStandardMaterial color={WOOD_BROWN} roughness={0.85} />
      </mesh>
      {/* Rails */}
      <mesh position={[-1.4, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 3, 6]} />
        <meshStandardMaterial color={WOOD_BROWN} roughness={0.8} />
      </mesh>
      <mesh position={[1.4, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 3, 6]} />
        <meshStandardMaterial color={WOOD_BROWN} roughness={0.8} />
      </mesh>
      {/* Vertical supports */}
      {[-1, 0, 1].map((i) => (
        <group key={i}>
          <mesh position={[-1.4, 0.45, i * 1]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.5, 4]} />
            <meshStandardMaterial color={WOOD_BROWN} roughness={0.8} />
          </mesh>
          <mesh position={[1.4, 0.45, i * 1]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.5, 4]} />
            <meshStandardMaterial color={WOOD_BROWN} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function RiceValley() {
  const channelPositions = useMemo<[number, number, number][]>(
    () => [
      [CX - 2, 0.01, CZ - 6],
      [CX + 5, 0.01, CZ - 2],
      [CX - 4, 0.01, CZ + 3],
    ],
    [],
  );

  return (
    <group>
      {/* Rice paddies — 4 grid sections */}
      <RicePaddy position={[CX - 5, 0, CZ - 4]} width={6} depth={5} />
      <RicePaddy position={[CX + 3, 0, CZ - 4]} width={5} depth={5} />
      <RicePaddy position={[CX - 5, -0.15, CZ + 3]} width={6} depth={5} />
      <RicePaddy position={[CX + 3, -0.15, CZ + 3]} width={5} depth={5} />

      {/* Water mill */}
      <WaterMill position={[CX + 8, 0, CZ - 6]} />

      {/* Wooden bridge */}
      <WoodenBridge position={[CX, 0, CZ - 1]} rotation={Math.PI / 2} />

      {/* Irrigation channels — thin blue strips */}
      {channelPositions.map((pos, i) => (
        <mesh
          key={`channel-${i}`}
          position={pos}
          rotation={[-Math.PI / 2, 0, i % 2 === 0 ? 0 : Math.PI / 2]}
          receiveShadow
        >
          <planeGeometry args={[0.4, 8]} />
          <meshStandardMaterial
            color={WATER_BLUE}
            transparent
            opacity={0.6}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
}
