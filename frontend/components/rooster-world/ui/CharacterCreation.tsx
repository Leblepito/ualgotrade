"use client";

import { useState, useMemo, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { getBreedById, type Breed as BreedData } from "@/lib/rooster-world/breeds";
import { RoosterModel } from "@/components/rooster-world/player/RoosterModel";
import type { RoosterAppearance } from "@/lib/rooster-world/types";
import { BreedSelector } from "./BreedSelector";
import { AppearanceCustomizer } from "./AppearanceCustomizer";
import { StatPreview } from "./StatPreview";

interface CharacterCreationProps {
  onComplete: (data: { name: string; breedId: string; appearance: object }) => void;
}

export function CharacterCreation({ onComplete }: CharacterCreationProps) {
  const [name, setName] = useState("");
  const [selectedBreedId, setSelectedBreedId] = useState<string | null>(null);
  const [appearance, setAppearance] = useState({
    bodyColor: "",
    tailColor: "",
    legColor: "",
  });
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const selectedBreed = useMemo<BreedData | undefined>(
    () => (selectedBreedId ? getBreedById(selectedBreedId) : undefined),
    [selectedBreedId]
  );

  // Sync appearance defaults when breed changes
  function handleBreedSelect(breedId: string) {
    setSelectedBreedId(breedId);
    const breed = getBreedById(breedId);
    if (breed) {
      setAppearance({
        bodyColor: breed.appearance.bodyColor,
        tailColor: breed.appearance.tailColor,
        legColor: breed.appearance.legColor,
      });
    }
    if (step < 3) setStep(3);
  }

  const canComplete = name.trim().length > 0 && selectedBreedId !== null;

  const previewAppearance = useMemo<RoosterAppearance | undefined>(() => {
    if (!selectedBreed) return undefined;
    const ba = selectedBreed.appearance;
    return {
      bodyColor: appearance.bodyColor || ba.bodyColor,
      combColor: ba.combColor,
      tailColor: appearance.tailColor || ba.tailColor,
      beakColor: ba.beakColor,
      legColor: appearance.legColor || ba.legColor,
      featherPattern: "solid",
      combType: ba.combStyle === "none" ? "single" : (ba.combStyle as "single" | "rose" | "pea" | "walnut"),
      tailLength: ba.tailStyle === "flowing" || ba.tailStyle === "plume"
        ? "long"
        : ba.tailStyle === "fan"
          ? "medium"
          : "short",
      bodySize: ba.bodyScale[0] >= 1.1 ? "large" : ba.bodyScale[0] <= 0.9 ? "small" : "medium",
      eyeColor: ba.eyeColor,
      featherDensity: ba.featherDensity,
      bodyScale: ba.bodyScale,
      combStyle: ba.combStyle,
      tailStyle: ba.tailStyle,
    };
  }, [selectedBreed, appearance]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col lg:flex-row bg-[#0a0a0f] overflow-hidden">
      {/* ============ LEFT PANEL — UI Form (45%) ============ */}
      <div className="w-full lg:w-[45%] h-[60vh] lg:h-full overflow-y-auto custom-scrollbar relative">
        {/* Background decorative gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0f] via-[#1a0f0a] to-[#0a0a0f] opacity-50 pointer-events-none" />
        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-amber-500/30 to-transparent" />

        <div className="relative z-10 p-6 lg:p-10 max-w-xl mx-auto">
          {/* Title */}
          <h1 className="font-display text-4xl lg:text-5xl font-bold bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 bg-clip-text text-transparent mb-2">
            Rise of the Phoenix
          </h1>
          <p className="text-amber-400/70 text-sm italic mb-8 leading-relaxed">
            In ancient Asia, roosters were fallen Phoenix reborn in mortal form.
            Each breed carries the ember of a celestial fire, waiting to be awakened
            by a worthy guardian. Choose your champion wisely.
          </p>

          {/* Step indicators */}
          <div className="flex items-center gap-2 mb-8">
            {[1, 2, 3, 4].map((s) => (
              <button
                key={s}
                onClick={() => {
                  if (s === 1) setStep(1);
                  if (s === 2) setStep(2);
                  if (s === 3 && selectedBreedId) setStep(3);
                  if (s === 4 && selectedBreedId) setStep(4);
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  step === s
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : s < step || (s <= 2)
                      ? "text-slate-500 hover:text-slate-400 border border-white/5"
                      : "text-slate-400 border border-white/5 opacity-50"
                }`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  step === s
                    ? "bg-amber-500 text-black"
                    : step > s
                      ? "bg-amber-500/30 text-amber-400"
                      : "bg-white/5 text-slate-400"
                }`}>
                  {step > s ? "\u2713" : s}
                </span>
                <span className="hidden sm:inline">
                  {s === 1 && "Name"}
                  {s === 2 && "Breed"}
                  {s === 3 && "Appearance"}
                  {s === 4 && "Stats"}
                </span>
              </button>
            ))}
          </div>

          {/* STEP 1: Name */}
          {step === 1 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Name Your Champion
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value.slice(0, 20))}
                    placeholder="Enter a legendary name..."
                    className="w-full rounded-xl border border-amber-500/30 bg-white/[0.03] px-4 py-3.5 text-white placeholder:text-slate-400 focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/20 transition-all"
                    autoFocus
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    {name.length}/20
                  </span>
                </div>
              </div>
              <button
                onClick={() => name.trim() && setStep(2)}
                disabled={!name.trim()}
                className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 py-3.5 font-semibold text-black transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Choose Breed
              </button>
            </div>
          )}

          {/* STEP 2: Breed */}
          {step === 2 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <BreedSelector
                selectedBreedId={selectedBreedId}
                onSelect={handleBreedSelect}
              />
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] py-3 text-sm text-slate-400 hover:bg-white/[0.06] transition"
                >
                  Back
                </button>
                <button
                  onClick={() => selectedBreedId && setStep(3)}
                  disabled={!selectedBreedId}
                  className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 py-3 font-semibold text-black disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  Customize
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Appearance */}
          {step === 3 && selectedBreedId && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <AppearanceCustomizer
                breedId={selectedBreedId}
                appearance={appearance}
                onChange={setAppearance}
              />
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setStep(2)}
                  className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] py-3 text-sm text-slate-400 hover:bg-white/[0.06] transition"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(4)}
                  className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 py-3 font-semibold text-black transition-all"
                >
                  View Stats
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Stats */}
          {step === 4 && selectedBreedId && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <StatPreview breedId={selectedBreedId} />
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setStep(3)}
                  className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] py-3 text-sm text-slate-400 hover:bg-white/[0.06] transition"
                >
                  Back
                </button>
                <button
                  onClick={() => {
                    if (canComplete) {
                      onComplete({
                        name: name.trim(),
                        breedId: selectedBreedId!,
                        appearance,
                      });
                    }
                  }}
                  disabled={!canComplete}
                  className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:via-yellow-400 hover:to-amber-500 py-3.5 font-bold text-black transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-lg shadow-amber-500/20"
                >
                  Begin Your Journey
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============ RIGHT PANEL — 3D Preview (55%) ============ */}
      <div className="w-full lg:w-[55%] h-[40vh] lg:h-full relative">
        {/* Starfield background */}
        <div
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(1px 1px at 10% 20%, rgba(255,255,255,0.3) 0%, transparent 100%),
              radial-gradient(1px 1px at 30% 50%, rgba(255,255,255,0.2) 0%, transparent 100%),
              radial-gradient(1px 1px at 50% 10%, rgba(255,255,255,0.25) 0%, transparent 100%),
              radial-gradient(1px 1px at 70% 60%, rgba(255,255,255,0.15) 0%, transparent 100%),
              radial-gradient(1px 1px at 90% 30%, rgba(255,255,255,0.2) 0%, transparent 100%),
              radial-gradient(1px 1px at 15% 80%, rgba(255,255,255,0.2) 0%, transparent 100%),
              radial-gradient(1px 1px at 45% 70%, rgba(255,255,255,0.15) 0%, transparent 100%),
              radial-gradient(1px 1px at 65% 90%, rgba(255,255,255,0.25) 0%, transparent 100%),
              radial-gradient(1px 1px at 85% 15%, rgba(255,255,255,0.2) 0%, transparent 100%),
              radial-gradient(1px 1px at 25% 40%, rgba(255,255,255,0.18) 0%, transparent 100%),
              radial-gradient(1px 1px at 55% 85%, rgba(255,255,255,0.22) 0%, transparent 100%),
              radial-gradient(1px 1px at 75% 45%, rgba(255,255,255,0.17) 0%, transparent 100%),
              radial-gradient(ellipse at center, rgba(139,69,19,0.08) 0%, transparent 60%),
              #0a0a0f
            `,
          }}
        />

        {/* Left edge glow line */}
        <div className="absolute top-0 left-0 w-px h-full bg-gradient-to-b from-transparent via-amber-500/20 to-transparent hidden lg:block" />

        {/* 3D Canvas */}
        <div className="absolute inset-0">
          {previewAppearance ? (
            <Canvas
              camera={{ fov: 40, near: 0.1, far: 50, position: [0, 1.5, 4] }}
              gl={{
                antialias: true,
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.2,
              }}
            >
              <Suspense fallback={null}>
                <ambientLight intensity={0.4} color="#ffd4a0" />
                <directionalLight position={[5, 8, 5]} intensity={1.2} color="#fff5e0" castShadow />
                <pointLight position={[-3, 2, 2]} intensity={0.5} color="#ff8c00" />
                <pointLight position={[3, 1, -2]} intensity={0.3} color="#00f0ff" />

                <RoosterModel appearance={previewAppearance} animation="idle" />

                {/* Ground disc */}
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
                  <circleGeometry args={[1.5, 32]} />
                  <meshStandardMaterial color="#1a1510" transparent opacity={0.6} />
                </mesh>

                <OrbitControls
                  enablePan={false}
                  enableZoom={false}
                  minPolarAngle={Math.PI / 4}
                  maxPolarAngle={Math.PI / 2.2}
                  autoRotate
                  autoRotateSpeed={1.5}
                  target={[0, 0.6, 0]}
                />
              </Suspense>
            </Canvas>
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="text-center">
                <div className="text-6xl mb-4 opacity-30">&#x9E21;</div>
                <p className="text-slate-400 text-sm">Select a breed to preview</p>
              </div>
            </div>
          )}
        </div>

        {/* Breed info overlay at bottom */}
        {selectedBreed && (
          <div className="absolute bottom-4 left-4 right-4 lg:bottom-8 lg:left-8 lg:right-8 z-10">
            <div className="rounded-xl border border-white/[0.06] bg-black/60 backdrop-blur-md px-5 py-3 flex items-center justify-between">
              <div>
                <p className="text-white font-bold text-lg">{selectedBreed.name}</p>
                <p className="text-slate-400 text-xs">{selectedBreed.origin}</p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  selectedBreed.type === "aggressive"
                    ? "bg-red-500/20 text-red-400 border border-red-500/30"
                    : selectedBreed.type === "defensive"
                      ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                      : selectedBreed.type === "balanced"
                        ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                        : selectedBreed.type === "support"
                          ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                          : selectedBreed.type === "assassin"
                            ? "bg-slate-500/20 text-slate-300 border border-slate-500/30"
                            : "bg-amber-500/20 text-amber-300 border border-amber-400/30"
                }`}
              >
                {selectedBreed.type.charAt(0).toUpperCase() + selectedBreed.type.slice(1)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
