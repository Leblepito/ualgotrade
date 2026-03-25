"use client";

import { useState, useCallback, useEffect, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";
import { Ground } from "./scene/Ground";
import { Skybox } from "./scene/Skybox";
import { Lighting } from "./scene/Lighting";
import { Vegetation } from "./scene/Vegetation";
import { NPCs, DEFAULT_VILLAGE_NPCS } from "./scene/NPCs";
import { RoosterController } from "./player/RoosterController";
import { CameraController } from "./player/CameraController";
import { GameHUD } from "./ui/GameHUD";
import { NPCPanel } from "./ui/NPCPanel";
import { BreedingPanel } from "./ui/BreedingPanel";
import { QuestPanel } from "./ui/QuestPanel";
import { WORLD } from "@/lib/rooster-world/constants";
import { BREED_INFO } from "@/lib/rooster-world/types";
import type { Breed, NPC } from "@/lib/rooster-world/types";

type ActivePanel = null | "stats" | "arena" | "breeding" | "quests" | "npc";

interface RoosterWorldCanvasProps {
  breed?: Breed;
  roosterName?: string;
  characterId?: string;
}

export function RoosterWorldCanvas({
  breed = "betong",
  roosterName = "Niwatori",
  characterId = "",
}: RoosterWorldCanvasProps) {
  const [playerPos, setPlayerPos] = useState<THREE.Vector3 | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [activeNPC, setActiveNPC] = useState<NPC | null>(null);
  const breedInfo = BREED_INFO[breed];

  const handlePositionChange = useCallback((pos: THREE.Vector3) => {
    setPlayerPos(pos.clone());
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      switch (e.key.toLowerCase()) {
        case "b":
          setActivePanel((p) => (p === "breeding" ? null : "breeding"));
          setActiveNPC(null);
          break;
        case "q":
          setActivePanel((p) => (p === "quests" ? null : "quests"));
          setActiveNPC(null);
          break;
        case "e": {
          if (!playerPos) return;
          const near = DEFAULT_VILLAGE_NPCS.find((npc) => {
            const dist = playerPos.distanceTo(
              new THREE.Vector3(npc.position_x, npc.position_y, npc.position_z)
            );
            return dist < 3;
          });
          if (near) {
            setActiveNPC(near as unknown as NPC);
            setActivePanel("npc");
          }
          break;
        }
        case "escape":
          setActivePanel(null);
          setActiveNPC(null);
          break;
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playerPos]);

  function handleNPCInteract(npc: NPC) {
    setActiveNPC(npc);
    setActivePanel("npc");
  }

  function closePanel() {
    setActivePanel(null);
    setActiveNPC(null);
  }

  return (
    <div className="relative h-screen w-full">
      <GameHUD roosterName={roosterName} breed={breedInfo.name} level={1} />

      {/* Overlay panels */}
      <div className="pointer-events-none absolute inset-0 z-20">
        {activePanel === "npc" && activeNPC && <NPCPanel npc={activeNPC} onClose={closePanel} />}
        {activePanel === "breeding" && <BreedingPanel onClose={closePanel} />}
        {activePanel === "quests" && <QuestPanel characterId={characterId} onClose={closePanel} />}
      </div>

      {/* Keyboard hints */}
      <div className="pointer-events-none absolute bottom-10 left-4 z-10 space-y-1 text-[10px] text-slate-500">
        <p><kbd className="rounded border border-white/20 px-1 text-slate-400">B</kbd> Breeding</p>
        <p><kbd className="rounded border border-white/20 px-1 text-slate-400">Q</kbd> Quests</p>
        <p><kbd className="rounded border border-white/20 px-1 text-slate-400">E</kbd> Interact</p>
        <p><kbd className="rounded border border-white/20 px-1 text-slate-400">ESC</kbd> Close</p>
      </div>

      <Canvas
        shadows
        camera={{ fov: 50, near: 0.1, far: 200, position: [0, 8, 12] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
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
          <NPCs
            npcs={DEFAULT_VILLAGE_NPCS as unknown as NPC[]}
            playerPosition={playerPos}
            onInteract={handleNPCInteract}
          />
          <CameraController target={playerPos} />
        </Suspense>
      </Canvas>
    </div>
  );
}
