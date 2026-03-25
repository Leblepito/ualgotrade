"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";
import type { NPC } from "@/lib/rooster-world/types";

const NPC_COLORS: Record<NPC["npc_type"], string> = {
  merchant: "#00ff88",
  trainer: "#00f0ff",
  healer: "#ff69b4",
  quest_giver: "#FFD700",
};

const NPC_ICONS: Record<NPC["npc_type"], string> = {
  merchant: "Shop",
  trainer: "Train",
  healer: "Heal",
  quest_giver: "Quest",
};

/** Default NPC positions for village_square zone */
export const DEFAULT_VILLAGE_NPCS: Omit<NPC, "dialogue" | "inventory">[] = [
  { npc_id: "npc_village_elder", name: "Elder Tanaka", npc_type: "quest_giver", zone: "village_square", position_x: 5, position_y: 0, position_z: 5 },
  { npc_id: "npc_bamboo_merchant", name: "Bamboo Li", npc_type: "merchant", zone: "bamboo_forest", position_x: 15, position_y: 0, position_z: 20 },
  { npc_id: "npc_temple_monk", name: "Monk Satori", npc_type: "trainer", zone: "mountain_temple", position_x: 30, position_y: 2, position_z: 35 },
  { npc_id: "npc_river_fisher", name: "Old Man Koi", npc_type: "merchant", zone: "river_valley", position_x: -10, position_y: 0, position_z: -15 },
  { npc_id: "npc_rice_farmer", name: "Farmer Hana", npc_type: "merchant", zone: "rice_paddies", position_x: -20, position_y: 0, position_z: 10 },
  { npc_id: "npc_onsen_keeper", name: "Keeper Yuki", npc_type: "healer", zone: "hot_springs", position_x: 25, position_y: 0, position_z: -25 },
  { npc_id: "npc_night_vendor", name: "Shadow Chef", npc_type: "merchant", zone: "night_market", position_x: -5, position_y: 0, position_z: -30 },
  { npc_id: "npc_arena_master", name: "Master Tori", npc_type: "trainer", zone: "arena", position_x: 0, position_y: 0, position_z: 45 },
];

function NPCModel({
  npc,
  isNear,
  onClick,
}: {
  npc: Pick<NPC, "npc_id" | "name" | "npc_type" | "position_x" | "position_y" | "position_z">;
  isNear: boolean;
  onClick: () => void;
}) {
  const glowRef = useRef<THREE.Mesh>(null);
  const bodyColor = NPC_COLORS[npc.npc_type];

  useFrame((_, delta) => {
    if (glowRef.current && isNear) {
      glowRef.current.rotation.y += delta * 1.5;
    }
  });

  return (
    <group position={[npc.position_x, npc.position_y, npc.position_z]} onClick={onClick}>
      {isNear && (
        <mesh ref={glowRef} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.6, 0.06, 8, 32]} />
          <meshStandardMaterial color={bodyColor} emissive={bodyColor} emissiveIntensity={0.8} transparent opacity={0.7} />
        </mesh>
      )}
      {/* Legs */}
      <mesh position={[-0.12, 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.7, 6]} />
        <meshStandardMaterial color="#8B6914" roughness={0.8} />
      </mesh>
      <mesh position={[0.12, 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.7, 6]} />
        <meshStandardMaterial color="#8B6914" roughness={0.8} />
      </mesh>
      {/* Body */}
      <mesh position={[0, 0.95, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.32, 0.9, 8]} />
        <meshStandardMaterial color={bodyColor} roughness={0.6} metalness={0.1} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.6, 0]} castShadow>
        <sphereGeometry args={[0.26, 12, 12]} />
        <meshStandardMaterial color="#FDDBB4" roughness={0.7} />
      </mesh>
      {/* Hat */}
      <mesh position={[0, 1.92, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.18, 8]} />
        <meshStandardMaterial color={bodyColor} roughness={0.5} metalness={0.2} />
      </mesh>
      {/* Nameplate */}
      <Billboard position={[0, 2.4, 0]}>
        <Text fontSize={0.18} color={isNear ? bodyColor : "#ffffff"} anchorX="center" anchorY="middle" outlineWidth={0.02} outlineColor="#000000">
          {npc.name}
        </Text>
        <Text fontSize={0.12} color={bodyColor} anchorX="center" anchorY="middle" position={[0, -0.2, 0]} outlineWidth={0.015} outlineColor="#000000">
          {NPC_ICONS[npc.npc_type]}
        </Text>
        {isNear && (
          <Text fontSize={0.1} color="#ffaa00" anchorX="center" anchorY="middle" position={[0, -0.38, 0]} outlineWidth={0.01} outlineColor="#000000">
            Press E
          </Text>
        )}
      </Billboard>
    </group>
  );
}

interface NPCsProps {
  npcs: Pick<NPC, "npc_id" | "name" | "npc_type" | "position_x" | "position_y" | "position_z">[];
  playerPosition: THREE.Vector3 | null;
  onInteract: (npc: NPC) => void;
}

export function NPCs({ npcs, playerPosition, onInteract }: NPCsProps) {
  const nearNpcId = useMemo(() => {
    if (!playerPosition || npcs.length === 0) return null;
    for (const npc of npcs) {
      const dist = playerPosition.distanceTo(
        new THREE.Vector3(npc.position_x, npc.position_y, npc.position_z)
      );
      if (dist < 3) return npc.npc_id;
    }
    return null;
  }, [playerPosition, npcs]);

  return (
    <group>
      {npcs.map((npc) => (
        <NPCModel
          key={npc.npc_id}
          npc={npc}
          isNear={nearNpcId === npc.npc_id}
          onClick={() => onInteract(npc as unknown as NPC)}
        />
      ))}
    </group>
  );
}
