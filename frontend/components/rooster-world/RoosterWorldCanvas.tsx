"use client";

import { useState, useCallback, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";
import { Ground } from "./scene/Ground";
import { Skybox } from "./scene/Skybox";
import { Lighting } from "./scene/Lighting";
import { Vegetation } from "./scene/Vegetation";
import { RoosterController } from "./player/RoosterController";
import { CameraController } from "./player/CameraController";
import { GameHUD } from "./ui/GameHUD";
import { WORLD } from "@/lib/rooster-world/constants";
import { BREED_INFO } from "@/lib/rooster-world/types";
import type { Breed } from "@/lib/rooster-world/types";

interface RoosterWorldCanvasProps {
  breed?: Breed;
  roosterName?: string;
}

export function RoosterWorldCanvas({
  breed = "betong",
  roosterName = "Niwatori",
}: RoosterWorldCanvasProps) {
  const [playerPos, setPlayerPos] = useState<THREE.Vector3 | null>(null);
  const breedInfo = BREED_INFO[breed];

  const handlePositionChange = useCallback((pos: THREE.Vector3) => {
    setPlayerPos(pos.clone());
  }, []);

  return (
    <div className="relative h-screen w-full">
      <GameHUD
        roosterName={roosterName}
        breed={breedInfo.name}
        level={1}
      />
      <Canvas
        shadows
        camera={{
          fov: 50,
          near: 0.1,
          far: 200,
          position: [0, 8, 12],
        }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
      >
        <Suspense fallback={null}>
          <Skybox />
          <Lighting />
          <Physics gravity={[0, -15, 0]}>
            <Ground />
            <RoosterController
              appearance={breedInfo.defaultAppearance}
              spawnPosition={[...WORLD.SPAWN_POINT]}
              onPositionChange={handlePositionChange}
            />
          </Physics>
          <Vegetation />
          <CameraController target={playerPos} />
        </Suspense>
      </Canvas>
    </div>
  );
}
