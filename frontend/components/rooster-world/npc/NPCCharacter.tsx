"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { getNPCById } from "@/lib/rooster-world/npcs";

// -------------------------------------------------------
// Props
// -------------------------------------------------------
interface NPCCharacterProps {
  npcId: string;
  position: [number, number, number];
  rotation?: number;
  playerPosition: THREE.Vector3 | null;
  onInteract: (npcId: string) => void;
}

// -------------------------------------------------------
// Per-NPC accessory config
// -------------------------------------------------------
interface AccessoryConfig {
  bodyScale: number;
  extras: React.ReactNode;
}

function useAccessories(npcId: string): AccessoryConfig {
  return useMemo(() => {
    switch (npcId) {
      // Sensei Tanaka — white kimono bottom + long beard
      case "sensei_tanaka":
        return {
          bodyScale: 1,
          extras: (
            <group>
              {/* Kimono bottom — white cylinder at hip level */}
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[0.25, 0.3, 0.35, 8]} />
                <meshStandardMaterial color="#F5F5F0" roughness={0.7} />
              </mesh>
              {/* Beard — long thin box under head */}
              <mesh position={[0, 1.25, 0.12]}>
                <boxGeometry args={[0.06, 0.25, 0.04]} />
                <meshStandardMaterial color="#CCCCCC" roughness={0.9} />
              </mesh>
            </group>
          ),
        };

      // Madame Mei — red dress + fan in hand
      case "madame_mei":
        return {
          bodyScale: 1,
          extras: (
            <group>
              {/* Red dress cylinder */}
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[0.22, 0.32, 0.4, 8]} />
                <meshStandardMaterial color="#CC2222" roughness={0.5} metalness={0.1} />
              </mesh>
              {/* Fan in right hand */}
              <mesh position={[0.3, 0.95, 0.1]} rotation={[0, 0, 0.3]}>
                <planeGeometry args={[0.2, 0.15]} />
                <meshStandardMaterial
                  color="#FFD700"
                  side={THREE.DoubleSide}
                  roughness={0.4}
                  metalness={0.3}
                />
              </mesh>
            </group>
          ),
        };

      // Master Kang — larger scale + brown apron box
      case "master_kang":
        return {
          bodyScale: 1.3,
          extras: (
            <group>
              {/* Brown leather apron */}
              <mesh position={[0, 0.75, 0.15]}>
                <boxGeometry args={[0.35, 0.5, 0.05]} />
                <meshStandardMaterial color="#6B3A1F" roughness={0.9} />
              </mesh>
            </group>
          ),
        };

      // Nurse Hana — white uniform + flower in hair
      case "nurse_hana":
        return {
          bodyScale: 1,
          extras: (
            <group>
              {/* White nurse uniform cylinder */}
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[0.22, 0.28, 0.35, 8]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
              </mesh>
              {/* Flower in hair — small pink sphere */}
              <mesh position={[0.15, 1.7, 0]}>
                <sphereGeometry args={[0.06, 8, 8]} />
                <meshStandardMaterial
                  color="#FF69B4"
                  emissive="#FF69B4"
                  emissiveIntensity={0.3}
                />
              </mesh>
            </group>
          ),
        };

      // Farmer Park — straw hat + sack
      case "farmer_park":
        return {
          bodyScale: 1,
          extras: (
            <group>
              {/* Straw hat — flat cylinder on head */}
              <mesh position={[0, 1.8, 0]}>
                <cylinderGeometry args={[0.35, 0.35, 0.06, 12]} />
                <meshStandardMaterial color="#D4A574" roughness={0.9} />
              </mesh>
              <mesh position={[0, 1.84, 0]}>
                <cylinderGeometry args={[0.15, 0.15, 0.1, 8]} />
                <meshStandardMaterial color="#C49A6C" roughness={0.9} />
              </mesh>
              {/* Sack — small box on back */}
              <mesh position={[0, 0.7, -0.2]}>
                <boxGeometry args={[0.18, 0.22, 0.15]} />
                <meshStandardMaterial color="#8B7355" roughness={0.95} />
              </mesh>
            </group>
          ),
        };

      // Sage Ryuu — dark hooded cone + glowing purple eyes
      case "sage_ryuu":
        return {
          bodyScale: 1,
          extras: (
            <group>
              {/* Dark hooded cone over head */}
              <mesh position={[0, 1.75, 0]}>
                <coneGeometry args={[0.22, 0.45, 8]} />
                <meshStandardMaterial color="#1A0A2E" roughness={0.8} />
              </mesh>
              {/* Glowing purple eyes */}
              <mesh position={[-0.06, 1.58, 0.12]}>
                <sphereGeometry args={[0.025, 6, 6]} />
                <meshStandardMaterial
                  color="#CC44FF"
                  emissive="#CC44FF"
                  emissiveIntensity={2}
                />
              </mesh>
              <mesh position={[0.06, 1.58, 0.12]}>
                <sphereGeometry args={[0.025, 6, 6]} />
                <meshStandardMaterial
                  color="#CC44FF"
                  emissive="#CC44FF"
                  emissiveIntensity={2}
                />
              </mesh>
            </group>
          ),
        };

      // Arena Suriya — gold armor cylinder + larger scale
      case "arena_suriya":
        return {
          bodyScale: 1.3,
          extras: (
            <group>
              {/* Gold armor cylinder wrapping the torso */}
              <mesh position={[0, 0.95, 0]}>
                <cylinderGeometry args={[0.32, 0.36, 0.5, 8]} />
                <meshStandardMaterial
                  color="#DAA520"
                  roughness={0.3}
                  metalness={0.7}
                />
              </mesh>
            </group>
          ),
        };

      default:
        return { bodyScale: 1, extras: null };
    }
  }, [npcId]);
}

// -------------------------------------------------------
// Component
// -------------------------------------------------------
export function NPCCharacter({
  npcId,
  position,
  rotation = 0,
  playerPosition,
  onInteract,
}: NPCCharacterProps) {
  const npc = getNPCById(npcId);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Mesh>(null);

  const bodyColor = npc?.bodyColor ?? "#888888";
  const accentColor = npc?.accentColor ?? "#FFD700";
  const npcName = npc?.name ?? "NPC";
  const npcTitle = npc?.title ?? "";
  const accessories = useAccessories(npcId);

  // Distance check
  const isNear = useMemo(() => {
    if (!playerPosition) return false;
    const npcPos = new THREE.Vector3(position[0], position[1], position[2]);
    return playerPosition.distanceTo(npcPos) < 3;
  }, [playerPosition, position]);

  // Random seed per NPC for animation offset
  const animSeed = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < npcId.length; i++) {
      hash = (hash << 5) - hash + npcId.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash) % 1000;
  }, [npcId]);

  // Idle animation: gentle sway + head look
  useFrame((state) => {
    const t = state.clock.elapsedTime;

    if (bodyRef.current) {
      bodyRef.current.rotation.z = Math.sin(t * 0.8 + animSeed) * 0.02;
      bodyRef.current.position.y = Math.sin(t * 1.2 + animSeed * 0.5) * 0.01;
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.5 + animSeed * 1.3) * 0.15;
      headRef.current.rotation.x = Math.sin(t * 0.3 + animSeed * 0.7) * 0.05;
    }
  });

  function handleClick(e: { stopPropagation?: () => void }) {
    if (e.stopPropagation) e.stopPropagation();
    onInteract(npcId);
  }

  return (
    <group
      position={position}
      rotation={[0, rotation, 0]}
      onClick={handleClick}
    >
      {/* Scale wrapper for NPC body size */}
      <group scale={[accessories.bodyScale, accessories.bodyScale, accessories.bodyScale]}>
        <group ref={bodyRef}>
          {/* -- Legs -- */}
          <mesh position={[-0.08, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.035, 0.4, 6]} />
            <meshStandardMaterial color="#8B6914" roughness={0.8} />
          </mesh>
          <mesh position={[0.08, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.035, 0.4, 6]} />
            <meshStandardMaterial color="#8B6914" roughness={0.8} />
          </mesh>

          {/* -- Body -- */}
          <mesh position={[0, 0.7, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.22, 0.6, 8]} />
            <meshStandardMaterial color={bodyColor} roughness={0.6} metalness={0.1} />
          </mesh>

          {/* -- Arms -- */}
          <mesh position={[-0.25, 0.75, 0]} rotation={[0, 0, 0.25]} castShadow>
            <cylinderGeometry args={[0.025, 0.03, 0.35, 6]} />
            <meshStandardMaterial color={bodyColor} roughness={0.7} />
          </mesh>
          <mesh position={[0.25, 0.75, 0]} rotation={[0, 0, -0.25]} castShadow>
            <cylinderGeometry args={[0.025, 0.03, 0.35, 6]} />
            <meshStandardMaterial color={bodyColor} roughness={0.7} />
          </mesh>

          {/* -- Head -- */}
          <mesh ref={headRef} position={[0, 1.15, 0]} castShadow>
            <sphereGeometry args={[0.15, 12, 12]} />
            <meshStandardMaterial color="#FDDBB4" roughness={0.7} />
          </mesh>

          {/* -- NPC-specific accessories -- */}
          {accessories.extras}
        </group>
      </group>

      {/* -- Interaction glow ring when near -- */}
      {isNear && (
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.6 * accessories.bodyScale, 0.05, 8, 32]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={0.9}
            transparent
            opacity={0.7}
          />
        </mesh>
      )}

      {/* -- Nameplate + "Press E" label -- */}
      <Html
        position={[0, 1.4 * accessories.bodyScale + 0.5, 0]}
        center
        distanceFactor={10}
        style={{ pointerEvents: "none" }}
      >
        <div className="text-center whitespace-nowrap select-none">
          <div
            className="text-xs font-bold drop-shadow-lg"
            style={{ color: isNear ? accentColor : "#ffffff" }}
          >
            {npcName}
          </div>
          <div className="text-[9px] font-medium" style={{ color: accentColor, opacity: 0.8 }}>
            {npcTitle}
          </div>
          {isNear && (
            <div className="mt-0.5 text-[9px] font-semibold text-amber-400 animate-pulse">
              Press E
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}
