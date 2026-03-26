"use client";

import * as THREE from "three";

const CX = 35;
const CZ = -30;
const TEMPLE_PURPLE = "#2D1B69";
const DARK_STONE = "#333340";
const PURPLE_LIGHT = "#8844FF";
const FOG_GRAY = "#444455";

function DragonStatue({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Body — stacked spheres */}
      <mesh position={[0, 0.6, 0]} castShadow>
        <sphereGeometry args={[0.6, 8, 8]} />
        <meshStandardMaterial color={DARK_STONE} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow>
        <sphereGeometry args={[0.45, 8, 8]} />
        <meshStandardMaterial color={DARK_STONE} roughness={0.95} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 2.0, 0.2]} castShadow>
        <coneGeometry args={[0.35, 0.6, 6]} />
        <meshStandardMaterial color={DARK_STONE} roughness={0.9} />
      </mesh>
      {/* Horns */}
      <mesh position={[-0.2, 2.4, 0]} rotation={[0, 0, -0.4]} castShadow>
        <coneGeometry args={[0.06, 0.5, 4]} />
        <meshStandardMaterial color={DARK_STONE} roughness={0.9} />
      </mesh>
      <mesh position={[0.2, 2.4, 0]} rotation={[0, 0, 0.4]} castShadow>
        <coneGeometry args={[0.06, 0.5, 4]} />
        <meshStandardMaterial color={DARK_STONE} roughness={0.9} />
      </mesh>
    </group>
  );
}

export function ShadowTemple() {
  return (
    <group>
      {/* Temple base */}
      <mesh position={[CX, 0.4, CZ - 3]} castShadow receiveShadow>
        <boxGeometry args={[6, 0.8, 5]} />
        <meshStandardMaterial color={DARK_STONE} roughness={0.9} />
      </mesh>

      {/* Temple walls */}
      <mesh position={[CX, 2.2, CZ - 3]} castShadow>
        <boxGeometry args={[5, 3, 4]} />
        <meshStandardMaterial color="#1A1A2E" roughness={0.85} />
      </mesh>

      {/* Pyramid roof */}
      <mesh position={[CX, 4.5, CZ - 3]} castShadow>
        <coneGeometry args={[4, 2, 4]} />
        <meshStandardMaterial color={TEMPLE_PURPLE} roughness={0.7} />
      </mesh>

      {/* Dragon statues flanking entrance */}
      <DragonStatue position={[CX - 4, 0, CZ]} rotation={0.3} />
      <DragonStatue position={[CX + 4, 0, CZ]} rotation={-0.3} />

      {/* Purple spot lights */}
      <pointLight
        position={[CX - 3, 2, CZ - 1]}
        color={PURPLE_LIGHT}
        intensity={2}
        distance={10}
      />
      <pointLight
        position={[CX + 3, 2, CZ - 1]}
        color={PURPLE_LIGHT}
        intensity={2}
        distance={10}
      />

      {/* Heavy fog — large semi-transparent sphere */}
      <mesh position={[CX, 2, CZ - 2]}>
        <sphereGeometry args={[12, 16, 16]} />
        <meshStandardMaterial
          color={FOG_GRAY}
          transparent
          opacity={0.06}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>
      {/* Closer fog layer */}
      <mesh position={[CX, 1, CZ - 3]}>
        <sphereGeometry args={[8, 12, 12]} />
        <meshStandardMaterial
          color={PURPLE_LIGHT}
          transparent
          opacity={0.04}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
