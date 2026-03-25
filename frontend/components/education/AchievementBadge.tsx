"use client";

import { useEffect, useRef, useState } from "react";
import { Zap } from "lucide-react";

export interface AchievementBadgeProps {
  title: string;
  description: string;
  tier: "bronze" | "silver" | "gold";
  icon: string;
  unlocked: boolean;
  unlockedAt?: string;
  xpReward: number;
  progress?: number;
  total?: number;
  current?: number;
}

const TIER_CONFIG = {
  bronze: {
    ring: "#CD7F32",
    glow: "rgba(205,127,50,0.35)",
    glowSoft: "rgba(205,127,50,0.12)",
    label: "Bronze",
  },
  silver: {
    ring: "#C0C0C0",
    glow: "rgba(192,192,192,0.35)",
    glowSoft: "rgba(192,192,192,0.12)",
    label: "Silver",
  },
  gold: {
    ring: "#FFD700",
    glow: "rgba(255,215,0,0.4)",
    glowSoft: "rgba(255,215,0,0.14)",
    label: "Gold",
  },
};

function formatDate(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

// Sparkle particle component
function SparkleParticle({
  angle,
  delay,
  color,
  active,
}: {
  angle: number;
  delay: number;
  color: string;
  active: boolean;
}) {
  const rad = (angle * Math.PI) / 180;
  const tx = Math.cos(rad) * 52;
  const ty = Math.sin(rad) * 52;

  return (
    <div
      className="absolute w-2 h-2 rounded-full pointer-events-none"
      style={{
        top: "50%",
        left: "50%",
        marginTop: -4,
        marginLeft: -4,
        backgroundColor: color,
        transform: active
          ? `translate(${tx}px, ${ty}px) scale(0)`
          : "translate(0,0) scale(0)",
        opacity: active ? 0 : 0,
        transition: active
          ? `transform 0.6s cubic-bezier(0.2,0,0.8,1) ${delay}ms,
             opacity 0.6s ease ${delay}ms`
          : "none",
      }}
    />
  );
}

export default function AchievementBadge({
  title,
  description,
  tier,
  icon,
  unlocked,
  unlockedAt,
  xpReward,
  progress = 0,
  total,
  current,
}: AchievementBadgeProps) {
  const { ring, glow, glowSoft, label } = TIER_CONFIG[tier];
  const [hasAnimated, setHasAnimated] = useState(false);
  const [sparkleActive, setSparkleActive] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const didMount = useRef(false);

  // Trigger unlock animation once on mount if unlocked
  useEffect(() => {
    if (unlocked && !didMount.current) {
      didMount.current = true;
      const t1 = setTimeout(() => {
        setHasAnimated(true);
        setSparkleActive(true);
      }, 200);
      const t2 = setTimeout(() => setSparkleActive(false), 900);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [unlocked]);

  const sparkleAngles = [0, 45, 90, 135, 180, 225, 270, 315];
  const clampedProgress = Math.min(100, Math.max(0, progress));
  const circumference = 2 * Math.PI * 36; // r=36
  const dashOffset = circumference * (1 - clampedProgress / 100);

  return (
    <>
      <style>{`
        @keyframes badge-bounce {
          0%   { transform: scale(1); }
          30%  { transform: scale(1.18); }
          60%  { transform: scale(0.95); }
          80%  { transform: scale(1.06); }
          100% { transform: scale(1); }
        }
        @keyframes glow-burst {
          0%   { opacity: 0; transform: scale(0.6); }
          40%  { opacity: 1; transform: scale(1.3); }
          100% { opacity: 0; transform: scale(1.8); }
        }
        @keyframes ring-expand {
          0%   { transform: scale(1); opacity: 0.8; }
          100% { transform: scale(1.6); opacity: 0; }
        }
        @keyframes tooltip-in {
          from { opacity: 0; transform: translateY(6px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .badge-animate {
          animation: badge-bounce 0.7s cubic-bezier(0.34,1.56,0.64,1) forwards;
        }
        .glow-burst-ring {
          animation: glow-burst 0.8s ease-out forwards;
        }
        .ring-expand-anim {
          animation: ring-expand 0.9s ease-out forwards;
        }
        .tooltip-visible {
          animation: tooltip-in 0.18s ease-out forwards;
        }
      `}</style>

      <div
        ref={containerRef}
        className="relative flex flex-col items-center gap-2 w-[88px] select-none"
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        onFocus={() => setShowTooltip(true)}
        onBlur={() => setShowTooltip(false)}
        tabIndex={0}
        role="img"
        aria-label={`${title} achievement — ${unlocked ? "unlocked" : "locked"}`}
      >
        {/* Badge circle */}
        <div className="relative w-[80px] h-[80px]">
          {/* Glow burst on unlock */}
          {hasAnimated && unlocked && (
            <div
              className="glow-burst-ring absolute inset-[-8px] rounded-full pointer-events-none"
              style={{ background: `radial-gradient(circle, ${glow} 0%, transparent 70%)` }}
            />
          )}

          {/* Expanding ring on unlock */}
          {hasAnimated && unlocked && (
            <div
              className="ring-expand-anim absolute inset-0 rounded-full pointer-events-none border-2"
              style={{ borderColor: ring }}
            />
          )}

          {/* Sparkle particles */}
          {sparkleAngles.map((angle, i) => (
            <SparkleParticle
              key={angle}
              angle={angle}
              delay={i * 30}
              color={ring}
              active={sparkleActive}
            />
          ))}

          {/* SVG ring */}
          <svg
            className="absolute inset-0 w-full h-full -rotate-90"
            viewBox="0 0 80 80"
          >
            {/* Track */}
            <circle
              cx="40"
              cy="40"
              r="36"
              fill="none"
              stroke={unlocked ? `${ring}30` : "rgba(255,255,255,0.06)"}
              strokeWidth="3"
              strokeDasharray={unlocked ? undefined : "6 4"}
            />
            {/* Progress / solid ring */}
            {unlocked ? (
              <circle
                cx="40"
                cy="40"
                r="36"
                fill="none"
                stroke={ring}
                strokeWidth="3"
                strokeLinecap="round"
                style={{
                  filter: `drop-shadow(0 0 6px ${glow})`,
                }}
              />
            ) : (
              <circle
                cx="40"
                cy="40"
                r="36"
                fill="none"
                stroke={ring}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={`${circumference}`}
                strokeDashoffset={dashOffset}
                style={{ opacity: 0.55 }}
              />
            )}
          </svg>

          {/* Inner circle bg */}
          <div
            className="absolute inset-[6px] rounded-full flex items-center justify-center"
            style={{
              background: unlocked
                ? `radial-gradient(circle at 35% 35%, ${glowSoft}, rgba(0,0,0,0.7))`
                : "rgba(0,0,0,0.6)",
              boxShadow: unlocked ? `inset 0 0 12px ${glowSoft}` : "none",
              filter: unlocked ? "none" : "grayscale(1) brightness(0.45)",
            }}
          >
            {/* Icon */}
            <span
              className={`text-[28px] leading-none ${hasAnimated && unlocked ? "badge-animate" : ""}`}
              style={{ opacity: unlocked ? 1 : 0.4 }}
            >
              {icon}
            </span>

            {/* Locked progress overlay */}
            {!unlocked && (
              <div className="absolute inset-0 rounded-full flex items-center justify-center bg-black/40">
                <span className="text-white/70 text-[11px] font-bold">
                  {clampedProgress}%
                </span>
              </div>
            )}
          </div>

          {/* Tier label chip */}
          <div
            className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-bold px-1.5 py-0.5 rounded-full border"
            style={{
              color: ring,
              backgroundColor: `${ring}18`,
              borderColor: `${ring}35`,
              whiteSpace: "nowrap",
            }}
          >
            {label}
          </div>
        </div>

        {/* Title & XP */}
        <div className="flex flex-col items-center gap-0.5 text-center">
          <span
            className={`text-[11px] font-semibold leading-tight max-w-full truncate ${
              unlocked ? "text-white" : "text-slate-500"
            }`}
          >
            {title}
          </span>
          <span className="flex items-center gap-0.5 text-[10px] font-semibold text-[#ffaa00]">
            <Zap size={9} className="fill-[#ffaa00]" />
            {xpReward} XP
          </span>
        </div>

        {/* Tooltip */}
        {showTooltip && (
          <div
            className="tooltip-visible absolute bottom-full mb-3 left-1/2 -translate-x-1/2 z-50 w-52 pointer-events-none"
          >
            <div className="bg-slate-900 border border-white/[0.10] rounded-xl p-3 shadow-2xl text-left">
              <p className="text-white text-[12px] font-semibold mb-1">{title}</p>
              <p className="text-slate-400 text-[11px] leading-snug mb-2">
                {description}
              </p>
              {unlocked && unlockedAt ? (
                <p className="text-[#00ff88] text-[10px] font-medium">
                  Unlocked {formatDate(unlockedAt)}
                </p>
              ) : (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-500">
                      {current !== undefined && total !== undefined
                        ? `${current} / ${total}`
                        : `${clampedProgress}%`}
                    </span>
                    <span className="text-slate-500">{clampedProgress}%</span>
                  </div>
                  <div className="h-1 bg-white/[0.06] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${clampedProgress}%`,
                        background: `linear-gradient(90deg, ${ring}, ${ring}99)`,
                      }}
                    />
                  </div>
                </div>
              )}
              {/* arrow */}
              <div
                className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0"
                style={{
                  borderLeft: "5px solid transparent",
                  borderRight: "5px solid transparent",
                  borderTop: "5px solid rgba(255,255,255,0.10)",
                }}
              />
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// ── Mock exports ─────────────────────────────────────────────────────────────
const MOCK_BADGES: AchievementBadgeProps[] = [
  {
    title: "First Trade",
    description: "Complete your first simulated trade in any game mode.",
    tier: "bronze",
    icon: "🎯",
    unlocked: true,
    unlockedAt: "2026-01-15T08:30:00Z",
    xpReward: 25,
  },
  {
    title: "Wave Rider",
    description: "Correctly predict 5 Elliott Wave patterns in a row.",
    tier: "silver",
    icon: "🌊",
    unlocked: true,
    unlockedAt: "2026-02-03T14:00:00Z",
    xpReward: 75,
  },
  {
    title: "Market Legend",
    description: "Reach rank #1 on the global leaderboard for any game.",
    tier: "gold",
    icon: "👑",
    unlocked: true,
    unlockedAt: "2026-03-10T20:15:00Z",
    xpReward: 200,
  },
  {
    title: "Bollinger Beast",
    description: "Survive 10 consecutive Bollinger Storm rounds without losing.",
    tier: "silver",
    icon: "⚡",
    unlocked: false,
    xpReward: 100,
    progress: 60,
    current: 6,
    total: 10,
  },
  {
    title: "Rooster King",
    description: "Win 25 arena battles in RoosterVerse.",
    tier: "gold",
    icon: "🐓",
    unlocked: false,
    xpReward: 150,
    progress: 32,
    current: 8,
    total: 25,
  },
];

export function MockAchievementGrid() {
  return (
    <div className="p-8 bg-slate-950 flex flex-col gap-6">
      <h2 className="text-white font-semibold text-lg">Achievements</h2>
      <div className="flex flex-wrap gap-6 items-start">
        {MOCK_BADGES.map((badge) => (
          <AchievementBadge key={badge.title} {...badge} />
        ))}
      </div>
    </div>
  );
}

export { MOCK_BADGES };
