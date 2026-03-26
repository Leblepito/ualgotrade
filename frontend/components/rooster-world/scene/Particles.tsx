"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// ── Sakura Petals (Niwatori Village) ──
export function SakuraPetals({ count = 40, area = 30 }: { count?: number; area?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    return Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * area,
      y: 5 + Math.random() * 10,
      z: (Math.random() - 0.5) * area,
      rotSpeed: 0.5 + Math.random() * 2,
      fallSpeed: 0.3 + Math.random() * 0.4,
      swayAmp: 0.5 + Math.random() * 1.5,
      swayFreq: 0.3 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      scale: 0.08 + Math.random() * 0.06,
    }));
  }, [count, area]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const time = state.clock.elapsedTime;

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      // Fall and sway
      p.y -= p.fallSpeed * 0.016;
      if (p.y < -0.5) {
        p.y = 8 + Math.random() * 6;
        p.x = (Math.random() - 0.5) * area;
        p.z = (Math.random() - 0.5) * area;
      }

      dummy.position.set(
        p.x + Math.sin(time * p.swayFreq + p.phase) * p.swayAmp,
        p.y,
        p.z + Math.cos(time * p.swayFreq * 0.7 + p.phase) * p.swayAmp * 0.5
      );
      dummy.rotation.set(
        time * p.rotSpeed,
        time * p.rotSpeed * 0.7,
        Math.sin(time * p.swayFreq + p.phase) * 0.5
      );
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[1, 0.6]} />
      <meshStandardMaterial color="#FFB7C5" side={THREE.DoubleSide} transparent opacity={0.7} roughness={0.8} />
    </instancedMesh>
  );
}

// ── Fireflies (Lotus Springs — visible at night or always for atmosphere) ──
export function Fireflies({ count = 25, area = 20 }: { count?: number; area?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    return Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * area,
      y: 0.5 + Math.random() * 3,
      z: (Math.random() - 0.5) * area,
      speed: 0.3 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      phaseY: Math.random() * Math.PI * 2,
      flickerSpeed: 2 + Math.random() * 4,
      baseScale: 0.03 + Math.random() * 0.02,
    }));
  }, [count, area]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const time = state.clock.elapsedTime;

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      dummy.position.set(
        p.x + Math.sin(time * p.speed + p.phase) * 2,
        p.y + Math.sin(time * p.speed * 0.6 + p.phaseY) * 1,
        p.z + Math.cos(time * p.speed * 0.8 + p.phase) * 2
      );
      // Flicker: scale pulsing
      const flicker = 0.5 + Math.sin(time * p.flickerSpeed + p.phase) * 0.5;
      dummy.scale.setScalar(p.baseScale * (0.3 + flicker * 0.7));
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshStandardMaterial color="#FFFF44" emissive="#FFFF00" emissiveIntensity={2} transparent opacity={0.8} />
    </instancedMesh>
  );
}

// ── Sparks (Bamboo Forge) ──
export function ForgeSparks({
  count = 30,
  origin = [0, 0, 0] as [number, number, number],
}: {
  count?: number;
  origin?: [number, number, number];
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    return Array.from({ length: count }, () => ({
      x: origin[0] + (Math.random() - 0.5) * 2,
      y: origin[1],
      z: origin[2] + (Math.random() - 0.5) * 2,
      vx: (Math.random() - 0.5) * 3,
      vy: 2 + Math.random() * 4,
      vz: (Math.random() - 0.5) * 3,
      life: Math.random(), // 0-1, resets
      maxLife: 0.8 + Math.random() * 0.7,
      scale: 0.02 + Math.random() * 0.015,
    }));
  }, [count, origin]);

  useFrame((_, delta) => {
    if (!meshRef.current) return;

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      p.life += delta;
      if (p.life > p.maxLife) {
        // Reset
        p.life = 0;
        p.x = origin[0] + (Math.random() - 0.5) * 1;
        p.y = origin[1];
        p.z = origin[2] + (Math.random() - 0.5) * 1;
        p.vx = (Math.random() - 0.5) * 3;
        p.vy = 2 + Math.random() * 4;
        p.vz = (Math.random() - 0.5) * 3;
      }

      const t = p.life / p.maxLife;
      p.x += p.vx * delta;
      p.y += p.vy * delta - 4 * delta * t; // gravity
      p.z += p.vz * delta;

      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.scale * (1 - t)); // fade out
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 4, 4]} />
      <meshStandardMaterial color="#FF6600" emissive="#FF4400" emissiveIntensity={3} transparent opacity={0.9} />
    </instancedMesh>
  );
}

// ── Fog (Shadow Temple, Dragon Peak) ──
export function VolumeFog({ count = 15, area = 40 }: { count?: number; area?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    return Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * area,
      y: 0.5 + Math.random() * 2,
      z: (Math.random() - 0.5) * area,
      speed: 0.05 + Math.random() * 0.1,
      phase: Math.random() * Math.PI * 2,
      scale: 3 + Math.random() * 4,
    }));
  }, [count, area]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const time = state.clock.elapsedTime;

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      dummy.position.set(
        p.x + Math.sin(time * p.speed + p.phase) * 5,
        p.y + Math.sin(time * 0.1 + p.phase) * 0.5,
        p.z + Math.cos(time * p.speed * 0.7 + p.phase) * 3
      );
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshStandardMaterial
        color="#888899"
        transparent
        opacity={0.08}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </instancedMesh>
  );
}

// ── Dust Puffs (triggered on footsteps — Arena, general) ──
interface DustPuff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

export function FootstepDust({
  active,
  position,
}: {
  active: boolean;
  position: [number, number, number];
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const puffs = useRef<DustPuff[]>([]);
  const lastSpawn = useRef(0);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const time = state.clock.elapsedTime;

    // Spawn new puffs when active (every 0.3s)
    if (active && time - lastSpawn.current > 0.3) {
      lastSpawn.current = time;
      for (let j = 0; j < 3; j++) {
        puffs.current.push({
          x: position[0] + (Math.random() - 0.5) * 0.3,
          y: position[1] - 0.3,
          z: position[2] + (Math.random() - 0.5) * 0.3,
          vx: (Math.random() - 0.5) * 0.5,
          vy: 0.3 + Math.random() * 0.3,
          vz: (Math.random() - 0.5) * 0.5,
          life: 0,
          maxLife: 0.4 + Math.random() * 0.3,
          scale: 0.04 + Math.random() * 0.03,
        });
      }
      // Limit
      if (puffs.current.length > 20) puffs.current = puffs.current.slice(-20);
    }

    // Update puffs
    const alive = puffs.current.filter((p) => p.life < p.maxLife);
    puffs.current = alive;

    // Clear all instances first
    const maxInstances = 20;
    for (let i = 0; i < maxInstances; i++) {
      dummy.position.set(0, -100, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < Math.min(alive.length, maxInstances); i++) {
      const p = alive[i];
      p.life += delta;
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.z += p.vz * delta;
      p.vy -= delta * 0.5;

      const t = p.life / p.maxLife;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.scale * (1 + t * 2)); // expand
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, 20]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshStandardMaterial color="#C4A882" transparent opacity={0.25} depthWrite={false} />
    </instancedMesh>
  );
}
