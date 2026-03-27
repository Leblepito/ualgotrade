"use client";

import { useState, useCallback, useEffect, useRef, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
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
import { MultiplayerManager } from "./multiplayer/MultiplayerManager";
import { OtherPlayer } from "./multiplayer/OtherPlayer";
import { ChatSystem } from "./multiplayer/ChatSystem";
import { WORLD } from "@/lib/rooster-world/constants";
import { BREED_INFO } from "@/lib/rooster-world/types";
import type { Breed, NPC, AnimationState } from "@/lib/rooster-world/types";
import type { PlayerUpdate } from "@/lib/rooster-world/multiplayer";
import { SakuraPetals, Fireflies, FootstepDust } from "./scene/Particles";

type ActivePanel = null | "stats" | "arena" | "breeding" | "quests" | "npc" | "clan";

interface RoosterWorldCanvasProps {
  breed?: Breed;
  roosterName?: string;
  characterId?: string;
}

/* ── Other Players rendered inside Canvas ── */
function OtherPlayersScene({
  players,
  localPos,
}: {
  players: Map<string, PlayerUpdate>;
  localPos: [number, number, number];
}) {
  return (
    <>
      {Array.from(players.values()).map((p) => (
        <OtherPlayer key={p.id} playerData={p} localPlayerPos={localPos} />
      ))}
    </>
  );
}

export function RoosterWorldCanvas({
  breed = "betong",
  roosterName = "Niwatori",
  characterId = "",
}: RoosterWorldCanvasProps) {
  const [playerPos, setPlayerPos] = useState<THREE.Vector3 | null>(null);
  const [playerRot, setPlayerRot] = useState(0);
  const [playerAnim, setPlayerAnim] = useState<string>("idle");
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [activeNPC, setActiveNPC] = useState<NPC | null>(null);
  const [currentZone] = useState("village_square");
  const breedInfo = BREED_INFO[breed] ?? BREED_INFO.betong;

  // Track position as tuple for multiplayer
  const posAsTuple = useRef<[number, number, number]>([0, 0, 0]);

  const handlePositionChange = useCallback((pos: THREE.Vector3) => {
    setPlayerPos(pos.clone());
    posAsTuple.current = [pos.x, pos.y, pos.z];
  }, []);

  const handleAnimationChange = useCallback((anim: AnimationState, rot: number) => {
    setPlayerAnim(anim);
    setPlayerRot(rot);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.key.toLowerCase()) {
        case "b":
          setActivePanel((p) => (p === "breeding" ? null : "breeding"));
          setActiveNPC(null);
          break;
        case "q":
          setActivePanel((p) => (p === "quests" ? null : "quests"));
          setActiveNPC(null);
          break;
        case "c":
          setActivePanel((p) => (p === "clan" ? null : "clan"));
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
    <MultiplayerManager
      zone={currentZone}
      playerId={characterId || "local-player"}
      // eslint-disable-next-line react-hooks/refs
      playerPos={posAsTuple.current}
      playerRot={playerRot}
      playerAnim={playerAnim}
    >
      {({ otherPlayers, chatMessages, sendChat, sendWhisper, sendEmote, isMock, isConnected }) => (
        <div className="relative h-screen w-full">
          <GameHUD roosterName={roosterName} breed={breedInfo.name} level={1} />

          {/* Connection status badge */}
          <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
            <div className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-medium border backdrop-blur-sm ${
              isConnected
                ? isMock
                  ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                  : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                : "bg-rose-500/10 border-rose-500/20 text-rose-400"
            }`}>
              <div className={`w-1.5 h-1.5 rounded-full ${
                isConnected ? isMock ? "bg-amber-400" : "bg-emerald-400 animate-pulse" : "bg-rose-400"
              }`} />
              {isConnected ? isMock ? "Demo Mode" : "Online" : "Offline"}
              {isConnected && <span className="text-white/30 ml-1">({otherPlayers.size} nearby)</span>}
            </div>
          </div>

          {/* Chat system */}
          <ChatSystem
            messages={chatMessages}
            onSendChat={sendChat}
            onSendWhisper={sendWhisper}
            onSendEmote={sendEmote}
            playerName={roosterName}
          />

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
            <p><kbd className="rounded border border-white/20 px-1 text-slate-400">C</kbd> Clan</p>
            <p><kbd className="rounded border border-white/20 px-1 text-slate-400">T</kbd> Chat</p>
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
              <Ground />
              <RoosterController
                appearance={breedInfo.defaultAppearance}
                spawnPosition={[...WORLD.SPAWN_POINT]}
                onPositionChange={handlePositionChange}
                onAnimationChange={handleAnimationChange}
              />
              {/* Other multiplayer players */}
              <OtherPlayersScene
                players={otherPlayers}
                localPos={posAsTuple.current}
              />
              <Vegetation />
              <NPCs
                npcs={DEFAULT_VILLAGE_NPCS as unknown as NPC[]}
                playerPosition={playerPos}
                onInteract={handleNPCInteract}
              />
              <CameraController target={playerPos} />
              {/* Zone particles */}
              <SakuraPetals count={30} area={40} />
              <Fireflies count={15} area={25} />
              {/* Footstep dust when moving */}
              <FootstepDust
                active={playerAnim === "walk" || playerAnim === "run"}
                position={posAsTuple.current}
              />
            </Suspense>
          </Canvas>
        </div>
      )}
    </MultiplayerManager>
  );
}
