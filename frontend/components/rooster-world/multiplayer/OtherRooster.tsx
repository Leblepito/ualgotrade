"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { RoosterModel } from "../player/RoosterModel";
import { BREED_INFO, type PlayerSnapshot, type AnimationState } from "@/lib/rooster-world/types";

interface OtherRoosterProps {
  snapshot: PlayerSnapshot;
}

export function OtherRooster({ snapshot }: OtherRoosterProps) {
  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useRef(new THREE.Vector3(...snapshot.pos));
  const targetRot = useRef(snapshot.rot);

  // eslint-disable-next-line react-hooks/refs
  targetPos.current.set(...snapshot.pos);
  // eslint-disable-next-line react-hooks/refs
  targetRot.current = snapshot.rot;

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const lerp = 1 - Math.exp(-8 * delta);
    groupRef.current.position.lerp(targetPos.current, lerp);
    const currentY = groupRef.current.rotation.y;
    const diff = targetRot.current - currentY;
    const normalized = Math.atan2(Math.sin(diff), Math.cos(diff));
    groupRef.current.rotation.y += normalized * lerp;
  });

  const breed = snapshot.breed as keyof typeof BREED_INFO;
  const appearance = typeof snapshot.appearance === "string"
    ? BREED_INFO[breed]?.defaultAppearance ?? BREED_INFO.betong.defaultAppearance
    : snapshot.appearance;

  return (
    <group ref={groupRef} position={[...snapshot.pos]}>
      <group rotation={[0, snapshot.rot, 0]}>
        <RoosterModel
          appearance={appearance}
          animation={(snapshot.anim || "idle") as AnimationState}
        />
      </group>

      <Html position={[0, 1.8, 0]} center distanceFactor={10} style={{ pointerEvents: "none" }}>
        <div className="text-center whitespace-nowrap select-none">
          <div className="text-xs font-bold text-white drop-shadow-lg">{snapshot.name}</div>
          <div className="text-[10px] font-semibold text-[#00f0ff]">Lv.{snapshot.level}</div>
        </div>
      </Html>
    </group>
  );
}
