"use client";

import Link from "next/link";
import { Play, Lock, Users, Zap, Star } from "lucide-react";

export interface GameCard3DProps {
  title: string;
  description: string;
  badge: string;
  badgeColor?: string;
  thumbnailGradient?: string;
  xpReward: number;
  difficulty: "Easy" | "Medium" | "Hard" | "Epic";
  playerCount?: string;
  href: string;
  locked?: boolean;
}

const DIFFICULTY_CONFIG: Record<
  GameCard3DProps["difficulty"],
  { label: string; color: string; bg: string }
> = {
  Easy: {
    label: "Easy",
    color: "text-[#00ff88]",
    bg: "bg-[#00ff88]/10 border-[#00ff88]/20",
  },
  Medium: {
    label: "Medium",
    color: "text-[#ffaa00]",
    bg: "bg-[#ffaa00]/10 border-[#ffaa00]/20",
  },
  Hard: {
    label: "Hard",
    color: "text-[#ff3366]",
    bg: "bg-[#ff3366]/10 border-[#ff3366]/20",
  },
  Epic: {
    label: "Epic",
    color: "text-violet-400",
    bg: "bg-violet-400/10 border-violet-400/20",
  },
};

export default function GameCard3D({
  title,
  description,
  badge,
  badgeColor = "#00f0ff",
  thumbnailGradient,
  xpReward,
  difficulty,
  playerCount,
  href,
  locked = false,
}: GameCard3DProps) {
  const diff = DIFFICULTY_CONFIG[difficulty];
  const gradient =
    thumbnailGradient ??
    "linear-gradient(135deg, #0d1b2a 0%, #1a0533 40%, #0a2a1a 100%)";

  return (
    <>
      <style>{`
        @keyframes shimmer-slide {
          0%   { transform: translateX(-100%) skewX(-12deg); }
          100% { transform: translateX(250%) skewX(-12deg); }
        }
        @keyframes float-depth {
          0%, 100% { transform: translateY(0px) scale(1); }
          50%       { transform: translateY(-6px) scale(1.04); }
        }
        @keyframes pulse-ring {
          0%, 100% { box-shadow: 0 0 0 0px rgba(0,240,255,0.3); }
          50%       { box-shadow: 0 0 0 6px rgba(0,240,255,0); }
        }
        .game-card-3d {
          perspective: 1200px;
          transform-style: preserve-3d;
        }
        .game-card-3d-inner {
          transition: transform 0.35s cubic-bezier(0.23,1,0.32,1),
                      box-shadow 0.35s ease,
                      border-color 0.35s ease;
        }
        .game-card-3d:hover .game-card-3d-inner {
          transform: rotateY(-4deg) rotateX(2deg) scale(1.03) translateZ(8px);
          box-shadow: 0 24px 60px rgba(0,0,0,0.6),
                      0 0 40px rgba(0,240,255,0.08),
                      inset 0 1px 0 rgba(255,255,255,0.06);
          border-color: rgba(0,240,255,0.2) !important;
        }
        .game-card-3d:hover .play-overlay {
          opacity: 1;
        }
        .game-card-3d:hover .shimmer-bar {
          animation: shimmer-slide 1.2s ease forwards;
        }
        .play-overlay {
          opacity: 0;
          transition: opacity 0.25s ease;
        }
        .depth-layer-1 {
          background: radial-gradient(ellipse at 30% 70%, rgba(0,240,255,0.12) 0%, transparent 55%),
                      radial-gradient(ellipse at 70% 20%, rgba(120,0,255,0.1) 0%, transparent 50%);
        }
        .depth-layer-2 {
          background: linear-gradient(45deg, transparent 30%, rgba(255,255,255,0.03) 50%, transparent 70%);
        }
        .depth-grid {
          background-image:
            linear-gradient(rgba(0,240,255,0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,240,255,0.04) 1px, transparent 1px);
          background-size: 24px 24px;
        }
        .icon-float {
          animation: float-depth 4s ease-in-out infinite;
        }
      `}</style>

      <div className="game-card-3d w-full max-w-[280px]">
        <div
          className="game-card-3d-inner bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden cursor-pointer relative"
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* Thumbnail */}
          <div
            className="relative h-[180px] overflow-hidden"
            style={{ background: gradient }}
          >
            {/* depth layers */}
            <div className="absolute inset-0 depth-layer-1" />
            <div className="absolute inset-0 depth-grid" />
            <div className="absolute inset-0 depth-layer-2" />

            {/* corner accent dots */}
            <div className="absolute top-3 left-3 w-1.5 h-1.5 rounded-full bg-[#00f0ff]/40" />
            <div className="absolute bottom-3 right-3 w-1 h-1 rounded-full bg-violet-400/40" />
            <div className="absolute top-1/2 right-4 w-1 h-1 rounded-full bg-[#00ff88]/30" />

            {/* shimmer bar */}
            <div
              className="shimmer-bar absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/8 to-transparent"
              style={{ left: 0 }}
            />

            {/* bottom gradient fade */}
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />

            {/* badge top-right */}
            <span
              className="absolute top-3 right-3 text-[10px] font-bold px-2.5 py-1 rounded-full border backdrop-blur-sm"
              style={{
                color: badgeColor,
                backgroundColor: `${badgeColor}18`,
                borderColor: `${badgeColor}35`,
              }}
            >
              {badge}
            </span>

            {/* center game icon */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="icon-float text-5xl select-none">
                {locked ? "🔒" : "🐓"}
              </div>
            </div>

            {/* play overlay */}
            <Link href={locked ? "#" : href}>
              <div className="play-overlay absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[2px]">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center border border-white/20 bg-white/10 backdrop-blur-md"
                  style={{ animation: "pulse-ring 2s infinite" }}
                >
                  <Play size={22} className="text-white fill-white ml-1" />
                </div>
              </div>
            </Link>

            {/* locked overlay */}
            {locked && (
              <div className="absolute inset-0 bg-black/60 backdrop-grayscale flex flex-col items-center justify-center gap-2">
                <Lock size={28} className="text-white/50" />
                <span className="text-white/60 text-xs font-semibold tracking-wide uppercase">
                  Pro Required
                </span>
              </div>
            )}
          </div>

          {/* Card body */}
          <div className="p-4 space-y-3">
            <div>
              <h3 className="text-white font-semibold text-[15px] leading-tight mb-1">
                {title}
              </h3>
              <p className="text-slate-400 text-xs leading-relaxed line-clamp-1">
                {description}
              </p>
            </div>

            {/* meta row */}
            <div className="flex items-center justify-between">
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${diff.color} ${diff.bg}`}
              >
                {diff.label}
              </span>

              <div className="flex items-center gap-3">
                {playerCount && (
                  <span className="flex items-center gap-1 text-slate-500 text-[11px]">
                    <Users size={11} />
                    {playerCount}
                  </span>
                )}
                <span className="flex items-center gap-1 text-[#ffaa00] text-[11px] font-semibold">
                  <Zap size={11} className="fill-[#ffaa00]" />
                  {xpReward} XP
                </span>
              </div>
            </div>

            {/* CTA */}
            {locked ? (
              <Link
                href="/pricing"
                className="block w-full text-center text-xs font-semibold py-2 rounded-lg border border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/5 hover:bg-[#ffaa00]/10 transition-colors"
              >
                Upgrade to Pro
              </Link>
            ) : (
              <Link
                href={href}
                className="block w-full text-center text-xs font-semibold py-2 rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:from-[#00d8e8] hover:to-[#006fe0] transition-all active:scale-95"
              >
                Play Now
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ── Mock export ──────────────────────────────────────────────────────────────
export function MockGameCard3D() {
  return (
    <GameCard3D
      title="RoosterVerse"
      description="Asian-themed 3D rooster breeding & battle arena"
      badge="MMORPG"
      badgeColor="#a855f7"
      thumbnailGradient="linear-gradient(135deg, #1a0a2e 0%, #16213e 35%, #0f3460 65%, #0d1f2d 100%)"
      xpReward={100}
      difficulty="Epic"
      playerCount="847 playing"
      href="/education/games/rooster-world"
    />
  );
}

export function MockGameCardLocked() {
  return (
    <GameCard3D
      title="Bollinger Storm"
      description="Ride the volatility waves through Bollinger Band zones"
      badge="Action"
      badgeColor="#ff3366"
      thumbnailGradient="linear-gradient(135deg, #1a0a0a 0%, #2d0a1a 40%, #0a0a2a 100%)"
      xpReward={60}
      difficulty="Hard"
      playerCount="2.1K playing"
      href="/education/games/bollinger-storm"
      locked
    />
  );
}

export function MockGameCardGrid() {
  const games: GameCard3DProps[] = [
    {
      title: "RoosterVerse",
      description: "Asian-themed 3D rooster breeding & battle arena",
      badge: "MMORPG",
      badgeColor: "#a855f7",
      thumbnailGradient:
        "linear-gradient(135deg, #1a0a2e 0%, #16213e 35%, #0f3460 65%, #0d1f2d 100%)",
      xpReward: 100,
      difficulty: "Epic",
      playerCount: "847 playing",
      href: "/education/games/rooster-world",
    },
    {
      title: "Block Master",
      description: "Stack order blocks to build your trading fortress",
      badge: "Puzzle",
      badgeColor: "#00f0ff",
      thumbnailGradient:
        "linear-gradient(135deg, #001a2e 0%, #003a5c 50%, #001a2e 100%)",
      xpReward: 40,
      difficulty: "Easy",
      playerCount: "5.3K playing",
      href: "/education/games/block-master",
    },
    {
      title: "Bollinger Storm",
      description: "Ride the volatility waves through Bollinger Band zones",
      badge: "Action",
      badgeColor: "#ff3366",
      thumbnailGradient:
        "linear-gradient(135deg, #1a0a0a 0%, #2d0a1a 40%, #0a0a2a 100%)",
      xpReward: 60,
      difficulty: "Hard",
      playerCount: "2.1K playing",
      href: "/education/games/bollinger-storm",
      locked: true,
    },
  ];

  return (
    <div className="flex flex-wrap gap-6 p-8 bg-slate-950 min-h-screen items-start justify-center">
      {games.map((g) => (
        <GameCard3D key={g.title} {...g} />
      ))}
    </div>
  );
}

// Star export for storybook / page usage
export { Star };
