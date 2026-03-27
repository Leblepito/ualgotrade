"use client";

import { useState, useMemo } from "react";
import type { PlayerUpdate } from "@/lib/rooster-world/multiplayer";
import type { RoosterFullStats, RoosterAppearance } from "@/lib/rooster-world/types";
import { calculateBreedingSuccess, type ParentProfile } from "@/lib/rooster-world/genetics";
import { GeneticsPreview } from "./GeneticsPreview";

interface BreedingPanelProps {
  currentZone: string;
  playerLevel: number;
  playerHappiness: number;
  playerStats: RoosterFullStats;
  playerAppearance: RoosterAppearance;
  playerBreed: string;
  playerGeneration: number;
  nearbyPlayers: Map<string, PlayerUpdate>;
  lastBreedTime?: number; // timestamp
  u2coinBalance: number;
  onBreed: (partnerId: string) => void;
  onClose: () => void;
}

// Stat radar for mini display — declared outside component to avoid re-creation during render
function MiniRadar({ stats, color }: { stats: Record<string, number>; color: string }) {
  const keys = ["str", "def", "agi", "wis", "cha", "crit"];
  const max = Math.max(...keys.map((k) => stats[k] ?? 10));
  const size = 80;
  const center = size / 2;
  const radius = size / 2 - 8;

  const points = keys.map((_, i) => {
    const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
    const val = (stats[keys[i]] ?? 5) / Math.max(max, 1);
    return [center + Math.cos(angle) * radius * val, center + Math.sin(angle) * radius * val];
  });

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ") + " Z";

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {/* Grid */}
      {[0.33, 0.66, 1].map((r) => (
        <polygon
          key={r}
          points={keys
            .map((_, i) => {
              const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
              return `${center + Math.cos(angle) * radius * r},${center + Math.sin(angle) * radius * r}`;
            })
            .join(" ")}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={0.5}
        />
      ))}
      {/* Data */}
      <path d={pathD} fill={color} fillOpacity={0.3} stroke={color} strokeWidth={1.5} />
      {/* Labels */}
      {keys.map((k, i) => {
        const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
        const x = center + Math.cos(angle) * (radius + 7);
        const y = center + Math.sin(angle) * (radius + 7);
        return (
          <text key={k} x={x} y={y} textAnchor="middle" dominantBaseline="central" fill="#94a3b8" fontSize={6}>
            {k.toUpperCase()}
          </text>
        );
      })}
    </svg>
  );
}

const BREED_COST = 500;
const BREED_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
const MIN_LEVEL = 25;
const MIN_HAPPINESS = 60;

export function BreedingPanel({
  currentZone,
  playerLevel,
  playerHappiness,
  playerStats,
  playerAppearance,
  playerBreed,
  playerGeneration,
  nearbyPlayers,
  lastBreedTime,
  u2coinBalance,
  onBreed,
  onClose,
}: BreedingPanelProps) {
  const [selectedPartner, setSelectedPartner] = useState<string | null>(null);
  const [breedingState, setBreedingState] = useState<"idle" | "proposing" | "animating" | "result">("idle");

  const [mountTime] = useState(() => Date.now());
  const isLotusSpring = currentZone === "hot_springs" || currentZone === "lotus_spring";
  const levelLocked = playerLevel < MIN_LEVEL;
  const happinessLocked = playerHappiness < MIN_HAPPINESS;
  const cooldownRemaining = lastBreedTime
    ? Math.max(0, BREED_COOLDOWN_MS - (mountTime - lastBreedTime))
    : 0;
  const onCooldown = cooldownRemaining > 0;
  const canAfford = u2coinBalance >= BREED_COST / 2; // 250 each

  // Filter eligible partners: level >= 25, same zone
  const eligiblePartners = useMemo(() => {
    return Array.from(nearbyPlayers.values()).filter(
      (p) => p.level >= MIN_LEVEL
    );
  }, [nearbyPlayers]);

  const selectedPlayerData = selectedPartner ? nearbyPlayers.get(selectedPartner) : null;

  // Build parent profiles for preview
  const myProfile: ParentProfile = {
    stats: playerStats,
    appearance: playerAppearance,
    generation: playerGeneration,
    breed: playerBreed,
    happiness: playerHappiness,
  };

  const partnerProfile: ParentProfile | null = selectedPlayerData
    ? {
        stats: {
          str: 10 + selectedPlayerData.level,
          def: 8 + selectedPlayerData.level,
          agi: 10 + selectedPlayerData.level,
          wis: 7 + selectedPlayerData.level,
          cha: 9 + selectedPlayerData.level,
          crit: 6 + selectedPlayerData.level,
          hp: 80 + selectedPlayerData.level * 2,
          sta: 70 + selectedPlayerData.level * 2,
        },
        appearance: {
          bodyColor: selectedPlayerData.appearance.bodyColor,
          combColor: selectedPlayerData.appearance.combColor,
          tailColor: selectedPlayerData.appearance.tailColor,
          beakColor: "#DAA520",
          legColor: "#FFD700",
          featherPattern: "solid" as const,
          combType: "single" as const,
          tailLength: "medium" as const,
          bodySize: "medium" as const,
          combStyle: "single" as const,
          tailStyle: "fan" as const,
        },
        generation: 1,
        breed: selectedPlayerData.breed,
        happiness: 80,
      }
    : null;

  const successRate = partnerProfile
    ? calculateBreedingSuccess(myProfile, partnerProfile)
    : 0;

  function formatCooldown(ms: number): string {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return `${h}h ${m}m`;
  }

  function handleBreed() {
    if (!selectedPartner) return;
    setBreedingState("proposing");
    // Simulate proposal acceptance (mock mode)
    setTimeout(() => {
      setBreedingState("animating");
      setTimeout(() => {
        onBreed(selectedPartner);
        setBreedingState("result");
      }, 3000);
    }, 1500);
  }

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl mx-4 rounded-2xl border border-white/10 bg-slate-950/95 backdrop-blur-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">Breeding Chamber</h2>
            <p className="text-xs text-slate-500">Lotus Springs Breeding Ground</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-400 hover:bg-white/10"
          >
            ESC
          </button>
        </div>

        {/* Lock messages */}
        {!isLotusSpring && (
          <div className="px-6 py-8 text-center">
            <div className="text-4xl mb-3">🏔️</div>
            <p className="text-amber-400 font-medium">Travel to Lotus Springs to breed</p>
            <p className="text-xs text-slate-500 mt-1">Breeding is only available in the Lotus Springs zone</p>
          </div>
        )}

        {isLotusSpring && levelLocked && (
          <div className="px-6 py-8 text-center">
            <div className="text-4xl mb-3">🔒</div>
            <p className="text-amber-400 font-medium">Reach Level {MIN_LEVEL} to breed</p>
            <p className="text-xs text-slate-500 mt-1">Current level: {playerLevel}</p>
          </div>
        )}

        {isLotusSpring && !levelLocked && happinessLocked && (
          <div className="px-6 py-8 text-center">
            <div className="text-4xl mb-3">😢</div>
            <p className="text-amber-400 font-medium">Your rooster needs to be happier ({MIN_HAPPINESS}%+)</p>
            <p className="text-xs text-slate-500 mt-1">Current happiness: {playerHappiness}%</p>
          </div>
        )}

        {/* Main content */}
        {isLotusSpring && !levelLocked && !happinessLocked && (
          <div className="p-6">
            {/* Two panels */}
            <div className="grid grid-cols-2 gap-6 mb-6">
              {/* Your rooster */}
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-center">
                <div className="text-[10px] text-slate-500 mb-2">YOUR ROOSTER</div>
                <MiniRadar stats={playerStats as unknown as Record<string, number>} color="#00f0ff" />
                <div className="mt-2 text-xs font-medium text-white capitalize">{playerBreed}</div>
                <div className="text-[10px] text-slate-500">Gen {playerGeneration}</div>
              </div>

              {/* Partner slot */}
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-center">
                <div className="text-[10px] text-slate-500 mb-2">PARTNER</div>
                {selectedPlayerData ? (
                  <>
                    <MiniRadar
                      stats={partnerProfile?.stats as unknown as Record<string, number> ?? {}}
                      color="#ff3366"
                    />
                    <div className="mt-2 text-xs font-medium text-white">{selectedPlayerData.name}</div>
                    <div className="text-[10px] text-slate-500">Lv.{selectedPlayerData.level} {selectedPlayerData.breed}</div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-20">
                    <div className="text-slate-400 text-sm">Select a partner</div>
                  </div>
                )}
              </div>
            </div>

            {/* Genetics preview */}
            {partnerProfile && (
              <GeneticsPreview parent1={myProfile} parent2={partnerProfile} />
            )}

            {/* Nearby players */}
            <div className="mt-4">
              <div className="text-[10px] text-slate-500 mb-2">NEARBY ROOSTERS ({eligiblePartners.length})</div>
              {eligiblePartners.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4">
                  No eligible partners nearby (need Lv.{MIN_LEVEL}+)
                </p>
              )}
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {eligiblePartners.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPartner(p.id)}
                    className={`w-full flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors
                      ${selectedPartner === p.id
                        ? "border-[#00f0ff]/40 bg-[#00f0ff]/10"
                        : "border-white/5 bg-white/[0.02] hover:bg-white/[0.05]"
                      }`}
                  >
                    <div
                      className="h-6 w-6 rounded-full flex-shrink-0"
                      style={{ backgroundColor: p.appearance.bodyColor }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-white truncate">{p.name}</div>
                      <div className="text-[10px] text-slate-500">Lv.{p.level} • {p.breed}</div>
                    </div>
                    {p.clanTag && (
                      <span className="text-[9px] text-slate-400 flex-shrink-0">{p.clanTag}</span>
                    )}
                    <span className="text-[10px] text-[#00f0ff] flex-shrink-0">Propose</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Breed button */}
            <div className="mt-4 flex items-center justify-between">
              <div className="text-xs text-slate-500">
                Cost: <span className="text-amber-400">{BREED_COST / 2} u2coin each</span>
                {onCooldown && (
                  <span className="ml-2 text-rose-400">Cooldown: {formatCooldown(cooldownRemaining)}</span>
                )}
              </div>

              <button
                onClick={handleBreed}
                disabled={!selectedPartner || onCooldown || !canAfford || breedingState !== "idle"}
                className="rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-6 py-2 text-sm font-medium text-white
                  disabled:opacity-30 disabled:cursor-not-allowed hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 transition-all"
              >
                {breedingState === "proposing"
                  ? "Proposing..."
                  : breedingState === "animating"
                  ? "Breeding..."
                  : breedingState === "result"
                  ? "Complete!"
                  : `Breed (${BREED_COST / 2} u2coin)`}
              </button>
            </div>

            {/* Success rate */}
            {selectedPartner && (
              <div className="mt-2 text-center">
                <span
                  className={`text-sm font-bold ${
                    successRate >= 0.8 ? "text-emerald-400" : successRate >= 0.6 ? "text-amber-400" : "text-rose-400"
                  }`}
                >
                  Success Rate: {Math.round(successRate * 100)}%
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
