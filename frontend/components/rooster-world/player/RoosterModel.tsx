"use client";

import { useRef, useMemo, useEffect, Suspense, Component, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinnedMesh } from "three/examples/jsm/utils/SkeletonUtils.js";
import { seededRandom } from "@/lib/rooster-world/random";
import type { AnimationState, RoosterAppearance } from "@/lib/rooster-world/types";
import { AttachedItem } from "./AttachedItem";

// ---------------------------------------------------------------------------
// Props & Equipment types
// ---------------------------------------------------------------------------
interface RoosterEquipment {
  leftSpur?: { modelPath: string } | null;
  rightSpur?: { modelPath: string } | null;
  leftWing?: { modelPath: string } | null;
  rightWing?: { modelPath: string } | null;
  head?: { modelPath: string } | null;
}

interface RoosterModelProps {
  appearance: RoosterAppearance;
  animation: AnimationState;
  equipment?: RoosterEquipment;
  /** Custom GLB URL (e.g. from Meshy API) — overrides breed-based path */
  customGlbUrl?: string;
}

// ---------------------------------------------------------------------------
// Derived style helpers
// ---------------------------------------------------------------------------
function resolveCombStyle(a: RoosterAppearance): "pea" | "rose" | "walnut" | "single" | "none" {
  if (a.combStyle) return a.combStyle;
  if (a.combType === "pea") return "pea";
  if (a.combType === "rose") return "rose";
  if (a.combType === "walnut") return "walnut";
  return "single";
}

function resolveTailStyle(a: RoosterAppearance): "fan" | "long" | "short" | "flowing" | "plume" {
  if (a.tailStyle) return a.tailStyle;
  if (a.tailLength === "extra_long") return "long";
  if (a.tailLength === "short") return "short";
  if (a.tailLength === "long") return "flowing";
  return "fan";
}

function resolveBodyScale(a: RoosterAppearance): [number, number, number] {
  if (a.bodyScale) return a.bodyScale;
  switch (a.bodySize) {
    case "small":  return [0.8, 0.8, 0.8];
    case "large":  return [1.15, 1.15, 1.15];
    default:       return [1, 1, 1];
  }
}

// ---------------------------------------------------------------------------
// Animation state tracker
// ---------------------------------------------------------------------------
interface AnimTracker {
  state: AnimationState;
  prevState: AnimationState;
  startTime: number;
  peckTimer: number;
  peckActive: boolean;
  hurtFlash: number;
  dodgeDir: number;
}

// ---------------------------------------------------------------------------
// Shared materials (memoised per-instance via useMemo)
// ---------------------------------------------------------------------------
function useMat(color: string, opts?: { roughness?: number; metalness?: number }) {
  return useMemo(
    () => new THREE.MeshStandardMaterial({
      color,
      roughness: opts?.roughness ?? 0.6,
      metalness: opts?.metalness ?? 0.1,
    }),
    [color, opts?.roughness, opts?.metalness],
  );
}

// ---------------------------------------------------------------------------
// Sub-components – Comb
// ---------------------------------------------------------------------------
function Comb({ style, color }: { style: string; color: string }) {
  const mat = useMat(color, { roughness: 0.5 });

  if (style === "none") return null;

  if (style === "single") {
    // 5 small box teeth arranged in a row along Z
    return (
      <group position={[0, 0.12, 0]}>
        {[-0.03, -0.015, 0, 0.015, 0.03].map((z, i) => (
          <mesh key={i} position={[0, 0.03 * Math.sin(i * 0.8), z]} material={mat} castShadow>
            <boxGeometry args={[0.02, 0.06 + (i === 2 ? 0.015 : 0), 0.01]} />
          </mesh>
        ))}
      </group>
    );
  }

  if (style === "pea") {
    return (
      <group position={[0, 0.12, 0]}>
        {[-0.025, 0, 0.025].map((z, i) => (
          <mesh key={i} position={[0, 0, z]} material={mat} castShadow>
            <sphereGeometry args={[0.025, 8, 8]} />
          </mesh>
        ))}
      </group>
    );
  }

  if (style === "rose") {
    return (
      <mesh position={[0, 0.13, 0]} material={mat} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.02, 12]} />
      </mesh>
    );
  }

  if (style === "walnut") {
    return (
      <group position={[0, 0.12, 0]}>
        <mesh position={[-0.015, 0, 0]} material={mat} castShadow>
          <sphereGeometry args={[0.03, 8, 8]} />
        </mesh>
        <mesh position={[0.015, 0, 0]} material={mat} castShadow>
          <sphereGeometry args={[0.03, 8, 8]} />
        </mesh>
      </group>
    );
  }

  return null;
}

// ---------------------------------------------------------------------------
// Sub-component – Tail
// ---------------------------------------------------------------------------
function Tail({ style, color, isOnagadori }: { style: string; color: string; isOnagadori?: boolean }) {
  const mat = useMat(color);
  const plumeRadii = useMemo(() => {
    const rng = seededRandom(901);
    return Array.from({ length: 10 }, () => 0.03 + rng() * 0.02);
  }, []);

  if (style === "fan") {
    const count = 7;
    return (
      <group>
        {Array.from({ length: count }).map((_, i) => {
          const angle = ((i - (count - 1) / 2) / (count - 1)) * 1.2;
          return (
            <mesh
              key={i}
              position={[Math.sin(angle) * 0.04, Math.cos(angle) * 0.06 + 0.03, -0.05]}
              rotation={[-0.5 + Math.abs(angle) * 0.2, 0, angle * 0.6]}
              material={mat}
              castShadow
            >
              <boxGeometry args={[0.005, 0.15, 0.03]} />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (style === "long") {
    const segCount = isOnagadori ? 18 : 5;
    const segLen = isOnagadori ? 0.06 : 0.04;
    return (
      <group>
        {Array.from({ length: segCount }).map((_, i) => {
          const progress = i / segCount;
          const curve = Math.sin(progress * Math.PI * 0.8) * 0.08;
          return (
            <mesh
              key={i}
              position={[curve, -progress * 0.15, -i * segLen]}
              rotation={[-0.3 - progress * 0.4, 0, curve * 2]}
              material={mat}
              castShadow
            >
              <cylinderGeometry args={[0.01 - progress * 0.004, 0.01, segLen + 0.01, 6]} />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (style === "short") {
    return (
      <group>
        {[
          [0, 0.03, -0.02],
          [-0.02, 0.01, -0.03],
          [0.02, 0.01, -0.03],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x!, y!, z!]} rotation={[-0.4, 0, 0]} material={mat} castShadow>
            <boxGeometry args={[0.025, 0.08, 0.025]} />
          </mesh>
        ))}
      </group>
    );
  }

  if (style === "flowing") {
    return (
      <group>
        {Array.from({ length: 5 }).map((_, i) => {
          const progress = i / 5;
          const xOffset = Math.sin(progress * Math.PI) * 0.06;
          return (
            <mesh
              key={i}
              position={[xOffset * (i % 2 === 0 ? 1 : -1), 0.04 - progress * 0.08, -i * 0.04]}
              rotation={[-0.4 - progress * 0.3, 0, xOffset * (i % 2 === 0 ? 1 : -1) * 2]}
              material={mat}
              castShadow
            >
              <boxGeometry args={[0.006, 0.12 + progress * 0.06, 0.02]} />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (style === "plume") {
    return (
      <group>
        {Array.from({ length: 10 }).map((_, i) => {
          const theta = (i / 10) * Math.PI * 2;
          const r = plumeRadii[i];
          const size = 0.03 + (i % 3) * 0.008;
          return (
            <mesh
              key={i}
              position={[
                Math.cos(theta) * r,
                Math.sin(theta) * r * 0.5 + 0.02,
                -0.02 - i * 0.008,
              ]}
              material={mat}
              castShadow
            >
              <sphereGeometry args={[size, 6, 6]} />
            </mesh>
          );
        })}
      </group>
    );
  }

  return null;
}

// ---------------------------------------------------------------------------
// Sub-component – Foot (3 forward toes + 1 back toe)
// ---------------------------------------------------------------------------
function Foot({ color }: { color: string }) {
  const mat = useMat(color, { roughness: 0.5 });
  const toeRadius = 0.008;
  const toeLength = 0.04;
  const spread = (30 * Math.PI) / 180;

  return (
    <group>
      {/* Forward toes */}
      <mesh position={[0, 0, toeLength / 2]} rotation={[Math.PI / 2, 0, 0]} material={mat}>
        <cylinderGeometry args={[toeRadius, toeRadius, toeLength, 4]} />
      </mesh>
      <mesh
        position={[Math.sin(spread) * toeLength / 2, 0, Math.cos(spread) * toeLength / 2]}
        rotation={[Math.PI / 2, spread, 0]}
        material={mat}
      >
        <cylinderGeometry args={[toeRadius, toeRadius, toeLength, 4]} />
      </mesh>
      <mesh
        position={[Math.sin(-spread) * toeLength / 2, 0, Math.cos(-spread) * toeLength / 2]}
        rotation={[Math.PI / 2, -spread, 0]}
        material={mat}
      >
        <cylinderGeometry args={[toeRadius, toeRadius, toeLength, 4]} />
      </mesh>
      {/* Back toe */}
      <mesh position={[0, 0, -toeLength * 0.4]} rotation={[Math.PI / 2, 0, 0]} material={mat}>
        <cylinderGeometry args={[toeRadius, toeRadius, toeLength * 0.6, 4]} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Sub-component – Leg (upper + lower + foot)
// ---------------------------------------------------------------------------
function Leg({
  color,
  side,
  legRef,
}: {
  color: string;
  side: "left" | "right";
  legRef: React.RefObject<THREE.Group | null>;
}) {
  const mat = useMat(color, { roughness: 0.5 });
  const x = side === "left" ? 0.08 : -0.08;

  return (
    <group ref={legRef} position={[x, -0.18, 0]}>
      {/* Upper leg */}
      <mesh position={[0, -0.075, 0]} material={mat} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.15, 6]} />
      </mesh>
      {/* Lower leg */}
      <group position={[0, -0.15, 0]}>
        <mesh position={[0, -0.06, 0]} material={mat} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.12, 6]} />
        </mesh>
        {/* Foot */}
        <group position={[0, -0.12, 0]}>
          <Foot color={color} />
        </group>
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Sub-component – Eye
// ---------------------------------------------------------------------------
function Eye({ side, eyeColor }: { side: "left" | "right"; eyeColor: string }) {
  const x = side === "left" ? 0.08 : -0.08;
  const pupilX = side === "left" ? 0.01 : -0.01;
  return (
    <group position={[x, 0.02, 0.08]}>
      {/* Sclera */}
      <mesh>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
      </mesh>
      {/* Iris / pupil */}
      <mesh position={[pupilX, 0, 0.012]}>
        <sphereGeometry args={[0.015, 8, 8]} />
        <meshStandardMaterial color={eyeColor} roughness={0.2} />
      </mesh>
      {/* Highlight dot — liveliness */}
      <mesh position={[pupilX + 0.005, 0.005, 0.022]}>
        <sphereGeometry args={[0.004, 6, 6]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.5} roughness={0} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Sub-component – Silkie fur effect (featherDensity > 0.7)
// ---------------------------------------------------------------------------
function SilkieFur({ color }: { color: string }) {
  const mat = useMat(color, { roughness: 0.8 });
  const positions = useMemo(() => {
    const rng = seededRandom(911);
    const pts: [number, number, number, number][] = [];
    for (let i = 0; i < 40; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = rng() * Math.PI * 0.8;
      const r = 0.22 + rng() * 0.06;
      pts.push([
        Math.sin(phi) * Math.cos(theta) * r,
        Math.cos(phi) * r * 0.8,
        Math.sin(phi) * Math.sin(theta) * r,
        0.015 + rng() * 0.01,
      ]);
    }
    return pts;
  }, []);

  return (
    <group>
      {positions.map(([x, y, z, size], i) => (
        <mesh key={i} position={[x, y, z]} material={mat}>
          <sphereGeometry args={[size, 5, 5]} />
        </mesh>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Primitive Geometry Fallback (original implementation)
// ---------------------------------------------------------------------------
export function RoosterModelPrimitive({ appearance, animation }: RoosterModelProps) {
  // Derived styles
  const combStyle = resolveCombStyle(appearance);
  const tailStyle = resolveTailStyle(appearance);
  const bodyScale = resolveBodyScale(appearance);
  const eyeColor = appearance.eyeColor ?? "#111111";
  const featherDensity = appearance.featherDensity ?? 0;
  const isOnagadori = appearance.tailLength === "extra_long";

  // Materials
  const bodyMat = useMat(appearance.bodyColor);
  const beakMat = useMat(appearance.beakColor, { roughness: 0.4 });
  const wattleMat = useMat(appearance.combColor, { roughness: 0.5 });

  // Refs for animated parts
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Mesh>(null);
  const neckRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Mesh>(null);
  const rightWingRef = useRef<THREE.Mesh>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const auralightRef = useRef<THREE.PointLight>(null);

  // Emissive refs for hurt flash + phoenix
  const _allMeshRefs = useRef<THREE.MeshStandardMaterial[]>([]);

  // Animation state tracker
  const animRef = useRef<AnimTracker>({
    state: animation,
    prevState: animation,
    startTime: 0,
    peckTimer: 3 + seededRandom(921)() * 2,
    peckActive: false,
    hurtFlash: 0,
    dodgeDir: 1,
  });

  // ---------------------------------------------------------
  // useFrame — animation state machine
  // ---------------------------------------------------------
  useFrame((state) => {
    const clock = state.clock;
    const time = clock.elapsedTime;
    const anim = animRef.current;

    // Detect animation prop change
    if (animation !== anim.state) {
      anim.prevState = anim.state;
      anim.state = animation;
      anim.startTime = time;
      anim.hurtFlash = 0;
      if (animation === "dodge") {
        anim.dodgeDir = Math.random() > 0.5 ? 1 : -1;
      }
    }

    const t = time - anim.startTime;
    const blend = Math.min(t / 0.2, 1); // 200ms transition blend

    // Shorthand accessors
    const root = rootRef.current;
    const body = bodyRef.current;
    const neck = neckRef.current;
    const head = headRef.current;
    const tail = tailRef.current;
    const lw = leftWingRef.current;
    const rw = rightWingRef.current;
    const ll = leftLegRef.current;
    const rl = rightLegRef.current;
    const aura = auralightRef.current;

    // Reset position offsets each frame
    if (root) {
      root.position.x = 0;
      root.position.y = 0;
    }

    // ---- IDLE ----
    if (animation === "idle") {
      if (head) {
        // Gentle breathing bob
        head.position.y = 0.12 + Math.sin(time * 1.5) * 0.008;
        // Look around slowly (left-right)
        head.rotation.y = Math.sin(time * 0.4) * 0.12;
        head.rotation.x = Math.sin(time * 0.6) * 0.03;
        head.rotation.z = Math.sin(time * 0.8) * 0.02;
      }
      if (tail) {
        tail.rotation.z = Math.sin(time * 0.8) * 0.08;
        tail.rotation.y = Math.sin(time * 0.5) * 0.05;
        tail.rotation.x = 0;
      }
      // Legs slowly return to rest
      if (ll) ll.rotation.x *= 0.92;
      if (rl) rl.rotation.x *= 0.92;
      // Wings at rest with subtle breathing
      if (lw) lw.rotation.z = -0.25 + Math.sin(time * 1.5) * 0.015;
      if (rw) rw.rotation.z = 0.25 - Math.sin(time * 1.5) * 0.015;

      // Random peck every 5-8s
      anim.peckTimer -= 0.016;
      if (anim.peckTimer <= 0 && !anim.peckActive) {
        anim.peckActive = true;
        anim.peckTimer = 5 + Math.random() * 3;
      }
      if (anim.peckActive && head) {
        const peckT = (time - anim.startTime) % 0.6;
        if (peckT < 0.15) {
          head.position.z = peckT / 0.15 * 0.05;
          head.rotation.x = peckT / 0.15 * 0.3;
          head.rotation.y = 0; // Face forward when pecking
        } else if (peckT < 0.3) {
          head.position.z = 0.05 - ((peckT - 0.15) / 0.15) * 0.05;
          head.rotation.x = 0.3 - ((peckT - 0.15) / 0.15) * 0.3;
        } else {
          anim.peckActive = false;
        }
      }

      // Breathing body scale
      if (body) {
        const breathe = 1 + Math.sin(time * 1.5) * 0.01;
        body.scale.set(breathe, breathe, breathe);
      }
      if (root) root.position.y = 0;
    }

    // ---- WALK ----
    if (animation === "walk") {
      const freq = 6;
      const legSwing = Math.sin(time * freq);
      // Alternating legs
      if (ll) ll.rotation.x = legSwing * 0.3;
      if (rl) rl.rotation.x = -legSwing * 0.3;
      // Head bobs in rhythm with steps
      if (head) {
        head.position.z = Math.sin(time * freq) * 0.02; // forward-back bob
        head.position.y = 0.12 + Math.abs(Math.sin(time * freq)) * 0.01; // up-down bob
        head.rotation.x = 0;
        head.rotation.y = 0;
      }
      // Tail sway faster than idle
      if (tail) tail.rotation.z = Math.sin(time * 3) * 0.15;
      // Body roll (chicken waddle)
      if (body) body.rotation.z = Math.sin(time * freq) * 0.03;
      if (root) root.position.x = Math.sin(time * freq * 0.5) * 0.01;
      // Wings stay folded
      if (lw) lw.rotation.z = -0.25;
      if (rw) rw.rotation.z = 0.25;
    }

    // ---- RUN ----
    if (animation === "run") {
      const freq = 12;
      const legSwing = Math.sin(time * freq);
      // Fast alternating legs
      if (ll) ll.rotation.x = legSwing * 0.5;
      if (rl) rl.rotation.x = -legSwing * 0.5;
      // Head forward lean + bob
      if (head) {
        head.position.z = 0.02 + Math.sin(time * freq) * 0.02;
        head.position.y = 0.12 + Math.abs(Math.sin(time * freq)) * 0.015;
        head.rotation.x = -0.15; // leaning forward
        head.rotation.y = 0;
      }
      // Tail streams behind (raised)
      if (tail) {
        tail.rotation.x = -0.2; // raised
        tail.rotation.z = Math.sin(time * 6) * 0.12;
      }
      // Body lean forward and waddle
      if (body) {
        body.rotation.x = -0.05;
        body.rotation.z = Math.sin(time * freq) * 0.025;
      }
      if (root) root.position.x = Math.sin(time * 6) * 0.01;
      // Wings partially open + flap
      if (lw) lw.rotation.z = -0.4 + Math.sin(time * 10) * 0.15;
      if (rw) rw.rotation.z = 0.4 - Math.sin(time * 10) * 0.15;
    }

    // ---- PECK ----
    if (animation === "peck") {
      if (head) {
        head.rotation.x = Math.sin(time * 10) * 0.5 - 0.3;
        head.position.y = 0.12 + Math.sin(time * 10) * 0.02;
      }
      if (ll) ll.rotation.x *= 0.9;
      if (rl) rl.rotation.x *= 0.9;
    }

    // ---- JUMP ----
    if (animation === "jump") {
      const jumpT = Math.min(t, 0.6);
      const jumpCurve = Math.sin((jumpT / 0.6) * Math.PI);
      if (root) root.position.y = jumpCurve * 0.3;
      if (lw) lw.rotation.z = -0.25 - jumpCurve * 0.5;
      if (rw) rw.rotation.z = 0.25 + jumpCurve * 0.5;
      if (ll) ll.rotation.x = -jumpCurve * 0.3;
      if (rl) rl.rotation.x = -jumpCurve * 0.3;
    }

    // ---- ATTACK_CLAW ----
    if (animation === "attack_claw") {
      // Right leg forward kick
      const kickPhase = t < 0.15 ? t / 0.15 : t < 0.25 ? 1 : t < 0.45 ? 1 - (t - 0.25) / 0.2 : 0;
      if (rl) rl.rotation.x = -kickPhase * 0.8;
      if (ll) ll.rotation.x *= 0.9;
      // Body lean forward
      if (neck) neck.rotation.x = -0.2 - kickPhase * 0.1;
      if (lw) lw.rotation.z = -0.25;
      if (rw) rw.rotation.z = 0.25;
    }

    // ---- ATTACK_BEAK ----
    if (animation === "attack_beak") {
      // Head dart forward
      const dartPhase = t < 0.1 ? t / 0.1 : t < 0.3 ? 1 - (t - 0.1) / 0.2 : 0;
      if (head) {
        head.position.z = dartPhase * 0.15;
        head.rotation.x = -dartPhase * 0.3;
        head.position.y = 0.12;
      }
      if (neck) neck.rotation.x = -0.2 - dartPhase * 0.15;
      if (ll) ll.rotation.x *= 0.9;
      if (rl) rl.rotation.x *= 0.9;
    }

    // ---- ATTACK_WING ----
    if (animation === "attack_wing") {
      // Wings spread wide then clap
      const spreadPhase = t < 0.15 ? t / 0.15 : t < 0.3 ? 1 : t < 0.45 ? 1 - (t - 0.3) / 0.15 : 0;
      const clapTarget = spreadPhase * 1.2;
      if (lw) lw.rotation.z = -0.25 - clapTarget;
      if (rw) rw.rotation.z = 0.25 + clapTarget;
      // On the clap back phase (t > 0.3), bring wings inward
      if (t > 0.3 && t < 0.45) {
        const clapIn = (t - 0.3) / 0.15;
        if (lw) lw.rotation.z = -0.25 - 1.2 + clapIn * 1.5;
        if (rw) rw.rotation.z = 0.25 + 1.2 - clapIn * 1.5;
      }
    }

    // ---- DEFEND ----
    if (animation === "defend") {
      // Wings fold forward covering chest
      const foldBlend = Math.min(t / 0.2, 1);
      if (lw) lw.rotation.z = -0.25 + foldBlend * 0.8;
      if (rw) rw.rotation.z = 0.25 - foldBlend * 0.8;
      // Head tuck down
      if (head) {
        head.position.y = 0.12 - foldBlend * 0.05;
        head.rotation.x = foldBlend * 0.3;
      }
    }

    // ---- DODGE ----
    if (animation === "dodge") {
      // Lateral shift
      const dodgePhase = t < 0.1 ? t / 0.1 : t < 0.2 ? 1 : t < 0.35 ? 1 - (t - 0.2) / 0.15 : 0;
      if (root) root.position.x = anim.dodgeDir * dodgePhase * 0.3;
    }

    // ---- HURT ----
    if (animation === "hurt") {
      // Backward lurch
      const hurtPhase = t < 0.1 ? t / 0.1 : t < 0.3 ? 1 - (t - 0.1) / 0.2 : 0;
      if (root) root.position.y = -hurtPhase * 0.05;
      if (body) {
        body.rotation.x = hurtPhase * 0.15;
      }
      // Emissive flash
      anim.hurtFlash = t < 0.15 ? 0.5 * (1 - t / 0.15) : 0;
      if (body && body.material instanceof THREE.MeshStandardMaterial) {
        body.material.emissiveIntensity = anim.hurtFlash;
        body.material.emissive.set("#ff3333");
      }
    } else {
      // Clear emissive when not hurt
      if (body && body.material instanceof THREE.MeshStandardMaterial) {
        body.material.emissiveIntensity = 0;
      }
    }

    // ---- CROW ----
    if (animation === "crow") {
      if (head) {
        head.position.y = 0.12 + blend * 0.06;
        head.rotation.x = -blend * 0.4;
      }
      if (lw) lw.rotation.z = -0.25 - blend * 0.3;
      if (rw) rw.rotation.z = 0.25 + blend * 0.3;
      if (body) body.scale.set(1, 1 + blend * 0.05, 1);
    }

    // ---- STRUT ----
    if (animation === "strut") {
      const freq = 4;
      if (ll) ll.rotation.x = Math.sin(time * freq) * 0.25;
      if (rl) rl.rotation.x = Math.sin(time * freq + Math.PI) * 0.25;
      if (head) {
        head.position.y = 0.12 + 0.03;
        head.rotation.x = -0.15;
      }
      if (tail) tail.rotation.z = Math.sin(time * 2) * 0.15;
      // Wings slightly out (proudly)
      if (lw) lw.rotation.z = -0.35;
      if (rw) rw.rotation.z = 0.35;
    }

    // ---- VICTORY ----
    if (animation === "victory") {
      const vBlend = Math.min(t / 0.3, 1);
      // Wings spread wide
      if (lw) lw.rotation.z = -0.25 - vBlend * 1.0;
      if (rw) rw.rotation.z = 0.25 + vBlend * 1.0;
      // Head up, "beak open" via rotation
      if (head) {
        head.position.y = 0.12 + vBlend * 0.06;
        head.rotation.x = -vBlend * 0.35;
      }
      // Body puff up
      if (body) {
        const s = 1 + vBlend * 0.1;
        body.scale.set(s, s, s);
      }
    }

    // ---- DEFEAT ----
    if (animation === "defeat") {
      const dBlend = Math.min(t / 0.5, 1);
      // Body lowers
      if (root) root.position.y = -dBlend * 0.15;
      // Wings droop
      if (lw) lw.rotation.z = -0.25 + dBlend * 0.6;
      if (rw) rw.rotation.z = 0.25 - dBlend * 0.6;
      // Head down
      if (head) {
        head.position.y = 0.12 - dBlend * 0.06;
        head.rotation.x = dBlend * 0.4;
      }
      // Legs buckle
      if (ll) ll.rotation.x = dBlend * 0.3;
      if (rl) rl.rotation.x = dBlend * 0.3;
    }

    // ---- SPECIAL ----
    if (animation === "special") {
      // Aura pulse
      if (aura) {
        aura.intensity = 1 + Math.sin(time * 6) * 1.5;
        aura.visible = true;
      }
      // Body glow
      if (body && body.material instanceof THREE.MeshStandardMaterial) {
        body.material.emissiveIntensity = 0.3 + Math.sin(time * 6) * 0.2;
        body.material.emissive.set(appearance.bodyColor);
      }
      // Slight pulsing scale
      if (body) {
        const pulse = 1 + Math.sin(time * 4) * 0.03;
        body.scale.set(pulse, pulse, pulse);
      }
    } else {
      if (aura && animation !== "phoenix_ascend") {
        aura.visible = false;
        aura.intensity = 0;
      }
    }

    // ---- PHOENIX_ASCEND ----
    if (animation === "phoenix_ascend") {
      const pBlend = Math.min(t / 0.8, 1);
      // Scale up
      if (body) {
        const s = 1 + pBlend * 0.2;
        body.scale.set(s, s, s);
      }
      // Wings max spread
      if (lw) lw.rotation.z = -0.25 - pBlend * 1.3;
      if (rw) rw.rotation.z = 0.25 + pBlend * 1.3;
      // Head up
      if (head) {
        head.position.y = 0.12 + pBlend * 0.08;
        head.rotation.x = -pBlend * 0.4;
      }
      // Golden glow
      if (aura) {
        aura.visible = true;
        aura.color.set("#FFD700");
        aura.intensity = 2 + pBlend * 3;
      }
      // All materials go golden emissive
      if (body && body.material instanceof THREE.MeshStandardMaterial) {
        body.material.emissiveIntensity = pBlend * 0.8;
        body.material.emissive.lerpColors(
          new THREE.Color(appearance.bodyColor),
          new THREE.Color("#FFD700"),
          pBlend,
        );
      }
      // Levitate
      if (root) root.position.y = pBlend * 0.2;
    }
  });

  // ---------------------------------------------------------
  // JSX tree
  // ---------------------------------------------------------
  return (
    <group ref={rootRef} scale={bodyScale}>
      {/* Aura point light (hidden by default, used by special/phoenix) */}
      <pointLight
        ref={auralightRef}
        position={[0, 0.2, 0]}
        color="#00f0ff"
        intensity={0}
        distance={3}
        visible={false}
      />

      {/* ============ TORSO ============ */}
      <mesh ref={bodyRef} position={[0, 0, 0]} castShadow>
        <sphereGeometry args={[0.2, 14, 12]} />
        <meshStandardMaterial
          color={appearance.bodyColor}
          roughness={0.6}
          metalness={0.1}
        />
      </mesh>

      {/* Feather detail — outward-pointing small cones */}
      {featherDensity <= 0.7 && (
        <group>
          {Array.from({ length: 24 }).map((_, i) => {
            const theta = (i / 12) * Math.PI * 2;
            const row = i < 12 ? 0 : 1;
            const yOff = row === 0 ? 0.02 : -0.06;
            const r = 0.19;
            return (
              <mesh
                key={`feather-${i}`}
                position={[Math.cos(theta) * r, yOff, Math.sin(theta) * r]}
                rotation={[0, -theta + Math.PI / 2, row === 0 ? -0.3 : -0.5]}
                castShadow
              >
                <coneGeometry args={[0.015, 0.06, 4]} />
                <meshStandardMaterial color={appearance.bodyColor} roughness={0.7} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Silkie fur overlay */}
      {featherDensity > 0.7 && (
        <group position={[0, 0, 0]}>
          <SilkieFur color={appearance.bodyColor} />
        </group>
      )}

      {/* ============ NECK ============ */}
      <group ref={neckRef} position={[0, 0.18, 0.06]}>
        <mesh rotation={[-0.2, 0, 0]} castShadow material={bodyMat}>
          <cylinderGeometry args={[0.06, 0.08, 0.25, 8]} />
        </mesh>

        {/* ============ HEAD ============ */}
        <group ref={headRef} position={[0, 0.12, 0.04]}>
          <mesh castShadow material={bodyMat}>
            <sphereGeometry args={[0.12, 12, 10]} />
          </mesh>

          {/* Comb */}
          <Comb style={combStyle} color={appearance.combColor} />

          {/* Upper beak */}
          <mesh
            position={[0, 0.005, 0.12]}
            rotation={[Math.PI / 2 - 0.1, 0, 0]}
            castShadow
            material={beakMat}
          >
            <coneGeometry args={[0.025, 0.05, 6]} />
          </mesh>
          {/* Lower beak (smaller) */}
          <mesh
            position={[0, -0.015, 0.11]}
            rotation={[Math.PI / 2 + 0.2, 0, 0]}
            castShadow
            material={beakMat}
          >
            <coneGeometry args={[0.018, 0.035, 6]} />
          </mesh>

          {/* Wattle (2 small spheres below beak) */}
          <mesh position={[-0.015, -0.06, 0.09]} material={wattleMat} castShadow>
            <sphereGeometry args={[0.02, 6, 6]} />
          </mesh>
          <mesh position={[0.015, -0.06, 0.09]} material={wattleMat} castShadow>
            <sphereGeometry args={[0.02, 6, 6]} />
          </mesh>

          {/* Eyes */}
          <Eye side="left" eyeColor={eyeColor} />
          <Eye side="right" eyeColor={eyeColor} />
        </group>
      </group>

      {/* ============ WINGS ============ */}
      <mesh
        ref={leftWingRef}
        position={[0.18, 0.02, -0.02]}
        rotation={[0, 0, -0.25]}
        castShadow
        material={bodyMat}
      >
        <boxGeometry args={[0.02, 0.18, 0.12]} />
      </mesh>
      <mesh
        ref={rightWingRef}
        position={[-0.18, 0.02, -0.02]}
        rotation={[0, 0, 0.25]}
        castShadow
        material={bodyMat}
      >
        <boxGeometry args={[0.02, 0.18, 0.12]} />
      </mesh>

      {/* ============ LEGS ============ */}
      <Leg color={appearance.legColor} side="left" legRef={leftLegRef} />
      <Leg color={appearance.legColor} side="right" legRef={rightLegRef} />

      {/* ============ TAIL ============ */}
      <group ref={tailRef} position={[0, 0.08, -0.18]}>
        <Tail
          style={tailStyle}
          color={appearance.tailColor}
          isOnagadori={isOnagadori}
        />
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// BREED → GLB PATH MAPPING
// ---------------------------------------------------------------------------
const BREED_GLB: Record<string, string> = {
  shamo: "/models/rooster-world/roosters/shamo.glb",
  silkie: "/models/rooster-world/roosters/silkie.glb",
  ogye: "/models/rooster-world/roosters/ogye.glb",
  betong: "/models/rooster-world/roosters/betong.glb",
  onagadori: "/models/rooster-world/roosters/onagadori.glb",
  malay: "/models/rooster-world/roosters/malay.glb",
  cochin: "/models/rooster-world/roosters/cochin.glb",
  sumatra: "/models/rooster-world/roosters/sumatra.glb",
  meshy_custom: "/models/rooster-world/roosters/meshy-custom.glb",
};

// Animation name mapping (GLB animation names → our AnimationState)
const ANIM_MAP: Partial<Record<AnimationState, string>> = {
  idle: "idle",
  walk: "walk",
  run: "run",
  attack_claw: "attack",
  defend: "defend",
  dodge: "dodge",
  hurt: "hurt",
  peck: "peck",
};

// ---------------------------------------------------------------------------
// Error Boundary — catches GLB loading failures gracefully
// ---------------------------------------------------------------------------
class RoosterModelGLBErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

// ---------------------------------------------------------------------------
// GLB-BASED ROOSTER MODEL
// ---------------------------------------------------------------------------
interface RoosterModelGLBProps {
  breed: string;
  appearance: RoosterAppearance;
  animation: AnimationState;
  equipment?: RoosterEquipment;
  customGlbUrl?: string;
}

function RoosterModelGLB({ breed, appearance, animation, equipment, customGlbUrl }: RoosterModelGLBProps) {
  const glbPath = customGlbUrl || BREED_GLB[breed] || BREED_GLB.betong;
  const gltf = useGLTF(glbPath);

  // Clone scene per-instance to avoid shared skeleton conflicts in multiplayer
  const clonedScene = useMemo(() => cloneSkinnedMesh(gltf.scene), [gltf.scene]);
  const { actions } = useAnimations(gltf.animations, clonedScene);

  // Apply body scale from appearance
  const bodyScale = resolveBodyScale(appearance);

  // Play animation — crossfade between states
  useEffect(() => {
    const animName = ANIM_MAP[animation] || "idle";
    const action = actions[animName];
    if (action) {
      action.reset().fadeIn(0.3).play();
      return () => {
        action.fadeOut(0.3);
      };
    }
  }, [animation, actions]);

  return (
    <group scale={bodyScale}>
      <primitive object={clonedScene} dispose={null} />
      {/* Equipment attached as children of bone nodes */}
      {equipment?.leftSpur && (
        <AttachedItem scene={clonedScene} boneName="attach_left_spur" modelPath={equipment.leftSpur.modelPath} />
      )}
      {equipment?.rightSpur && (
        <AttachedItem scene={clonedScene} boneName="attach_right_spur" modelPath={equipment.rightSpur.modelPath} mirror />
      )}
      {equipment?.leftWing && (
        <AttachedItem scene={clonedScene} boneName="attach_left_wing" modelPath={equipment.leftWing.modelPath} />
      )}
      {equipment?.rightWing && (
        <AttachedItem scene={clonedScene} boneName="attach_right_wing" modelPath={equipment.rightWing.modelPath} mirror />
      )}
      {equipment?.head && (
        <AttachedItem scene={clonedScene} boneName="attach_head" modelPath={equipment.head.modelPath} />
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------
// EXPORTED COMPONENT — tries GLB first, falls back to primitive geometry
// ---------------------------------------------------------------------------
export function RoosterModel(props: RoosterModelProps) {
  const breed = props.appearance?.breed || "betong";
  // Custom GLB URL (e.g. Meshy-generated) takes priority over breed mapping
  const glbPath = props.customGlbUrl || BREED_GLB[breed];

  // If no GLB path mapped for this breed, use primitive directly
  if (!glbPath) {
    return <RoosterModelPrimitive {...props} />;
  }

  return (
    <Suspense fallback={<RoosterModelPrimitive {...props} />}>
      <RoosterModelGLBErrorBoundary fallback={<RoosterModelPrimitive {...props} />}>
        <RoosterModelGLB
          breed={breed}
          appearance={props.appearance}
          animation={props.animation}
          equipment={props.equipment}
          customGlbUrl={props.customGlbUrl}
        />
      </RoosterModelGLBErrorBoundary>
    </Suspense>
  );
}
