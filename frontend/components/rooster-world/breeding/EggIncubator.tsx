"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GeneticProfile } from "@/lib/rooster-world/genetics";
import { seededRandom } from "@/lib/rooster-world/random";

interface EggData {
  id: string;
  parentColors: [string, string]; // parent body colors for egg appearance
  hatchAt: string; // ISO timestamp
  geneticPreview?: GeneticProfile;
}

interface EggIncubatorProps {
  eggs: EggData[];
  onHatch: (eggId: string) => void;
  onNameChick: (eggId: string, name: string) => void;
}

// 3D Egg component
function Egg3D({
  progress,
  color1,
  color2,
  isReady,
}: {
  progress: number;
  color1: string;
  color2: string;
  isReady: boolean;
}) {
  const eggRef = useRef<THREE.Group>(null);
  const crackRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (!eggRef.current) return;
    // Wobble increases with progress
    const wobbleIntensity = progress * 0.05;
    eggRef.current.rotation.z = Math.sin(Date.now() * 0.003 * (1 + progress)) * wobbleIntensity;
    eggRef.current.rotation.x = Math.cos(Date.now() * 0.002 * (1 + progress)) * wobbleIntensity * 0.5;

    // Glow when ready
    if (isReady && crackRef.current) {
      const mat = crackRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.5 + Math.sin(Date.now() * 0.005) * 0.3;
    }
  });

  // Blend parent colors for egg
  const eggColor = useMemo(() => {
    const c1 = new THREE.Color(color1);
    const c2 = new THREE.Color(color2);
    return c1.lerp(c2, 0.5);
  }, [color1, color2]);

  // Speckle color
  const speckleColor = useMemo(() => {
    return new THREE.Color(color1).offsetHSL(0.1, 0, -0.2);
  }, [color1]);

  // Pre-compute speckle positions to avoid Math.random() during render
  const speckleData = useMemo(() => {
    const rng = seededRandom(137);
    return Array.from({ length: 8 }, (_, i) => ({
      theta: (i / 8) * Math.PI * 2,
      phi: 0.3 + rng() * 1,
      size: 0.03 + rng() * 0.02,
    }));
  }, []);

  return (
    <group ref={eggRef}>
      {/* Egg body (ellipsoid) */}
      <mesh>
        <sphereGeometry args={[0.4, 16, 16]} />
        <meshStandardMaterial color={eggColor} roughness={0.3} metalness={0.1} />
      </mesh>
      {/* Top (slightly pointed) */}
      <mesh position={[0, 0.15, 0]} scale={[0.9, 1.2, 0.9]}>
        <sphereGeometry args={[0.35, 16, 16]} />
        <meshStandardMaterial color={eggColor} roughness={0.3} metalness={0.1} />
      </mesh>
      {/* Speckles */}
      {speckleData.map((s, i) => (
        <mesh
          key={i}
          position={[
            Math.sin(s.phi) * Math.cos(s.theta) * 0.38,
            Math.cos(s.phi) * 0.38 * 0.7,
            Math.sin(s.phi) * Math.sin(s.theta) * 0.38,
          ]}
        >
          <sphereGeometry args={[s.size, 6, 6]} />
          <meshStandardMaterial color={speckleColor} roughness={0.5} />
        </mesh>
      ))}
      {/* Crack lines when ready */}
      {isReady && (
        <mesh ref={crackRef} position={[0, 0.1, 0.35]}>
          <planeGeometry args={[0.2, 0.15]} />
          <meshStandardMaterial
            color="#FFD700"
            emissive="#FFD700"
            emissiveIntensity={0.5}
            transparent
            opacity={0.8}
          />
        </mesh>
      )}
      {/* Progress glow ring */}
      <mesh position={[0, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.5, 32, 1, 0, Math.PI * 2 * progress]} />
        <meshStandardMaterial
          color="#FFD700"
          emissive="#FFD700"
          emissiveIntensity={0.3}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

// Pre-computed particle positions for hatch animation
const HATCH_PARTICLES = (() => {
  const rng = seededRandom(999);
  return Array.from({ length: 20 }, () => ({
    pos: [(rng() - 0.5) * 1.5, rng() * 1, (rng() - 0.5) * 1.5] as [number, number, number],
    colorIdx: rng() < 0.5 ? 0 : 1,
  }));
})();

function HatchParticles({ color1, color2 }: { color1: string; color2: string }) {
  const colors = [color1, color2];
  return (
    <group>
      {HATCH_PARTICLES.map((p, i) => (
        <mesh key={i} position={p.pos}>
          <boxGeometry args={[0.05, 0.05, 0.05]} />
          <meshStandardMaterial
            color={colors[p.colorIdx]}
            emissive="#FFD700"
            emissiveIntensity={0.5}
          />
        </mesh>
      ))}
    </group>
  );
}

export function EggIncubator({ eggs, onHatch, onNameChick }: EggIncubatorProps) {
  const [now, setNow] = useState(() => Date.now());
  const [hatchingId, setHatchingId] = useState<string | null>(null);
  const [hatchedId, setHatchedId] = useState<string | null>(null);
  const [chickName, setChickName] = useState("");

  // Update timer every second
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  if (eggs.length === 0) return null;

  function formatTime(ms: number): string {
    if (ms <= 0) return "Ready!";
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${h}h ${m}m ${s}s`;
  }

  function handleHatch(eggId: string) {
    setHatchingId(eggId);
    // Hatch animation delay
    setTimeout(() => {
      setHatchingId(null);
      setHatchedId(eggId);
      onHatch(eggId);
    }, 2000);
  }

  function handleNameSubmit(eggId: string) {
    if (!chickName.trim()) return;
    onNameChick(eggId, chickName.trim());
    setHatchedId(null);
    setChickName("");
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-white">Incubator</span>
        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-400">
          {eggs.length} egg{eggs.length > 1 ? "s" : ""}
        </span>
      </div>

      {eggs.map((egg) => {
        const hatchTime = new Date(egg.hatchAt).getTime();
        const totalIncubation = 4 * 3600000; // default 4h; approximated from hatchAt
        const elapsed = now - (hatchTime - totalIncubation);
        const progress = Math.min(1, Math.max(0, elapsed / totalIncubation));
        const remaining = hatchTime - now;
        const isReady = remaining <= 0;
        const isHatching = hatchingId === egg.id;
        const isHatched = hatchedId === egg.id;

        return (
          <div
            key={egg.id}
            className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden"
          >
            {/* 3D Egg preview */}
            <div className="h-32 relative">
              <Canvas camera={{ position: [0, 0, 2], fov: 40 }}>
                <ambientLight intensity={0.6} />
                <pointLight position={[2, 2, 2]} intensity={0.8} />
                {!isHatching && !isHatched && (
                  <Egg3D
                    progress={progress}
                    color1={egg.parentColors[0]}
                    color2={egg.parentColors[1]}
                    isReady={isReady}
                  />
                )}
                {isHatching && (
                  // Particle explosion effect
                  <HatchParticles color1={egg.parentColors[0]} color2={egg.parentColors[1]} />
                )}
              </Canvas>

              {/* Timer overlay */}
              {!isHatched && (
                <div className="absolute bottom-2 left-0 right-0 text-center pointer-events-none">
                  <span
                    className={`text-xs font-mono font-bold ${isReady ? "text-emerald-400" : "text-amber-400"}`}
                  >
                    {isHatching ? "Hatching..." : formatTime(remaining)}
                  </span>
                </div>
              )}
            </div>

            {/* Progress bar */}
            <div className="h-1.5 bg-white/5">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-1000"
                style={{ width: `${progress * 100}%` }}
              />
            </div>

            {/* Actions */}
            <div className="p-3">
              {isHatched ? (
                // Name your chick
                <div className="space-y-2">
                  <div className="text-center">
                    <span className="text-sm text-emerald-400 font-medium">A new chick was born!</span>
                  </div>
                  {egg.geneticPreview && egg.geneticPreview.traits.length > 0 && (
                    <div className="text-center flex flex-wrap gap-1 justify-center">
                      {egg.geneticPreview.traits.map((t) => (
                        <span key={t} className="text-[10px] text-amber-400 font-medium">
                          ✨ {t}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={chickName}
                      onChange={(e) => setChickName(e.target.value.slice(0, 20))}
                      placeholder="Name your chick..."
                      className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-white/20"
                    />
                    <button
                      onClick={() => handleNameSubmit(egg.id)}
                      disabled={!chickName.trim()}
                      className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs text-emerald-400 hover:bg-emerald-500/30 disabled:opacity-30 transition-colors"
                    >
                      Welcome!
                    </button>
                  </div>
                </div>
              ) : isReady ? (
                <button
                  onClick={() => handleHatch(egg.id)}
                  disabled={isHatching}
                  className="w-full rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 py-2 text-sm font-medium text-black hover:from-amber-400 hover:to-yellow-400 disabled:opacity-60 transition-all"
                >
                  {isHatching ? "Hatching..." : "Hatch Now!"}
                </button>
              ) : (
                <div className="text-center text-[10px] text-slate-500">
                  Incubating... {Math.round(progress * 100)}% complete
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
