"use client";

/**
 * @file games/components/rooster/RoosterCard.tsx
 * Displays a rooster summary in compact or full card format.
 */

import Image from "next/image";
import type { Rooster, PatternType } from "@/lib/rooster";
import { getEvolutionStage } from "@/lib/rooster";
import { StatBars } from "./StatBars";

interface RoosterCardProps {
  rooster: Rooster;
  selected?: boolean;
  onClick?: () => void;
  compact?: boolean;
  showStats?: boolean;
}

// Pattern badge styles
const PATTERN_BADGE: Record<PatternType, { bg: string; text: string; emoji: string }> = {
  solid:   { bg: "bg-slate-500/20",  text: "text-slate-300",  emoji: "⭐" },
  striped: { bg: "bg-blue-500/20",   text: "text-blue-300",   emoji: "🐯" },
  spotted: { bg: "bg-green-500/20",  text: "text-green-300",  emoji: "🐆" },
  flame:   { bg: "bg-orange-500/20", text: "text-orange-300", emoji: "🔥" },
  ice:     { bg: "bg-cyan-500/20",   text: "text-cyan-300",   emoji: "❄️" },
  shadow:  { bg: "bg-purple-500/20", text: "text-purple-300", emoji: "🌑" },
};

const SIZE_BADGE: Record<Rooster["style"]["size"], { bg: string; text: string }> = {
  small:  { bg: "bg-yellow-500/10", text: "text-yellow-300" },
  medium: { bg: "bg-slate-500/10",  text: "text-slate-300"  },
  large:  { bg: "bg-red-500/10",    text: "text-red-300"    },
};

const EVOLUTION_BADGE: Record<string, { label: string; bg: string; text: string }> = {
  base:      { label: "Base",      bg: "bg-slate-500/10",   text: "text-slate-400"   },
  evolved:   { label: "Evolved",   bg: "bg-emerald-500/15", text: "text-emerald-300" },
  legendary: { label: "Legendary", bg: "bg-amber-500/15",   text: "text-amber-300"   },
};

function PlaceholderThumbnail({
  rooster,
  size,
}: {
  rooster: Rooster;
  size: "compact" | "full";
}) {
  const { bodyColor, tailColor, pattern } = rooster.style;
  const { emoji } = PATTERN_BADGE[pattern];
  const dim = size === "compact" ? "w-12 h-12" : "w-full h-full";

  return (
    <div
      className={`${dim} rounded-xl flex items-center justify-center text-2xl select-none`}
      style={{
        background: `linear-gradient(135deg, ${bodyColor} 0%, ${tailColor} 100%)`,
      }}
      aria-label={`${rooster.name} placeholder`}
    >
      {size === "compact" ? null : (
        <span className="drop-shadow-md">{emoji}</span>
      )}
    </div>
  );
}

export function RoosterCard({
  rooster,
  selected = false,
  onClick,
  compact = false,
  showStats = false,
}: RoosterCardProps) {
  const patternBadge  = PATTERN_BADGE[rooster.style.pattern];
  const sizeBadge     = SIZE_BADGE[rooster.style.size];
  const stage         = getEvolutionStage(rooster.level);
  const evolutionBadge = EVOLUTION_BADGE[stage];

  // Thumbnail expiry check
  const thumbnailExpired =
    rooster.thumbnailUrl &&
    rooster.thumbnailExpiry != null &&
    Date.now() > rooster.thumbnailExpiry;

  const effectiveThumbnail = thumbnailExpired ? undefined : rooster.thumbnailUrl;

  const wrapperClass = [
    "glass-card rounded-2xl transition-all duration-200",
    compact ? "p-2" : "p-4",
    onClick ? "cursor-pointer hover:scale-[1.01]" : "",
    selected ? "border-cyan-400 shadow-lg shadow-cyan-500/20" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const ariaLabel = onClick
    ? `Select ${rooster.name}, Level ${rooster.level}, Power ${rooster.powerRating}`
    : `${rooster.name}, Level ${rooster.level}`;

  if (compact) {
    return (
      <div
        className={wrapperClass}
        onClick={onClick}
        role={onClick ? "button" : undefined}
        aria-label={ariaLabel}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } : undefined}
      >
        <div className="flex items-center gap-3">
          {/* Thumbnail 48px */}
          <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 relative">
            {effectiveThumbnail ? (
              <Image
                src={effectiveThumbnail}
                alt={rooster.name}
                width={48}
                height={48}
                className="w-full h-full object-cover"
              />
            ) : (
              <PlaceholderThumbnail rooster={rooster} size="compact" />
            )}
            {thumbnailExpired && (
              <span className="absolute top-0 right-0 bg-slate-700/90 text-[8px] text-slate-400 px-1 rounded-bl">
                exp
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm text-white truncate">{rooster.name}</p>
            <p className="text-xs text-slate-400">Lv.{rooster.level}</p>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${patternBadge.bg} ${patternBadge.text}`}
            >
              {patternBadge.emoji} {rooster.style.pattern}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              PWR {rooster.powerRating}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Full card
  return (
    <div
      className={wrapperClass}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      aria-label={ariaLabel}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } : undefined}
    >
      {/* Thumbnail */}
      <div className="w-full h-32 rounded-xl overflow-hidden mb-3 relative">
        {effectiveThumbnail ? (
          <Image
            src={effectiveThumbnail}
            alt={rooster.name}
            width={240}
            height={128}
            className="w-full h-full object-cover"
          />
        ) : (
          <PlaceholderThumbnail rooster={rooster} size="full" />
        )}
        {thumbnailExpired && (
          <span className="absolute top-2 right-2 bg-slate-800/90 text-[9px] text-slate-400 px-1.5 py-0.5 rounded-full border border-white/10">
            expired
          </span>
        )}
      </div>

      {/* Name + level row */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-bold text-base text-white truncate leading-tight">{rooster.name}</h3>
        <span className="text-xs font-mono text-slate-400 shrink-0">Lv.{rooster.level}</span>
      </div>

      {/* Badge row */}
      <div className="flex flex-wrap gap-1 mb-3">
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${patternBadge.bg} ${patternBadge.text}`}
        >
          {patternBadge.emoji} {rooster.style.pattern}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${sizeBadge.bg} ${sizeBadge.text}`}
        >
          {rooster.style.size}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${evolutionBadge.bg} ${evolutionBadge.text}`}
        >
          {evolutionBadge.label}
        </span>
      </div>

      {/* W/L + Power Rating */}
      <div className="flex items-center justify-between text-xs mb-3">
        <span className="text-slate-400">
          <span className="text-emerald-400 font-semibold">{rooster.wins}W</span>
          {" / "}
          <span className="text-rose-400 font-semibold">{rooster.losses}L</span>
        </span>
        <span className="font-mono text-cyan-400 font-semibold">
          PWR {rooster.powerRating}
        </span>
      </div>

      {/* Optional stat bars */}
      {showStats && <StatBars stats={rooster.stats} compact />}
    </div>
  );
}
