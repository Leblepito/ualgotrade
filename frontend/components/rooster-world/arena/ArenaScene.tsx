"use client";

import { useRef, useMemo, useState, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { seededRandom } from "@/lib/rooster-world/random";
import { RoosterModel } from "../player/RoosterModel";
import type { RoosterAppearance, AnimationState } from "@/lib/rooster-world/types";

// ============================================================
// TYPES
// ============================================================

interface ArenaSceneProps {
  playerBreed: string;
  opponentBreed: string;
  currentAction?: { actor: "player" | "opponent"; type: string };
  comboActive?: boolean;
}

// ============================================================
// HELPERS
// ============================================================

function breedToAppearance(breed: string): RoosterAppearance {
  // Dynamically import BREED_INFO at module level would cause issues in R3F;
  // provide sensible defaults per known breed, fallback to shamo colors.
  const BREED_COLORS: Record<string, Partial<RoosterAppearance>> = {
    shamo:     { bodyColor: "#8B4513", combColor: "#DC143C", tailColor: "#1a0a00", bodySize: "large", combType: "pea", tailLength: "short" },
    silkie:    { bodyColor: "#FFFAF0", combColor: "#4A0080", tailColor: "#F5F5DC", bodySize: "small", combType: "walnut", tailLength: "medium" },
    ogye:      { bodyColor: "#1a1a2e", combColor: "#2d1b4e", tailColor: "#0d0d1a", bodySize: "medium", combType: "single", tailLength: "medium" },
    betong:    { bodyColor: "#d4a574", combColor: "#ff3333", tailColor: "#2a1a0a", bodySize: "medium", combType: "single", tailLength: "medium" },
    onagadori: { bodyColor: "#C0392B", combColor: "#E74C3C", tailColor: "#2C3E50", bodySize: "medium", combType: "single", tailLength: "extra_long" },
    malay:     { bodyColor: "#7D3C12", combColor: "#C0392B", tailColor: "#1B1B1B", bodySize: "large", combType: "pea", tailLength: "short" },
    cochin:    { bodyColor: "#D4A017", combColor: "#FF4500", tailColor: "#8B6914", bodySize: "large", combType: "single", tailLength: "medium" },
    sumatra:   { bodyColor: "#0D1B0E", combColor: "#1B4D1B", tailColor: "#0A0A0A", bodySize: "small", combType: "pea", tailLength: "long" },
  };
  const b = BREED_COLORS[breed] ?? BREED_COLORS.shamo;
  return {
    bodyColor: b.bodyColor ?? "#8B4513",
    combColor: b.combColor ?? "#DC143C",
    tailColor: b.tailColor ?? "#1a0a00",
    beakColor: "#DAA520",
    legColor: "#FFD700",
    featherPattern: "solid",
    combType: b.combType ?? "pea",
    tailLength: b.tailLength ?? "short",
    bodySize: b.bodySize ?? "medium",
  };
}

function actionToAnim(type?: string): AnimationState {
  if (!type) return "idle";
  switch (type) {
    case "attack":  return "attack_claw";
    case "defend":  return "defend";
    case "dodge":   return "dodge";
    case "skill":   return "special";
    case "hurt":    return "hurt";
    default:        return "idle";
  }
}

// ============================================================
// TORCH
// ============================================================

function Torch({ position }: { position: [number, number, number] }) {
  const flameRef = useRef<THREE.Mesh>(null!);
  const lightRef = useRef<THREE.PointLight>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (flameRef.current) {
      flameRef.current.scale.y = 0.9 + Math.sin(t * 8 + position[0]) * 0.15;
      flameRef.current.scale.x = 0.9 + Math.cos(t * 6 + position[2]) * 0.1;
      flameRef.current.position.y = position[1] + 1.65 + Math.sin(t * 10) * 0.03;
    }
    if (lightRef.current) {
      lightRef.current.intensity = 1.5 + Math.sin(t * 7 + position[0] * 3) * 0.3;
    }
  });

  return (
    <group>
      {/* Pole */}
      <mesh position={[position[0], position[1] + 0.75, position[2]]}>
        <cylinderGeometry args={[0.08, 0.12, 1.5, 8]} />
        <meshStandardMaterial color="#4a3728" roughness={0.9} />
      </mesh>

      {/* Flame */}
      <mesh ref={flameRef} position={[position[0], position[1] + 1.65, position[2]]}>
        <coneGeometry args={[0.18, 0.45, 8]} />
        <meshStandardMaterial
          color="#FF6B00"
          emissive="#FF4500"
          emissiveIntensity={2.5}
          toneMapped={false}
        />
      </mesh>

      {/* Light */}
      <pointLight
        ref={lightRef}
        position={[position[0], position[1] + 2.0, position[2]]}
        color="#FF8C00"
        intensity={1.5}
        distance={12}
        decay={2}
      />
    </group>
  );
}

// ============================================================
// CROWD
// ============================================================

function Crowd() {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const COUNT = 60;

  const { positions, colors } = useMemo(() => {
    const rng = seededRandom(801);
    const pos: { x: number; y: number; z: number; tier: number }[] = [];
    const cols: THREE.Color[] = [];
    const crowdColors = ["#cc8844", "#886644", "#aa6633", "#775533", "#996655", "#bb7744", "#dd9955"];

    for (let i = 0; i < COUNT; i++) {
      const angle = (i / COUNT) * Math.PI * 2;
      const tier = Math.floor(i / 20); // 0, 1, 2
      const radius = 10.5 + tier * 1.2;
      const height = 1.5 + tier * 1.0;
      pos.push({
        x: Math.cos(angle) * radius + (rng() - 0.5) * 0.6,
        y: height,
        z: Math.sin(angle) * radius + (rng() - 0.5) * 0.6,
        tier,
      });
      cols.push(new THREE.Color(crowdColors[Math.floor(rng() * crowdColors.length)]));
    }
    return { positions: pos, colors: cols };
  }, []);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    const dummy = new THREE.Object3D();
    for (let i = 0; i < COUNT; i++) {
      const p = positions[i];
      dummy.position.set(
        p.x,
        p.y + Math.sin(t * 2 + i * 0.5) * 0.08,
        p.z
      );
      dummy.scale.setScalar(0.25 + p.tier * 0.03);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
      meshRef.current.setColorAt(i, colors[i]);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, COUNT]}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial roughness={0.8} />
    </instancedMesh>
  );
}

// ============================================================
// VS FLASH
// ============================================================

function VSFlash() {
  const [visible, setVisible] = useState(true);
  const [scale, setScale] = useState(0);
  const [opacity, setOpacity] = useState(1);

  useEffect(() => {
    let frame: number;
    const startTime = Date.now();
    const DURATION = 1500;

    function animate() {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / DURATION, 1);

      if (progress < 0.4) {
        // Scale up 0 -> 1
        setScale(progress / 0.4);
        setOpacity(1);
      } else if (progress < 0.6) {
        // Settle to 0.8
        setScale(1 - (progress - 0.4) / 0.2 * 0.2);
        setOpacity(1);
      } else {
        // Fade out
        setScale(0.8);
        setOpacity(1 - (progress - 0.6) / 0.4);
      }

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      } else {
        setVisible(false);
      }
    }

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!visible) return null;

  return (
    <Html center position={[0, 2.5, 0]} style={{ pointerEvents: "none" }}>
      <div
        style={{
          transform: `scale(${scale})`,
          opacity,
          fontSize: "96px",
          fontWeight: 900,
          fontFamily: "sans-serif",
          color: "#FFD700",
          textShadow: "0 0 30px #FF4500, 0 0 60px #FF4500, 2px 2px 0 #1a0a00",
          letterSpacing: "8px",
          userSelect: "none",
          whiteSpace: "nowrap",
        }}
      >
        VS
      </div>
    </Html>
  );
}

// ============================================================
// ARENA SCENE
// ============================================================

export default function ArenaScene({
  playerBreed,
  opponentBreed,
  currentAction,
  comboActive = false,
}: ArenaSceneProps) {
  const { camera } = useThree();
  const targetFov = useRef(50);

  // Camera setup
  useEffect(() => {
    camera.position.set(0, 4, 10);
    camera.lookAt(0, 1, 0);
  }, [camera]);

  // FOV tween for combo
  useFrame(() => {
    const perspCam = camera as THREE.PerspectiveCamera;
    const goal = comboActive ? 35 : 50;
    targetFov.current += (goal - targetFov.current) * 0.05;
    if (Math.abs(perspCam.fov - targetFov.current) > 0.1) {
      // R3F requires direct camera mutation for FOV tweening
      Object.assign(perspCam, { fov: targetFov.current });
      perspCam.updateProjectionMatrix();
    }
  });

  // Appearances
  const playerAppearance = useMemo(() => breedToAppearance(playerBreed), [playerBreed]);
  const opponentAppearance = useMemo(() => breedToAppearance(opponentBreed), [opponentBreed]);

  // Animations
  const playerAnim: AnimationState = currentAction?.actor === "player"
    ? actionToAnim(currentAction.type)
    : "idle";
  const opponentAnim: AnimationState = currentAction?.actor === "opponent"
    ? actionToAnim(currentAction.type)
    : "idle";

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.3} color="#FFE8CC" />
      <directionalLight
        position={[5, 8, 3]}
        intensity={0.7}
        color="#FFF5E6"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      {/* Sand floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[8, 64]} />
        <meshStandardMaterial color="#C2B280" roughness={0.95} metalness={0} />
      </mesh>

      {/* Stone wall — cylinder, open top, inner side */}
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[9, 9, 3, 48, 1, true]} />
        <meshStandardMaterial
          color="#3a3a3a"
          roughness={0.85}
          metalness={0.1}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Torches at compass points */}
      <Torch position={[0, 0, -8.5]} />
      <Torch position={[0, 0, 8.5]} />
      <Torch position={[-8.5, 0, 0]} />
      <Torch position={[8.5, 0, 0]} />

      {/* Crowd */}
      <Crowd />

      {/* Player rooster — left side, facing right */}
      <group position={[-2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <RoosterModel appearance={playerAppearance} animation={playerAnim} />
      </group>

      {/* Opponent rooster — right side, facing left */}
      <group position={[2, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <RoosterModel appearance={opponentAppearance} animation={opponentAnim} />
      </group>

      {/* VS Flash on mount */}
      <VSFlash />
    </>
  );
}
