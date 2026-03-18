import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

interface SupervisorDeskProps {
  roomPositions: [number, number, number][];
}

export default function SupervisorDesk({ roomPositions }: SupervisorDeskProps) {
  const pulseRef = useRef<THREE.Mesh>(null);

  // Heartbeat glow pulse
  useFrame((state) => {
    if (!pulseRef.current) return;
    const t = state.clock.elapsedTime;
    // Two fast beats then a pause (like a heartbeat)
    const beat = Math.sin(t * 4) * 0.5 + 0.5;
    const scale = 1 + beat * 0.15;
    pulseRef.current.scale.set(scale, scale, scale);

    const mat = pulseRef.current.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = 0.3 + beat * 0.5;
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Large desk surface */}
      <mesh position={[0, 0.6, 0]}>
        <boxGeometry args={[3.5, 0.1, 2]} />
        <meshStandardMaterial color="#101030" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Desk legs */}
      {[[-1.5, 0, -0.8], [1.5, 0, -0.8], [-1.5, 0, 0.8], [1.5, 0, 0.8]].map(
        ([x, , z], i) => (
          <mesh key={i} position={[x, 0.3, z]}>
            <cylinderGeometry args={[0.06, 0.06, 0.6, 8]} />
            <meshStandardMaterial color="#1a1a3a" />
          </mesh>
        ),
      )}

      {/* Center monitor */}
      <mesh position={[0, 1.3, -0.5]}>
        <boxGeometry args={[2, 1.2, 0.05]} />
        <meshStandardMaterial
          color="#000015"
          emissive="#004466"
          emissiveIntensity={0.6}
        />
      </mesh>

      {/* Left monitor */}
      <mesh position={[-1.6, 1.2, -0.3]} rotation={[0, 0.3, 0]}>
        <boxGeometry args={[1.2, 0.8, 0.04]} />
        <meshStandardMaterial
          color="#000015"
          emissive="#220044"
          emissiveIntensity={0.4}
        />
      </mesh>

      {/* Right monitor */}
      <mesh position={[1.6, 1.2, -0.3]} rotation={[0, -0.3, 0]}>
        <boxGeometry args={[1.2, 0.8, 0.04]} />
        <meshStandardMaterial
          color="#000015"
          emissive="#220044"
          emissiveIntensity={0.4}
        />
      </mesh>

      {/* SUPERVISOR floating text */}
      <Text
        position={[0, 2.6, 0]}
        fontSize={0.45}
        color="#b388ff"
        anchorX="center"
        anchorY="bottom"
        fontWeight={700}
      >
        SUPERVISOR
      </Text>

      {/* Pulse ring */}
      <mesh ref={pulseRef} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.8, 2.2, 64]} />
        <meshStandardMaterial
          color="#b388ff"
          emissive="#b388ff"
          emissiveIntensity={0.4}
          transparent
          opacity={0.3}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Connection lines to all rooms (static, subtle) */}
      {roomPositions.map((pos, i) => {
        const pts = [
          new THREE.Vector3(0, 0.05, 0),
          new THREE.Vector3(pos[0], 0.05, pos[2]),
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        return (
          <line key={i} geometry={geo}>
            {/* @ts-expect-error r3f line material */}
            <lineBasicMaterial color="#1a1a3a" transparent opacity={0.2} />
          </line>
        );
      })}
    </group>
  );
}
