"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { seededRandom } from "@/lib/rooster-world/random";

const CX = -35;
const CZ = 20;
const LANTERN_RED = "#FF2222";
const WOOD_BROWN = "#8B6914";
const FABRIC_RED = "#CC2222";

function RedLantern({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <sphereGeometry args={[0.25, 8, 8]} />
        <meshStandardMaterial
          color={LANTERN_RED}
          emissive={LANTERN_RED}
          emissiveIntensity={0.6}
          roughness={0.4}
        />
      </mesh>
      <pointLight color={LANTERN_RED} intensity={0.4} distance={5} />
      {/* String */}
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.4, 4]} />
        <meshStandardMaterial color="#333333" />
      </mesh>
    </group>
  );
}

function MarketStall({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Counter */}
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[2.5, 1, 1.2]} />
        <meshStandardMaterial color={WOOD_BROWN} roughness={0.85} />
      </mesh>
      {/* Roof fabric */}
      <mesh position={[0, 1.8, 0]} castShadow>
        <planeGeometry args={[3, 1.8]} />
        <meshStandardMaterial
          color={FABRIC_RED}
          side={THREE.DoubleSide}
          roughness={0.9}
        />
      </mesh>
      {/* Roof support poles */}
      <mesh position={[-1.2, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 1.3, 6]} />
        <meshStandardMaterial color={WOOD_BROWN} roughness={0.8} />
      </mesh>
      <mesh position={[1.2, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 1.3, 6]} />
        <meshStandardMaterial color={WOOD_BROWN} roughness={0.8} />
      </mesh>
    </group>
  );
}

function SilkCurtain({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const curtainRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (curtainRef.current) {
      curtainRef.current.rotation.y = rotation + Math.sin(state.clock.elapsedTime * 0.8) * 0.05;
    }
  });

  return (
    <mesh ref={curtainRef} position={position} rotation={[0, rotation, 0]} castShadow>
      <planeGeometry args={[1.5, 3]} />
      <meshStandardMaterial
        color="#CC1111"
        side={THREE.DoubleSide}
        transparent
        opacity={0.7}
        roughness={0.6}
      />
    </mesh>
  );
}

function SteamParticles({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);

  const particles = useMemo(() => {
    const rng = seededRandom(601);
    const arr = [];
    for (let i = 0; i < 10; i++) {
      arr.push({
        x: (rng() - 0.5) * 2,
        y: rng() * 2,
        z: (rng() - 0.5) * 2,
        speed: 0.3 + rng() * 0.4,
        phase: rng() * Math.PI * 2,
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
      const yOffset = ((t * p.speed + p.phase) % 3);
      mesh.position.set(
        p.x + Math.sin(t + p.phase) * 0.2,
        yOffset,
        p.z + Math.cos(t + p.phase) * 0.2,
      );
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.max(0, 0.4 - yOffset * 0.13);
    });
  });

  return (
    <group ref={groupRef} position={position}>
      {particles.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]}>
          <sphereGeometry args={[0.08, 6, 6]} />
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

export function DragonMarket() {
  const lanternPositions = useMemo<[number, number, number][]>(
    () => [
      [CX - 2, 3.2, CZ - 2],
      [CX + 2, 3.0, CZ - 2],
      [CX - 3, 3.4, CZ + 2],
      [CX + 3, 3.1, CZ + 2],
      [CX - 1, 3.3, CZ + 5],
      [CX + 1, 3.5, CZ + 5],
      [CX, 3.0, CZ - 5],
      [CX + 4, 3.2, CZ],
    ],
    [],
  );

  return (
    <group>
      {/* Red lanterns */}
      {lanternPositions.map((pos, i) => (
        <RedLantern key={`lantern-${i}`} position={pos} />
      ))}

      {/* Market stalls */}
      <MarketStall position={[CX - 4, 0, CZ - 3]} rotation={0.1} />
      <MarketStall position={[CX + 4, 0, CZ - 3]} rotation={-0.1} />
      <MarketStall position={[CX - 4, 0, CZ + 3]} rotation={0} />
      <MarketStall position={[CX + 4, 0, CZ + 3]} rotation={0.15} />

      {/* Silk curtain strips */}
      <SilkCurtain position={[CX - 6, 1.5, CZ]} rotation={0.3} />
      <SilkCurtain position={[CX + 6, 1.5, CZ]} rotation={-0.3} />

      {/* Steam from street food */}
      <SteamParticles position={[CX - 3, 1.2, CZ - 2]} />
      <SteamParticles position={[CX + 3, 1.2, CZ + 2]} />
    </group>
  );
}
