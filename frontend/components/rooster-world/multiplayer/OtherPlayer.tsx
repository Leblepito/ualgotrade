"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { RoosterModel } from "../player/RoosterModel";
import { BREED_INFO } from "@/lib/rooster-world/types";
import type { AnimationState, RoosterAppearance } from "@/lib/rooster-world/types";
import type { PlayerUpdate } from "@/lib/rooster-world/multiplayer";

interface OtherPlayerProps {
  playerData: PlayerUpdate;
  localPlayerPos?: [number, number, number];
}

const LERP_SPEED = 8;
const LOD_FULL = 20;  // Full detail distance
const LOD_CULL = 40;  // Don't render beyond this

export function OtherPlayer({ playerData, localPlayerPos = [0, 0, 0] }: OtherPlayerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useRef(new THREE.Vector3(...playerData.position));
  const targetRot = useRef(playerData.rotation);

  // Update targets on each render
  // eslint-disable-next-line react-hooks/refs
  targetPos.current.set(...playerData.position);
  // eslint-disable-next-line react-hooks/refs
  targetRot.current = playerData.rotation;

  // Calculate distance for LOD
  const distance = useMemo(() => {
    const dx = playerData.position[0] - localPlayerPos[0];
    const dz = playerData.position[2] - localPlayerPos[2];
    return Math.sqrt(dx * dx + dz * dz);
  }, [playerData.position, localPlayerPos]);

  const isLowDetail = distance > LOD_FULL;

  // Build appearance from PlayerUpdate, falling back to breed defaults
  const appearance: RoosterAppearance = useMemo(() => {
    const breed = playerData.breed as keyof typeof BREED_INFO;
    const base =
      BREED_INFO[breed]?.defaultAppearance ?? BREED_INFO.betong.defaultAppearance;
    return {
      ...base,
      bodyColor: playerData.appearance.bodyColor || base.bodyColor,
      combColor: playerData.appearance.combColor || base.combColor,
      tailColor: playerData.appearance.tailColor || base.tailColor,
    };
  }, [playerData.breed, playerData.appearance]);

  // Smooth lerp position and rotation
  useFrame((_, delta) => {
    if (!groupRef.current || distance > LOD_CULL) return;
    const lerp = 1 - Math.exp(-LERP_SPEED * delta);

    // Position lerp
    groupRef.current.position.lerp(targetPos.current, lerp);

    // Rotation lerp (shortest angular path)
    const currentY = groupRef.current.rotation.y;
    const diff = targetRot.current - currentY;
    const normalized = Math.atan2(Math.sin(diff), Math.cos(diff));
    groupRef.current.rotation.y += normalized * lerp;
  });

  // Don't render if too far
  if (distance > LOD_CULL) return null;

  const animState = (playerData.animation || "idle") as AnimationState;

  return (
    <group ref={groupRef} position={[...playerData.position]}>
      <group rotation={[0, playerData.rotation, 0]}>
        {/* Low detail: slightly smaller scale, skip equipment */}
        <group scale={isLowDetail ? [0.8, 0.8, 0.8] : [1, 1, 1]}>
          <RoosterModel appearance={appearance} animation={animState} />
        </group>

        {/* Spur equipment (full detail only) */}
        {!isLowDetail && playerData.equipment.spur && (
          <mesh position={[0.15, 0.15, 0]} rotation={[0, 0, -0.5]}>
            <cylinderGeometry args={[0.01, 0.03, 0.15, 6]} />
            <meshStandardMaterial color="#C0C0C0" metalness={0.9} roughness={0.2} />
          </mesh>
        )}

        {/* Armor equipment (full detail only) */}
        {!isLowDetail && playerData.equipment.armor && (
          <mesh position={[0, 0.5, 0]}>
            <sphereGeometry args={[0.35, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              color="#8B7355"
              metalness={0.6}
              roughness={0.4}
              transparent
              opacity={0.7}
            />
          </mesh>
        )}
      </group>

      {/* Floating nameplate */}
      <Html
        position={[0, 2.0, 0]}
        center
        distanceFactor={10}
        style={{ pointerEvents: "none" }}
      >
        <div className="text-center whitespace-nowrap select-none">
          {playerData.clanTag && (
            <div className="text-[8px] font-medium text-slate-500">{playerData.clanTag}</div>
          )}
          <div className="text-xs font-bold text-white drop-shadow-lg">{playerData.name}</div>
          <div className="text-[10px] font-semibold text-[#00f0ff]">Lv.{playerData.level}</div>
        </div>
      </Html>
    </group>
  );
}
