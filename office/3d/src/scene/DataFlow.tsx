import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Room } from "../types";

interface DataFlowProps {
  roomPositions: [number, number, number][];
  activeRoomIds: string[];
  rooms: Room[];
}

/** Number of particles per active line. */
const PARTICLES_PER_LINE = 6;

/**
 * Animated data-flow lines from center (supervisor) to active rooms,
 * with particles streaming along each line.
 */
export default function DataFlow({ roomPositions, activeRoomIds, rooms }: DataFlowProps) {
  const particlesRef = useRef<THREE.Points>(null);
  const center = new THREE.Vector3(0, 1.5, 0);

  // Build arrays: one line + particles per active room
  const activeIndices = rooms
    .map((r, i) => ({ id: r.id, idx: i }))
    .filter((r) => activeRoomIds.includes(r.id));

  const lineCount = activeIndices.length;
  const totalParticles = lineCount * PARTICLES_PER_LINE;

  // Line points
  const linePoints: THREE.Vector3[] = [];
  for (const { idx } of activeIndices) {
    const [x, , z] = roomPositions[idx];
    linePoints.push(center.clone());
    linePoints.push(new THREE.Vector3(x, 1.5, z));
  }

  // Particle positions buffer
  const particlePositions = new Float32Array(totalParticles * 3);
  const particleColors = new Float32Array(totalParticles * 3);

  // Pre-fill colors with cyan->purple gradient
  const cyan = new THREE.Color("#00e5ff");
  const purple = new THREE.Color("#b388ff");
  for (let i = 0; i < totalParticles; i++) {
    const t = (i % PARTICLES_PER_LINE) / PARTICLES_PER_LINE;
    const c = cyan.clone().lerp(purple, t);
    particleColors[i * 3] = c.r;
    particleColors[i * 3 + 1] = c.g;
    particleColors[i * 3 + 2] = c.b;
  }

  useFrame((state) => {
    if (!particlesRef.current) return;
    const posAttr = particlesRef.current.geometry.getAttribute("position");
    if (!posAttr) return;
    const arr = posAttr.array as Float32Array;
    const t = state.clock.elapsedTime;

    for (let lineIdx = 0; lineIdx < lineCount; lineIdx++) {
      const [ex, , ez] = roomPositions[activeIndices[lineIdx].idx];
      for (let p = 0; p < PARTICLES_PER_LINE; p++) {
        const idx = lineIdx * PARTICLES_PER_LINE + p;
        // Phase: spread particles along the line, moving over time
        const phase = ((p / PARTICLES_PER_LINE + t * 0.3) % 1);
        arr[idx * 3] = center.x + (ex - center.x) * phase;
        arr[idx * 3 + 1] = 1.5 + Math.sin(phase * Math.PI) * 0.4;
        arr[idx * 3 + 2] = center.z + (ez - center.z) * phase;
      }
    }
    posAttr.needsUpdate = true;
  });

  if (lineCount === 0) return null;

  return (
    <group>
      {/* Lines from center to rooms */}
      {activeIndices.map(({ id, idx }) => {
        const [x, , z] = roomPositions[idx];
        const pts = [center, new THREE.Vector3(x, 1.5, z)];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        return (
          <line key={id} geometry={geo}>
            {/* @ts-expect-error r3f line material */}
            <lineBasicMaterial color="#1a3a5a" transparent opacity={0.4} />
          </line>
        );
      })}

      {/* Animated particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            array={particlePositions}
            count={totalParticles}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-color"
            array={particleColors}
            count={totalParticles}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.12}
          vertexColors
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
}
