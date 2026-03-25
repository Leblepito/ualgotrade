"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { AnimationState, RoosterAppearance } from "@/lib/rooster-world/types";

interface RoosterModelProps {
  appearance: RoosterAppearance;
  animation: AnimationState;
}

export function RoosterModel({ appearance, animation }: RoosterModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const headRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    if (animation === "walk" || animation === "run") {
      const speed = animation === "run" ? 8 : 5;
      const amplitude = animation === "run" ? 0.4 : 0.25;
      if (leftLegRef.current)
        leftLegRef.current.rotation.x = Math.sin(t * speed) * amplitude;
      if (rightLegRef.current)
        rightLegRef.current.rotation.x = Math.sin(t * speed + Math.PI) * amplitude;
      if (groupRef.current)
        groupRef.current.position.y = Math.abs(Math.sin(t * speed * 2)) * 0.05;
    } else {
      if (leftLegRef.current)
        leftLegRef.current.rotation.x *= 0.9;
      if (rightLegRef.current)
        rightLegRef.current.rotation.x *= 0.9;
    }

    if (headRef.current) {
      if (animation === "peck") {
        headRef.current.rotation.x = Math.sin(t * 10) * 0.5 - 0.3;
      } else if (animation === "idle") {
        headRef.current.rotation.x = Math.sin(t * 1.5) * 0.05;
        headRef.current.rotation.z = Math.sin(t * 0.8) * 0.03;
      } else {
        headRef.current.rotation.x = Math.sin(t * 3) * 0.08 - 0.05;
      }
    }

    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * 2) * 0.05;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Body */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <sphereGeometry args={[0.4, 12, 10]} />
        <meshStandardMaterial color={appearance.bodyColor} roughness={0.7} />
      </mesh>

      {/* Chest */}
      <mesh position={[0, 0.45, 0.15]} castShadow>
        <sphereGeometry args={[0.32, 10, 8]} />
        <meshStandardMaterial color={appearance.bodyColor} roughness={0.75} />
      </mesh>

      {/* Head Group */}
      <group ref={headRef} position={[0, 1, 0.2]}>
        {/* Head */}
        <mesh castShadow>
          <sphereGeometry args={[0.2, 10, 10]} />
          <meshStandardMaterial color={appearance.bodyColor} roughness={0.6} />
        </mesh>

        {/* Comb */}
        <mesh position={[0, 0.2, 0]} castShadow>
          <boxGeometry args={[0.04, 0.2, 0.2]} />
          <meshStandardMaterial color={appearance.combColor} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.22, 0.05]} castShadow>
          <boxGeometry args={[0.04, 0.15, 0.15]} />
          <meshStandardMaterial color={appearance.combColor} roughness={0.5} />
        </mesh>

        {/* Beak */}
        <mesh position={[0, -0.02, 0.22]} rotation={[0.3, 0, 0]} castShadow>
          <coneGeometry args={[0.06, 0.15, 4]} />
          <meshStandardMaterial color={appearance.beakColor} roughness={0.4} />
        </mesh>

        {/* Wattle */}
        <mesh position={[0, -0.12, 0.15]} castShadow>
          <sphereGeometry args={[0.06, 6, 6]} />
          <meshStandardMaterial color={appearance.combColor} roughness={0.5} />
        </mesh>

        {/* Eyes */}
        <mesh position={[0.12, 0.05, 0.12]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[-0.12, 0.05, 0.12]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[0.12, 0.055, 0.14]}>
          <sphereGeometry args={[0.015, 6, 6]} />
          <meshStandardMaterial color="#fff" />
        </mesh>
        <mesh position={[-0.12, 0.055, 0.14]}>
          <sphereGeometry args={[0.015, 6, 6]} />
          <meshStandardMaterial color="#fff" />
        </mesh>
      </group>

      {/* Neck */}
      <mesh position={[0, 0.8, 0.15]} castShadow>
        <cylinderGeometry args={[0.1, 0.15, 0.3, 8]} />
        <meshStandardMaterial color={appearance.bodyColor} roughness={0.7} />
      </mesh>

      {/* Tail feathers */}
      <group ref={tailRef} position={[0, 0.7, -0.35]}>
        {[
          [-0.08, 0.15, -0.1, 0.5],
          [0, 0.2, -0.15, 0.3],
          [0.08, 0.15, -0.1, -0.5],
          [-0.04, 0.1, -0.05, 0.8],
          [0.04, 0.1, -0.05, -0.8],
        ].map(([x, y, z, rotZ], i) => (
          <mesh
            key={i}
            position={[x!, y!, z!]}
            rotation={[-0.6, 0, rotZ! * 0.3]}
            castShadow
          >
            <boxGeometry args={[0.03, 0.4, 0.08]} />
            <meshStandardMaterial color={appearance.tailColor} roughness={0.6} />
          </mesh>
        ))}
      </group>

      {/* Wings */}
      <mesh position={[0.35, 0.55, -0.05]} rotation={[0, 0, -0.3]} castShadow>
        <boxGeometry args={[0.05, 0.3, 0.3]} />
        <meshStandardMaterial color={appearance.bodyColor} roughness={0.7} />
      </mesh>
      <mesh position={[-0.35, 0.55, -0.05]} rotation={[0, 0, 0.3]} castShadow>
        <boxGeometry args={[0.05, 0.3, 0.3]} />
        <meshStandardMaterial color={appearance.bodyColor} roughness={0.7} />
      </mesh>

      {/* Left Leg */}
      <mesh ref={leftLegRef} position={[0.12, 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.35, 6]} />
        <meshStandardMaterial color={appearance.legColor} roughness={0.5} />
      </mesh>

      {/* Right Leg */}
      <mesh ref={rightLegRef} position={[-0.12, 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.35, 6]} />
        <meshStandardMaterial color={appearance.legColor} roughness={0.5} />
      </mesh>

      {/* Feet */}
      <mesh position={[0.12, 0, 0.04]}>
        <boxGeometry args={[0.08, 0.02, 0.12]} />
        <meshStandardMaterial color={appearance.legColor} roughness={0.5} />
      </mesh>
      <mesh position={[-0.12, 0, 0.04]}>
        <boxGeometry args={[0.08, 0.02, 0.12]} />
        <meshStandardMaterial color={appearance.legColor} roughness={0.5} />
      </mesh>
    </group>
  );
}
