"use client";

/**
 * @file games/components/rooster/RoosterCreator.tsx
 * 4-step wizard for creating a new rooster.
 *
 * Step 1 — Name + Size
 * Step 2 — Colors + Pattern + Preset themes
 * Step 3 — 3D Model (optional, via Meshy)
 * Step 4 — Confirm + Create
 */

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import type { Rooster, RoosterStyle, PatternType, SizeType } from "@/lib/rooster";
import {
  generateStats,
  calcPowerRating,
  roosterStorage,
} from "@/lib/rooster";
import {
  requestPreviewModel,
  startPolling,
  type PollingHandle,
} from "@/lib/rooster/meshy";
import { StatBars } from "./StatBars";
import { RoosterCard } from "./RoosterCard";

// ---------------------------------------------------------------------------
// Constants / data
// ---------------------------------------------------------------------------

const SIZE_OPTIONS: { size: SizeType; label: string; desc: string; tradingMetaphor: string }[] = [
  {
    size: "small",
    label: "Small",
    desc: "+10% Speed, -10% HP",
    tradingMetaphor: "Scalper — fast in and out",
  },
  {
    size: "medium",
    label: "Medium",
    desc: "Balanced stats",
    tradingMetaphor: "Swing Trader — steady returns",
  },
  {
    size: "large",
    label: "Large",
    desc: "+15% HP, -10% Speed",
    tradingMetaphor: "Position Trader — holds strong",
  },
];

const PATTERN_OPTIONS: {
  pattern: PatternType;
  label: string;
  desc: string;
  tradingTerm: string;
  emoji: string;
}[] = [
  { pattern: "solid",   label: "Solid",   desc: "+2 all stats",      tradingTerm: "Blue Chip",      emoji: "⭐" },
  { pattern: "striped", label: "Striped", desc: "+3 DEF +3 SPD",     tradingTerm: "Diversified",    emoji: "🐯" },
  { pattern: "spotted", label: "Spotted", desc: "+8 STA",            tradingTerm: "HODL",           emoji: "🐆" },
  { pattern: "flame",   label: "Flame",   desc: "+4 ATK +2 SPD",     tradingTerm: "FOMO Bull",      emoji: "🔥" },
  { pattern: "ice",     label: "Ice",     desc: "+4 DEF +5 STA",     tradingTerm: "Diamond Hands",  emoji: "❄️" },
  { pattern: "shadow",  label: "Shadow",  desc: "+5 SPD +2 ATK",     tradingTerm: "Dark Pool",      emoji: "🌑" },
];

interface ThemePreset {
  label: string;
  icon: string;
  style: Pick<RoosterStyle, "bodyColor" | "combColor" | "tailColor" | "eyeColor" | "pattern">;
}

const PRESET_THEMES: ThemePreset[] = [
  {
    label: "Fire Lord",
    icon: "🔥",
    style: { bodyColor: "#cc2200", combColor: "#ff6600", tailColor: "#ff3300", eyeColor: "#ffaa00", pattern: "flame" },
  },
  {
    label: "Ice King",
    icon: "❄️",
    style: { bodyColor: "#0066cc", combColor: "#00ccff", tailColor: "#003399", eyeColor: "#99eeff", pattern: "ice" },
  },
  {
    label: "Shadow Walker",
    icon: "🌑",
    style: { bodyColor: "#1a0033", combColor: "#6600cc", tailColor: "#0d0019", eyeColor: "#cc00ff", pattern: "shadow" },
  },
  {
    label: "Golden Champion",
    icon: "🏆",
    style: { bodyColor: "#cc9900", combColor: "#ffcc00", tailColor: "#996600", eyeColor: "#ffffff", pattern: "solid" },
  },
  {
    label: "Forest Spirit",
    icon: "🌿",
    style: { bodyColor: "#226633", combColor: "#44aa55", tailColor: "#114422", eyeColor: "#88ff99", pattern: "spotted" },
  },
];

const COLOR_PRESETS = [
  "#cc3300", "#ff6600", "#ffcc00", "#33cc33",
  "#0066cc", "#6600cc", "#cc0066", "#334455",
];

// ---------------------------------------------------------------------------
// Step indicator
// ---------------------------------------------------------------------------

function StepDots({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center justify-center mb-6" role="tablist" aria-label="Creation steps">
      {Array.from({ length: total }, (_, i) => {
        const step = i + 1;
        const isDone   = step < current;
        const isActive = step === current;

        return (
          <div key={step} className="flex items-center">
            {/* Connecting line before this dot (skip first) */}
            {i > 0 && (
              <div
                className={`h-0.5 w-6 mx-1 rounded-full transition-colors duration-300 ${
                  isDone ? "bg-emerald-500" : "bg-slate-700"
                }`}
                aria-hidden="true"
              />
            )}
            <div
              role="tab"
              aria-selected={isActive}
              aria-label={`Step ${step}${isDone ? " (completed)" : isActive ? " (current)" : ""}`}
              className={`flex items-center justify-center rounded-full transition-all duration-200 ${
                isDone
                  ? "w-5 h-5 bg-emerald-500"
                  : isActive
                  ? "w-4 h-4 bg-cyan-500 animate-pulse ring-2 ring-cyan-500/30"
                  : "w-3 h-3 bg-slate-700"
              }`}
            >
              {isDone && (
                <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Color picker row
// ---------------------------------------------------------------------------

function ColorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <div className="flex items-center gap-1.5 flex-wrap">
        {COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            onClick={() => onChange(c)}
            className={`w-6 h-6 rounded-full border-2 transition-all ${
              value === c ? "border-white scale-110" : "border-white/20 hover:border-white/50"
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
        {/* Hex input */}
        <label className="relative cursor-pointer">
          <div
            className="w-6 h-6 rounded-full border-2 border-dashed border-white/30 flex items-center justify-center text-[8px] text-slate-400 hover:border-white/60 transition-all overflow-hidden"
            style={{ backgroundColor: value }}
            title="Custom colour"
          >
            <span className="sr-only">Custom</span>
          </div>
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Nav buttons
// ---------------------------------------------------------------------------

function NavButtons({
  onBack,
  onNext,
  nextLabel = "Next",
  nextDisabled = false,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
}) {
  return (
    <div className="flex gap-3 mt-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 text-sm font-medium transition-all"
        >
          Back
        </button>
      )}
      <button
        type="button"
        onClick={onNext}
        disabled={nextDisabled}
        className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {nextLabel}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface RoosterCreatorProps {
  onComplete: (rooster: Rooster) => void;
  onCancel: () => void;
  existingNames?: string[];
}

type MeshyStatus = "idle" | "requesting" | "polling" | "success" | "error" | "unavailable";

export function RoosterCreator({ onComplete, onCancel, existingNames = [] }: RoosterCreatorProps) {
  const [step, setStep] = useState(1);

  // Style state
  const [name, setName] = useState("");
  const [style, setStyle] = useState<RoosterStyle>({
    bodyColor: "#cc3300",
    combColor: "#ff6600",
    tailColor: "#900c3f",
    eyeColor: "#000000",
    pattern: "solid",
    size: "medium",
  });

  // Derived stats — recompute whenever style changes
  const stats = generateStats(1, style);
  const powerRating = calcPowerRating(stats);

  // Meshy state
  const [meshyStatus, setMeshyStatus] = useState<MeshyStatus>("idle");
  const [meshyProgress, setMeshyProgress] = useState(0);
  const [meshyTaskId, setMeshyTaskId] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | undefined>(undefined);
  const [modelUrl, setModelUrl] = useState<string | undefined>(undefined);
  const [meshyError, setMeshyError] = useState<string | null>(null);

  // Keep a ref to the polling cancellation handle
  const [pollingHandle, setPollingHandle] = useState<PollingHandle | null>(null);

  // Cancel polling on unmount
  useEffect(() => {
    return () => {
      pollingHandle?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyStyle = useCallback((patch: Partial<RoosterStyle>) => {
    setStyle((prev) => ({ ...prev, ...patch }));
  }, []);

  const applyTheme = useCallback((theme: ThemePreset) => {
    setStyle((prev) => ({ ...prev, ...theme.style }));
  }, []);

  // ---------------------------------------------------------------------------
  // Step 3: Meshy generation
  // ---------------------------------------------------------------------------

  const handleGenerateModel = useCallback(async () => {
    setMeshyStatus("requesting");
    setMeshyProgress(0);
    setMeshyError(null);

    try {
      const { taskId } = await requestPreviewModel(style, name);
      setMeshyTaskId(taskId);
      setMeshyStatus("polling");

      const handle = startPolling(
        taskId,
        (progress, status) => {
          setMeshyProgress(progress);
          // status strings like PENDING / IN_PROGRESS come from Meshy
          void status;
        },
        (result) => {
          setMeshyStatus("success");
          setThumbnailUrl(result.thumbnailUrl);
          setModelUrl(result.modelUrl);
          setMeshyProgress(100);
        },
        (err) => {
          setMeshyStatus("error");
          setMeshyError(err.message);
        },
      );

      setPollingHandle(handle);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("503") || msg.includes("not configured")) {
        setMeshyStatus("unavailable");
      } else {
        setMeshyStatus("error");
        setMeshyError(msg);
      }
    }
  }, [style, name]);

  // ---------------------------------------------------------------------------
  // Step 4: Create rooster
  // ---------------------------------------------------------------------------

  const handleCreate = useCallback(() => {
    const rooster: Rooster = {
      id: crypto.randomUUID(),
      name: name.trim(),
      level: 1,
      xp: 0,
      xpToNext: 100,
      wins: 0,
      losses: 0,
      stats,
      style,
      powerRating,
      createdAt: Date.now(),
      meshyTaskId: meshyTaskId ?? undefined,
      thumbnailUrl,
      modelUrl,
      thumbnailExpiry: thumbnailUrl
        ? Date.now() + 3 * 24 * 60 * 60 * 1_000
        : undefined,
    };
    roosterStorage.saveRooster(rooster);
    onComplete(rooster);
  }, [name, stats, style, powerRating, meshyTaskId, thumbnailUrl, modelUrl, onComplete]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="glass-panel rounded-2xl p-6 max-w-lg w-full mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-bold text-gradient">Create Your Rooster</h2>
        <button
          type="button"
          onClick={onCancel}
          className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5"
          aria-label="Cancel"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <StepDots current={step} total={4} />

      {/* ── Step 1: Name + Size ──────────────────────────────────────────────── */}
      {step === 1 && (
        <div className="animate-fade-in">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 uppercase tracking-wider">
            Step 1 — Name &amp; Size
          </h3>

          {(() => {
            const isDuplicate = name.trim().length >= 2 &&
              existingNames.some((n) => n.toLowerCase() === name.trim().toLowerCase());
            return (
              <div className="mb-4">
                <label className="text-xs text-slate-400 mb-1 block" htmlFor="rooster-name-input">
                  Rooster Name <span className="text-slate-500">({name.length}/20)</span>
                </label>
                <input
                  id="rooster-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 20))}
                  placeholder="Enter a battle name..."
                  maxLength={20}
                  aria-describedby={isDuplicate ? "name-duplicate-warning" : undefined}
                  className={`w-full bg-slate-800/60 border text-white placeholder-slate-500 rounded-xl px-4 py-2.5 text-sm focus:outline-none transition-colors ${
                    isDuplicate
                      ? "border-amber-500/60 focus:border-amber-400/80"
                      : "border-white/10 focus:border-cyan-500/50"
                  }`}
                />
                {isDuplicate && (
                  <p id="name-duplicate-warning" className="text-xs text-amber-400 mt-1" role="alert">
                    A rooster named "{name.trim()}" already exists. Choose a different name.
                  </p>
                )}
              </div>
            );
          })()}

          <div className="space-y-2">
            {SIZE_OPTIONS.map(({ size, label, desc, tradingMetaphor }) => (
              <button
                key={size}
                type="button"
                onClick={() => applyStyle({ size })}
                className={`w-full glass-card rounded-xl p-3 text-left transition-all ${
                  style.size === size
                    ? "border-cyan-400/60 bg-cyan-500/10"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-white capitalize">{label}</span>
                  <span className="text-xs text-slate-400">{desc}</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">{tradingMetaphor}</p>
              </button>
            ))}
          </div>

          <NavButtons
            onNext={() => setStep(2)}
            nextDisabled={
              name.trim().length < 2 ||
              existingNames.some((n) => n.toLowerCase() === name.trim().toLowerCase())
            }
          />
        </div>
      )}

      {/* ── Step 2: Colours + Pattern + Presets ─────────────────────────────── */}
      {step === 2 && (
        <div className="animate-fade-in">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 uppercase tracking-wider">
            Step 2 — Colours &amp; Pattern
          </h3>

          {/* Preset themes */}
          <div className="mb-4">
            <p className="text-xs text-slate-400 mb-2">Preset Themes</p>
            <div className="flex flex-wrap gap-2">
              {PRESET_THEMES.map((theme) => (
                <button
                  key={theme.label}
                  type="button"
                  onClick={() => applyTheme(theme)}
                  className="px-3 py-1.5 rounded-lg glass-card text-xs font-medium text-slate-200 hover:text-white transition-all"
                >
                  {theme.icon} {theme.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color pickers */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <ColorPicker label="Body" value={style.bodyColor} onChange={(v) => applyStyle({ bodyColor: v })} />
            <ColorPicker label="Comb" value={style.combColor} onChange={(v) => applyStyle({ combColor: v })} />
            <ColorPicker label="Tail" value={style.tailColor} onChange={(v) => applyStyle({ tailColor: v })} />
            <ColorPicker label="Eye"  value={style.eyeColor}  onChange={(v) => applyStyle({ eyeColor: v })}  />
          </div>

          {/* Pattern grid */}
          <div className="mb-4">
            <p className="text-xs text-slate-400 mb-2">Feather Pattern</p>
            <div className="grid grid-cols-3 gap-2">
              {PATTERN_OPTIONS.map(({ pattern, label, desc, tradingTerm, emoji }) => (
                <button
                  key={pattern}
                  type="button"
                  onClick={() => applyStyle({ pattern })}
                  aria-pressed={style.pattern === pattern}
                  aria-label={`${label} pattern — ${desc}`}
                  className={`glass-card rounded-xl p-2.5 text-center transition-all duration-100 ${
                    style.pattern === pattern
                      ? "border-cyan-400/60 bg-cyan-500/10 scale-105"
                      : "hover:scale-[1.02]"
                  }`}
                >
                  <p className="text-base mb-0.5">{emoji}</p>
                  <p className="text-xs font-semibold text-white">{label}</p>
                  <p className="text-[9px] text-slate-400 leading-tight">{desc}</p>
                  <p className="text-[9px] text-cyan-500 mt-0.5">{tradingTerm}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Live stat preview */}
          <div className="glass-card rounded-xl p-3">
            <p className="text-[10px] text-slate-400 mb-2 uppercase tracking-wider">
              Stat Preview — PWR {powerRating}
            </p>
            <StatBars stats={stats} compact animateOnMount />
          </div>

          <NavButtons onBack={() => setStep(1)} onNext={() => setStep(3)} />
        </div>
      )}

      {/* ── Step 3: 3D Model (optional) ─────────────────────────────────────── */}
      {step === 3 && (
        <div className="animate-fade-in">
          <h3 className="text-sm font-semibold text-slate-300 mb-1 uppercase tracking-wider">
            Step 3 — 3D Model
          </h3>
          <p className="text-xs text-slate-500 mb-4">Optional — you can always skip this step.</p>

          {/* idle */}
          {meshyStatus === "idle" && (
            <div className="space-y-3">
              <div className="glass-card rounded-xl p-4 text-center">
                <p className="text-2xl mb-2">🐔</p>
                <p className="text-sm text-slate-300 font-medium">Generate a unique 3D model</p>
                <p className="text-xs text-slate-500 mt-1">
                  Powered by Meshy AI — takes ~2 minutes
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateModel}
                className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-sm font-semibold transition-all"
              >
                Generate 3D Model
              </button>
            </div>
          )}

          {/* requesting / polling */}
          {(meshyStatus === "requesting" || meshyStatus === "polling") && (
            <div className="space-y-4">
              <div className="glass-card rounded-xl p-4 text-center">
                <div className="w-10 h-10 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-slate-300 font-medium">
                  {meshyStatus === "requesting" ? "Submitting request..." : "Generating 3D model..."}
                </p>
                <p className="text-xs text-slate-500 mt-1">This can take up to 2 minutes</p>
              </div>
              {meshyStatus === "polling" && (
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Progress</span>
                    <span>{meshyProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-700/60 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-purple-500 transition-all duration-500"
                      style={{ width: `${meshyProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* success */}
          {meshyStatus === "success" && thumbnailUrl && (
            <div className="glass-card rounded-xl p-4 text-center">
              <div className="relative w-32 h-32 mx-auto rounded-xl overflow-hidden mb-3">
                <Image
                  src={thumbnailUrl}
                  alt="Generated rooster model"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-sm font-semibold text-emerald-400">3D model ready!</p>
              <p className="text-[10px] text-slate-500 mt-1">Thumbnail stored for 3 days</p>
            </div>
          )}

          {/* error */}
          {meshyStatus === "error" && (
            <div className="space-y-3">
              <div className="glass-card rounded-xl p-4 text-center">
                <p className="text-2xl mb-2">⚠️</p>
                <p className="text-sm text-rose-400 font-medium">Generation failed</p>
                {meshyError && (
                  <p className="text-[10px] text-slate-500 mt-1">{meshyError}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMeshyStatus("idle");
                  setMeshyError(null);
                }}
                className="w-full px-4 py-2 rounded-xl border border-white/10 bg-white/5 text-sm text-slate-200 hover:bg-white/10 transition-all"
              >
                Try Again
              </button>
            </div>
          )}

          {/* unavailable */}
          {meshyStatus === "unavailable" && (
            <div className="glass-card rounded-xl p-4 text-center">
              <p className="text-2xl mb-2">🔧</p>
              <p className="text-sm text-slate-300 font-medium">3D generation not available</p>
              <p className="text-[10px] text-slate-500 mt-1">
                Meshy service is not configured. You can still create your rooster.
              </p>
            </div>
          )}

          <NavButtons
            onBack={() => setStep(2)}
            onNext={() => setStep(4)}
            nextLabel={
              meshyStatus === "idle" || meshyStatus === "unavailable"
                ? "Skip"
                : meshyStatus === "success"
                ? "Next"
                : "Skip"
            }
          />
        </div>
      )}

      {/* ── Step 4: Confirm ──────────────────────────────────────────────────── */}
      {step === 4 && (
        <div className="animate-fade-in">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 uppercase tracking-wider">
            Step 4 — Confirm
          </h3>

          {/* Preview card */}
          <div className="mb-4">
            <RoosterCard
              rooster={{
                id: "preview",
                name: name.trim() || "Unnamed",
                level: 1,
                xp: 0,
                xpToNext: 100,
                wins: 0,
                losses: 0,
                stats,
                style,
                powerRating,
                createdAt: Date.now(),
                thumbnailUrl,
                modelUrl,
              }}
              showStats
            />
          </div>

          {/* Power rating callout */}
          <div className="glass-card rounded-xl p-3 text-center mb-4">
            <p className="text-xs text-slate-400 mb-1">Power Rating</p>
            <p className="text-3xl font-bold text-gradient">{powerRating}</p>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 text-sm font-medium transition-all"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleCreate}
              className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white text-sm font-bold transition-all"
            >
              Create Rooster
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
