"use client";

import { useRef, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { ZONES } from "@/lib/rooster-world/zones";
import type { Zone } from "@/lib/rooster-world/zones";
import { NiwatoriVillage } from "./zones/NiwatoriVillage";
import { DragonMarket } from "./zones/DragonMarket";
import { BambooForge } from "./zones/BambooForge";
import { LotusSpring } from "./zones/LotusSpring";
import { RiceValley } from "./zones/RiceValley";
import { ShadowTemple } from "./zones/ShadowTemple";
import { PhoenixArena } from "./zones/PhoenixArena";
import { DragonPeak } from "./zones/DragonPeak";

interface ZoneManagerProps {
  playerPosition: THREE.Vector3 | null;
  playerLevel: number;
  onZoneChange?: (zoneId: string) => void;
}

const ZONE_RENDERERS: Record<string, React.FC> = {
  niwatori_village: NiwatoriVillage,
  dragon_market: DragonMarket,
  bamboo_forge: BambooForge,
  lotus_springs: LotusSpring,
  rice_valley: RiceValley,
  shadow_temple: ShadowTemple,
  phoenix_arena: PhoenixArena,
  dragon_peak: DragonPeak,
};

function ToriiPortal({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Left pillar */}
      <mesh position={[-1.5, 2, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.15, 4, 8]} />
        <meshStandardMaterial color="#CC3333" roughness={0.6} />
      </mesh>
      {/* Right pillar */}
      <mesh position={[1.5, 2, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.15, 4, 8]} />
        <meshStandardMaterial color="#CC3333" roughness={0.6} />
      </mesh>
      {/* Top beam */}
      <mesh position={[0, 4.1, 0]} castShadow>
        <boxGeometry args={[4, 0.2, 0.35]} />
        <meshStandardMaterial color="#CC3333" roughness={0.6} />
      </mesh>
      {/* Lower beam */}
      <mesh position={[0, 3.6, 0]} castShadow>
        <boxGeometry args={[3.2, 0.15, 0.25]} />
        <meshStandardMaterial color="#CC3333" roughness={0.6} />
      </mesh>
    </group>
  );
}

function LevelBarrier({
  zone,
}: {
  zone: Zone;
}) {
  const barrierRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (barrierRef.current) {
      barrierRef.current.rotation.y += delta * 0.3;
    }
  });

  const cx = zone.position[0];
  const cz = zone.position[1];

  return (
    <group position={[cx, 0, cz]}>
      {/* Transparent red barrier */}
      <mesh ref={barrierRef} position={[0, 3, 0]}>
        <boxGeometry args={[zone.radius * 1.5, 6, zone.radius * 1.5]} />
        <meshStandardMaterial
          color="#FF0000"
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Level requirement label */}
      <Html
        position={[0, 7, 0]}
        center
        distanceFactor={40}
        style={{ pointerEvents: "none" }}
      >
        <div
          style={{
            background: "rgba(20,0,0,0.85)",
            border: "1px solid #ff4444",
            borderRadius: 8,
            padding: "6px 14px",
            color: "#ff6666",
            fontFamily: "monospace",
            fontSize: 14,
            fontWeight: 700,
            whiteSpace: "nowrap",
            textAlign: "center",
          }}
        >
          Level {zone.requiredLevel} Required
        </div>
      </Html>
    </group>
  );
}

function getActiveZone(
  px: number,
  pz: number,
): Zone | null {
  let closest: Zone | null = null;
  let closestDist = Infinity;

  for (const zone of ZONES) {
    const dx = px - zone.position[0];
    const dz = pz - zone.position[1];
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < zone.radius && dist < closestDist) {
      closest = zone;
      closestDist = dist;
    }
  }
  return closest;
}

export function ZoneManager({
  playerPosition,
  playerLevel,
  onZoneChange,
}: ZoneManagerProps) {
  const activeZoneRef = useRef<string | null>(null);

  // Detect zone changes
  useEffect(() => {
    if (!playerPosition) return;
    const zone = getActiveZone(playerPosition.x, playerPosition.z);
    const zoneId = zone?.id ?? null;

    if (zoneId !== activeZoneRef.current) {
      activeZoneRef.current = zoneId;
      if (zoneId && onZoneChange) {
        onZoneChange(zoneId);
      }
    }
  }, [playerPosition, onZoneChange]);

  // Determine which zones are accessible vs locked
  const { accessible, locked } = useMemo(() => {
    const acc: Zone[] = [];
    const loc: Zone[] = [];
    for (const zone of ZONES) {
      if (playerLevel >= zone.requiredLevel) {
        acc.push(zone);
      } else {
        loc.push(zone);
      }
    }
    return { accessible: acc, locked: loc };
  }, [playerLevel]);

  // Get current active zone for rendering
  const _activeZone = playerPosition
    ? getActiveZone(playerPosition.x, playerPosition.z)
    : null;

  return (
    <group>
      {/* Render all accessible zone structures */}
      {accessible.map((zone) => {
        const Renderer = ZONE_RENDERERS[zone.id];
        if (!Renderer) return null;
        return <Renderer key={zone.id} />;
      })}

      {/* Portals at zone boundaries */}
      {ZONES.map((zone) => {
        // Spawn zone has no portal from itself
        if (zone.id === "niwatori_village") return null;
        const sp = zone.spawnPoint;
        return (
          <ToriiPortal
            key={`portal-${zone.id}`}
            position={[sp[0], 0, sp[2]]}
          />
        );
      })}

      {/* Level-locked barriers */}
      {locked.map((zone) => (
        <LevelBarrier key={`barrier-${zone.id}`} zone={zone} />
      ))}
    </group>
  );
}
