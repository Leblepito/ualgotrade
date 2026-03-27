"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { seededRandom } from "@/lib/rooster-world/random";

const CX = 30;
const CZ = 25;
const BAMBOO_GREEN = "#228B22";
const FORGE_DARK = "#333333";
const SPARK_ORANGE = "#FF6600";

function BambooStalks({ center }: { center: [number, number, number] }) {
  const stalks = useMemo(() => {
    const rng = seededRandom(501);
    const arr = [];
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2 + (rng() - 0.5) * 0.5;
      const r = 1 + rng() * 6;
      arr.push({
        x: center[0] + Math.cos(angle) * r,
        z: center[2] + Math.sin(angle) * r,
        height: 3 + rng() * 4,
        lean: (rng() - 0.5) * 0.12,
        radius: 0.04 + rng() * 0.03,
      });
    }
    return arr;
  }, [center]);

  return (
    <group>
      {stalks.map((s, i) => (
        <mesh
          key={i}
          position={[s.x, s.height / 2, s.z]}
          rotation={[s.lean, 0, s.lean]}
          castShadow
        >
          <cylinderGeometry args={[s.radius, s.radius * 1.3, s.height, 6]} />
          <meshStandardMaterial color={BAMBOO_GREEN} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function SparkParticles({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);

  const sparks = useMemo(() => {
    const rng = seededRandom(523);
    const arr = [];
    for (let i = 0; i < 12; i++) {
      arr.push({
        x: (rng() - 0.5) * 0.6,
        y: rng() * 1.5,
        z: (rng() - 0.5) * 0.6,
        speed: 0.8 + rng() * 1.2,
        phase: rng() * Math.PI * 2,
        dx: (rng() - 0.5) * 0.5,
        dz: (rng() - 0.5) * 0.5,
      });
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      const s = sparks[i];
      if (!s) return;
      const mesh = child as THREE.Mesh;
      const life = ((t * s.speed + s.phase) % 2);
      mesh.position.set(
        s.x + s.dx * life,
        life * 1.5,
        s.z + s.dz * life,
      );
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.max(0, 0.8 - life * 0.4);
    });
  });

  return (
    <group ref={groupRef} position={position}>
      {sparks.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, s.z]}>
          <sphereGeometry args={[0.03, 4, 4]} />
          <meshStandardMaterial
            color={SPARK_ORANGE}
            emissive={SPARK_ORANGE}
            emissiveIntensity={1.2}
            transparent
            opacity={0.8}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

export function BambooForge() {
  return (
    <group>
      {/* Dense bamboo stalks around the zone */}
      <BambooStalks center={[CX - 6, 0, CZ - 4]} />

      {/* Forge base */}
      <mesh position={[CX, 0.75, CZ - 3]} castShadow receiveShadow>
        <boxGeometry args={[3, 1.5, 2.5]} />
        <meshStandardMaterial color={FORGE_DARK} roughness={0.95} />
      </mesh>

      {/* Forge chimney */}
      <mesh position={[CX + 0.5, 2.5, CZ - 3]} castShadow>
        <boxGeometry args={[1, 2, 1]} />
        <meshStandardMaterial color="#444444" roughness={0.9} />
      </mesh>

      {/* Orange emissive interior */}
      <mesh position={[CX - 0.3, 0.6, CZ - 1.7]}>
        <boxGeometry args={[1.2, 0.8, 0.3]} />
        <meshStandardMaterial
          color="#FF4400"
          emissive="#FF4400"
          emissiveIntensity={1.5}
        />
      </mesh>
      <pointLight
        position={[CX, 1, CZ - 2]}
        color="#FF6600"
        intensity={1.5}
        distance={8}
      />

      {/* Anvil */}
      <group position={[CX + 3, 0, CZ - 2]}>
        {/* Stand */}
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.6, 0.6, 0.5]} />
          <meshStandardMaterial color="#5c3a1e" roughness={0.9} />
        </mesh>
        {/* Anvil top */}
        <mesh position={[0, 0.7, 0]} castShadow>
          <boxGeometry args={[0.8, 0.2, 0.5]} />
          <meshStandardMaterial color="#222222" roughness={0.3} metalness={0.8} />
        </mesh>
      </group>

      {/* Spark particles from forge */}
      <SparkParticles position={[CX, 2, CZ - 3]} />
    </group>
  );
}
