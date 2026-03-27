"use client";

import { useRef, useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { seededRandom } from "@/lib/rooster-world/random";
import { getGameTime } from "@/components/rooster-world/npc/NPCScheduler";
import type { GameTime } from "@/components/rooster-world/npc/NPCScheduler";

// -------------------------------------------------------
// Props
// -------------------------------------------------------

interface DayNightCycleProps {
  onTimeChange?: (hour: number, isDay: boolean) => void;
}

// -------------------------------------------------------
// Color helpers
// -------------------------------------------------------

const DAY_AMBIENT_INTENSITY = 0.4;
const NIGHT_AMBIENT_INTENSITY = 0.08;
const DAY_DIR_INTENSITY = 0.8;
const NIGHT_DIR_INTENSITY = 0.15;

const COLOR_DAY_LIGHT = new THREE.Color("#FFF5E6");
const COLOR_NIGHT_LIGHT = new THREE.Color("#4466AA");
const COLOR_SUNRISE_TINT = new THREE.Color("#FF8844");
const COLOR_SUNSET_TINT = new THREE.Color("#FF5533");

const COLOR_DAY_FOG = new THREE.Color("#87CEEB");
const COLOR_NIGHT_FOG = new THREE.Color("#0A0E2A");
const COLOR_SUNRISE_FOG = new THREE.Color("#FF9966");
const COLOR_SUNSET_FOG = new THREE.Color("#CC4422");

const STAR_COUNT = 200;
const STAR_RADIUS = 120;

// -------------------------------------------------------
// Interpolation utils
// -------------------------------------------------------

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getLightingFactors(hour: number, minute: number): {
  dayFactor: number;       // 0 = full night, 1 = full day
  sunriseFactor: number;   // 0-1, peaks during sunrise
  sunsetFactor: number;    // 0-1, peaks during sunset
} {
  const t = hour + minute / 60;

  // dayFactor: smooth ramp from night to day
  // Sunrise transition: 5:00 - 7:00
  // Sunset transition:  17:00 - 19:00
  const sunriseUp = smoothstep(5, 7, t);
  const sunsetDown = 1 - smoothstep(17, 19, t);
  const dayFactor = Math.min(sunriseUp, sunsetDown);

  // Sunrise intensity peak around 6:00
  const sunriseFactor = t >= 5 && t <= 7
    ? 1 - Math.abs((t - 6) / 1)
    : 0;

  // Sunset intensity peak around 18:00
  const sunsetFactor = t >= 17 && t <= 19
    ? 1 - Math.abs((t - 18) / 1)
    : 0;

  return {
    dayFactor: Math.max(0, Math.min(1, dayFactor)),
    sunriseFactor: Math.max(0, sunriseFactor),
    sunsetFactor: Math.max(0, sunsetFactor),
  };
}

// -------------------------------------------------------
// Component
// -------------------------------------------------------

export function DayNightCycle({ onTimeChange }: DayNightCycleProps) {
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const starsRef = useRef<THREE.InstancedMesh>(null);
  const lastHourRef = useRef<number>(-1);

  // Pre-allocate temp color objects
  const tempColor = useMemo(() => new THREE.Color(), []);
  const tempFogColor = useMemo(() => new THREE.Color(), []);

  // Generate star positions
  const starMatrices = useMemo(() => {
    const rng = seededRandom(1001);
    const matrices: THREE.Matrix4[] = [];
    for (let i = 0; i < STAR_COUNT; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      // Stars only on upper hemisphere
      const adjustedPhi = phi * 0.4; // compress to upper half
      const x = STAR_RADIUS * Math.sin(adjustedPhi) * Math.cos(theta);
      const y = STAR_RADIUS * Math.cos(adjustedPhi) + 10; // offset upward
      const z = STAR_RADIUS * Math.sin(adjustedPhi) * Math.sin(theta);
      const scale = 0.05 + rng() * 0.12;
      const mat = new THREE.Matrix4();
      mat.makeTranslation(x, y, z);
      mat.scale(new THREE.Vector3(scale, scale, scale));
      matrices.push(mat);
    }
    return matrices;
  }, []);

  // Initialize star instanced mesh matrices
  useEffect(() => {
    if (!starsRef.current) return;
    for (let i = 0; i < starMatrices.length; i++) {
      starsRef.current.setMatrixAt(i, starMatrices[i]);
    }
    starsRef.current.instanceMatrix.needsUpdate = true;
  }, [starMatrices]);

  // Stable callback ref for onTimeChange
  const onTimeChangeRef = useRef(onTimeChange);
  // eslint-disable-next-line react-hooks/refs
  onTimeChangeRef.current = onTimeChange;

  useFrame((state) => {
    const gameTime: GameTime = getGameTime();
    const { hour, minute, isDay } = gameTime;
    const { dayFactor, sunriseFactor, sunsetFactor } = getLightingFactors(hour, minute);

    // ----- Ambient Light -----
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        NIGHT_AMBIENT_INTENSITY,
        DAY_AMBIENT_INTENSITY,
        dayFactor
      );
      // Slight warm tint at sunrise/sunset
      tempColor.copy(COLOR_NIGHT_LIGHT).lerp(COLOR_DAY_LIGHT, dayFactor);
      if (sunriseFactor > 0) tempColor.lerp(COLOR_SUNRISE_TINT, sunriseFactor * 0.3);
      if (sunsetFactor > 0) tempColor.lerp(COLOR_SUNSET_TINT, sunsetFactor * 0.3);
      ambientRef.current.color.copy(tempColor);
    }

    // ----- Directional Light -----
    if (dirLightRef.current) {
      dirLightRef.current.intensity = THREE.MathUtils.lerp(
        NIGHT_DIR_INTENSITY,
        DAY_DIR_INTENSITY,
        dayFactor
      );
      tempColor.copy(COLOR_NIGHT_LIGHT).lerp(COLOR_DAY_LIGHT, dayFactor);
      if (sunriseFactor > 0) tempColor.lerp(COLOR_SUNRISE_TINT, sunriseFactor * 0.5);
      if (sunsetFactor > 0) tempColor.lerp(COLOR_SUNSET_TINT, sunsetFactor * 0.5);
      dirLightRef.current.color.copy(tempColor);

      // Move sun position based on time of day
      const sunAngle = (gameTime.dayProgress * Math.PI * 2) - Math.PI / 2;
      dirLightRef.current.position.set(
        Math.cos(sunAngle) * 30,
        Math.max(5, Math.sin(sunAngle) * 30 + 15),
        10
      );
    }

    // ----- Scene Fog -----
    if (state.scene.fog instanceof THREE.Fog) {
      tempFogColor.copy(COLOR_NIGHT_FOG).lerp(COLOR_DAY_FOG, dayFactor);
      if (sunriseFactor > 0) tempFogColor.lerp(COLOR_SUNRISE_FOG, sunriseFactor * 0.4);
      if (sunsetFactor > 0) tempFogColor.lerp(COLOR_SUNSET_FOG, sunsetFactor * 0.4);
      state.scene.fog.color.copy(tempFogColor);
    }

    // ----- CSS Variable for non-canvas elements -----
    if (typeof document !== "undefined") {
      const bgHex = tempFogColor.getHexString();
      document.body.style.setProperty("--rooster-sky-color", `#${bgHex}`);
      document.body.style.setProperty("--rooster-is-night", isDay ? "0" : "1");
    }

    // ----- Stars -----
    if (starsRef.current) {
      const material = starsRef.current.material as THREE.MeshBasicMaterial;
      // Stars visible at night, fade during day
      const starOpacity = 1 - dayFactor;
      material.opacity = starOpacity;
      material.visible = starOpacity > 0.01;
    }

    // ----- Hour change callback -----
    if (hour !== lastHourRef.current) {
      lastHourRef.current = hour;
      onTimeChangeRef.current?.(hour, isDay);
    }
  });

  return (
    <>
      {/* Ambient light */}
      <ambientLight ref={ambientRef} intensity={DAY_AMBIENT_INTENSITY} color="#FFF5E6" />

      {/* Main directional (sun/moon) */}
      <directionalLight
        ref={dirLightRef}
        position={[20, 30, 10]}
        intensity={DAY_DIR_INTENSITY}
        color="#FFF5E6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={80}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-bias={-0.001}
      />

      {/* Fog — must match scene config */}
      <fog attach="fog" args={["#87CEEB", 60, 150]} />

      {/* Stars — InstancedMesh for performance */}
      <instancedMesh
        ref={starsRef}
        args={[undefined, undefined, STAR_COUNT]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 4, 4]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}
