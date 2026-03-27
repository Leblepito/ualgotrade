"use client";

import { useMemo } from "react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface MatchPlayer {
  name: string;
  breed: string;
  level: number;
}

interface BracketMatch {
  id: string;
  round: number;
  matchIndex: number;
  player1: MatchPlayer | null;
  player2: MatchPlayer | null;
  winner: string | null;
  status: "pending" | "active" | "completed";
}

interface TournamentBracketProps {
  bracketSize: 8 | 16 | 32;
  matches: BracketMatch[];
  currentUserId?: string;
  prizes: { first: number; second: number; thirdFourth: number };
}

/* ------------------------------------------------------------------ */
/*  Mock 8-bracket data                                                */
/* ------------------------------------------------------------------ */

export const MOCK_8_BRACKET: BracketMatch[] = [
  // Round 1 (quarterfinals)
  {
    id: "r1m0", round: 1, matchIndex: 0,
    player1: { name: "ShadowClaw", breed: "\uD83D\uDC13", level: 22 },
    player2: { name: "BlazeTalon", breed: "\uD83D\uDD25", level: 18 },
    winner: "ShadowClaw", status: "completed",
  },
  {
    id: "r1m1", round: 1, matchIndex: 1,
    player1: { name: "IronBeak", breed: "\u2694\uFE0F", level: 30 },
    player2: { name: "NightWing", breed: "\uD83C\uDF19", level: 15 },
    winner: "IronBeak", status: "completed",
  },
  {
    id: "r1m2", round: 1, matchIndex: 2,
    player1: { name: "GoldenSpur", breed: "\uD83C\uDF1F", level: 25 },
    player2: { name: "StormFeather", breed: "\u26A1", level: 20 },
    winner: "GoldenSpur", status: "completed",
  },
  {
    id: "r1m3", round: 1, matchIndex: 3,
    player1: { name: "CrimsonBeak", breed: "\uD83D\uDD34", level: 28 },
    player2: { name: "PhoenixRise", breed: "\uD83D\uDC26\u200D\uD83D\uDD25", level: 26 },
    winner: null, status: "active",
  },
  // Round 2 (semifinals)
  {
    id: "r2m0", round: 2, matchIndex: 0,
    player1: { name: "ShadowClaw", breed: "\uD83D\uDC13", level: 22 },
    player2: { name: "IronBeak", breed: "\u2694\uFE0F", level: 30 },
    winner: null, status: "pending",
  },
  {
    id: "r2m1", round: 2, matchIndex: 1,
    player1: null,
    player2: null,
    winner: null, status: "pending",
  },
  // Round 3 (final)
  {
    id: "r3m0", round: 3, matchIndex: 0,
    player1: null,
    player2: null,
    winner: null, status: "pending",
  },
];

/* ------------------------------------------------------------------ */
/*  Layout constants                                                   */
/* ------------------------------------------------------------------ */

const SLOT_W = 150;
const SLOT_H = 34;
const MATCH_GAP = 12;
const ROUND_GAP = 80;
const MATCH_H = SLOT_H * 2 + MATCH_GAP;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function _getStatusBorder(status: BracketMatch["status"]): string {
  if (status === "active") return "#facc15";
  if (status === "completed") return "rgba(255,255,255,0.08)";
  return "rgba(255,255,255,0.06)";
}

function getStatusDash(status: BracketMatch["status"]): string | undefined {
  return status === "pending" ? "4 4" : undefined;
}

function playerSlotFill(
  player: MatchPlayer | null,
  winner: string | null,
  status: BracketMatch["status"],
): string {
  if (!player) return "rgba(255,255,255,0.02)";
  if (status === "completed" && winner && winner !== player.name) return "rgba(255,60,60,0.06)";
  if (status === "completed" && winner === player.name) return "rgba(0,255,136,0.06)";
  return "rgba(255,255,255,0.03)";
}

function playerSlotStroke(
  player: MatchPlayer | null,
  winner: string | null,
  status: BracketMatch["status"],
  isCurrentUser: boolean,
): string {
  if (isCurrentUser) return "#00f0ff";
  if (status === "completed" && winner === player?.name) return "#00ff88";
  if (status === "completed" && player && winner && winner !== player.name) return "#ff3366";
  if (status === "active") return "#facc15";
  return "rgba(255,255,255,0.06)";
}

function playerSlotOpacity(
  player: MatchPlayer | null,
  winner: string | null,
  status: BracketMatch["status"],
): number {
  if (status === "completed" && player && winner && winner !== player.name) return 0.4;
  return 1;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function TournamentBracket({
  bracketSize,
  matches,
  currentUserId,
  prizes,
}: TournamentBracketProps) {
  const totalRounds = useMemo(() => Math.log2(bracketSize), [bracketSize]);

  /* Group matches by round */
  const rounds = useMemo(() => {
    const map = new Map<number, BracketMatch[]>();
    for (let r = 1; r <= totalRounds; r++) map.set(r, []);
    for (const m of matches) {
      map.get(m.round)?.push(m);
    }
    // Sort each round by matchIndex
    for (const [, arr] of map) arr.sort((a, b) => a.matchIndex - b.matchIndex);
    return map;
  }, [matches, totalRounds]);

  /* Compute positions for each round */
  const firstRoundMatches = bracketSize / 2;
  const svgHeight = firstRoundMatches * MATCH_H + 60;
  const svgWidth = totalRounds * (SLOT_W + ROUND_GAP) + SLOT_W + 40;

  function getMatchY(round: number, matchIndex: number): number {
    const matchesInRound = firstRoundMatches / Math.pow(2, round - 1);
    const spacing = svgHeight / matchesInRound;
    return spacing * matchIndex + spacing / 2 - MATCH_H / 2 + 20;
  }

  function getMatchX(round: number): number {
    return (round - 1) * (SLOT_W + ROUND_GAP) + 20;
  }

  /* ---------------------------------------------------------------- */
  /*  Render a single player slot                                      */
  /* ---------------------------------------------------------------- */

  const renderSlot = (
    x: number,
    y: number,
    player: MatchPlayer | null,
    winner: string | null,
    status: BracketMatch["status"],
    isActive: boolean,
  ) => {
    const isCurrentUser = !!(player && currentUserId && player.name === currentUserId);
    const fill = playerSlotFill(player, winner, status);
    const stroke = playerSlotStroke(player, winner, status, isCurrentUser);
    const opacity = playerSlotOpacity(player, winner, status);
    const dash = getStatusDash(status);

    return (
      <g key={`${x}-${y}`} opacity={opacity}>
        {/* Active pulsing glow */}
        {isActive && (
          <rect
            x={x - 2}
            y={y - 2}
            width={SLOT_W + 4}
            height={SLOT_H + 4}
            rx={10}
            fill="none"
            stroke="#facc15"
            strokeWidth={2}
            opacity={0.5}
          >
            <animate attributeName="opacity" values="0.3;0.8;0.3" dur="2s" repeatCount="indefinite" />
          </rect>
        )}

        <rect
          x={x}
          y={y}
          width={SLOT_W}
          height={SLOT_H}
          rx={8}
          fill={fill}
          stroke={stroke}
          strokeWidth={isCurrentUser ? 2 : 1}
          strokeDasharray={dash}
        />

        {player ? (
          <>
            <text x={x + 8} y={y + 14} fill="white" fontSize={10} fontWeight={600} fontFamily="system-ui">
              {player.breed} {player.name}
            </text>
            <text x={x + 8} y={y + 27} fill="#94a3b8" fontSize={9} fontFamily="system-ui">
              Lv.{player.level}
            </text>
            {/* Win/loss indicator */}
            {status === "completed" && winner === player.name && (
              <text x={x + SLOT_W - 20} y={y + 22} fill="#00ff88" fontSize={12} fontWeight={700}>
                W
              </text>
            )}
            {status === "completed" && winner && winner !== player.name && (
              <text x={x + SLOT_W - 16} y={y + 22} fill="#ff3366" fontSize={12} fontWeight={700}>
                L
              </text>
            )}
          </>
        ) : (
          <text x={x + SLOT_W / 2} y={y + SLOT_H / 2 + 4} fill="#475569" fontSize={10} textAnchor="middle" fontFamily="system-ui">
            TBD
          </text>
        )}
      </g>
    );
  };

  /* ---------------------------------------------------------------- */
  /*  Render bracket lines                                             */
  /* ---------------------------------------------------------------- */

  const renderLines = () => {
    const lines: React.ReactElement[] = [];

    for (let r = 1; r < totalRounds; r++) {
      const matchesInRound = firstRoundMatches / Math.pow(2, r - 1);

      for (let mi = 0; mi < matchesInRound; mi += 2) {
        const topMatch = rounds.get(r)?.find((m) => m.matchIndex === mi);
        const botMatch = rounds.get(r)?.find((m) => m.matchIndex === mi + 1);
        const _nextMatch = rounds.get(r + 1)?.find((m) => m.matchIndex === Math.floor(mi / 2));

        const x1 = getMatchX(r) + SLOT_W;
        const topY = getMatchY(r, mi) + MATCH_H / 2;
        const botY = getMatchY(r, mi + 1) + MATCH_H / 2;
        const x2 = getMatchX(r + 1);
        const midY = (topY + botY) / 2;

        const isCompleted = topMatch?.status === "completed" && botMatch?.status === "completed";
        const lineColor = isCompleted ? "#00ff88" : "rgba(255,255,255,0.1)";
        const lineOpacity = isCompleted ? 0.6 : 0.4;

        // Horizontal from top match
        lines.push(
          <line key={`h1-${r}-${mi}`} x1={x1} y1={topY} x2={x1 + 20} y2={topY} stroke={lineColor} strokeWidth={1.5} opacity={lineOpacity} />,
        );
        // Horizontal from bottom match
        lines.push(
          <line key={`h2-${r}-${mi}`} x1={x1} y1={botY} x2={x1 + 20} y2={botY} stroke={lineColor} strokeWidth={1.5} opacity={lineOpacity} />,
        );
        // Vertical connector
        lines.push(
          <line key={`v-${r}-${mi}`} x1={x1 + 20} y1={topY} x2={x1 + 20} y2={botY} stroke={lineColor} strokeWidth={1.5} opacity={lineOpacity} />,
        );
        // Horizontal to next match
        lines.push(
          <line key={`h3-${r}-${mi}`} x1={x1 + 20} y1={midY} x2={x2} y2={midY} stroke={lineColor} strokeWidth={1.5} opacity={lineOpacity} />,
        );
      }
    }

    return lines;
  };

  /* ---------------------------------------------------------------- */
  /*  Final match highlight                                            */
  /* ---------------------------------------------------------------- */

  const _finalMatch = rounds.get(totalRounds)?.[0];
  const _finalX = getMatchX(totalRounds);
  const _finalY = getMatchY(totalRounds, 0);

  /* ---------------------------------------------------------------- */
  /*  Main render                                                      */
  /* ---------------------------------------------------------------- */

  return (
    <div className="w-full space-y-4">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">
          {"\uD83C\uDFC6"} Tournament Bracket
          <span className="ml-2 text-xs text-slate-500 font-normal">{bracketSize} players</span>
        </h2>
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <span className="inline-block w-2 h-2 rounded-full bg-[#facc15]" /> Active
          <span className="ml-2 inline-block w-2 h-2 rounded-full bg-[#00ff88]" /> Won
          <span className="ml-2 inline-block w-2 h-2 rounded-full bg-[#ff3366]" /> Lost
        </div>
      </div>

      {/* SVG bracket — scrollable */}
      <div className="overflow-x-auto pb-2 -mx-1 px-1">
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="block"
        >
          {/* Background */}
          <rect width={svgWidth} height={svgHeight} fill="transparent" />

          {/* Round labels */}
          {Array.from({ length: totalRounds }, (_, i) => i + 1).map((r) => {
            const label =
              r === totalRounds
                ? "Final"
                : r === totalRounds - 1
                  ? "Semifinal"
                  : `Round ${r}`;
            return (
              <text
                key={`label-${r}`}
                x={getMatchX(r) + SLOT_W / 2}
                y={14}
                fill="#475569"
                fontSize={10}
                textAnchor="middle"
                fontFamily="system-ui"
                fontWeight={600}
              >
                {label}
              </text>
            );
          })}

          {/* Bracket lines */}
          {renderLines()}

          {/* Match slots */}
          {Array.from({ length: totalRounds }, (_, i) => i + 1).map((r) => {
            const roundMatches = rounds.get(r) ?? [];
            return roundMatches.map((match) => {
              const mx = getMatchX(r);
              const my = getMatchY(r, match.matchIndex);
              const isFinal = r === totalRounds;
              const scaleX = isFinal ? mx - 5 : mx;

              return (
                <g key={match.id}>
                  {/* Final match glow */}
                  {isFinal && match.status === "active" && (
                    <rect
                      x={scaleX - 6}
                      y={my - 6}
                      width={SLOT_W + 22}
                      height={MATCH_H + 12}
                      rx={14}
                      fill="none"
                      stroke="#facc15"
                      strokeWidth={1.5}
                      opacity={0.3}
                    >
                      <animate attributeName="opacity" values="0.1;0.4;0.1" dur="3s" repeatCount="indefinite" />
                    </rect>
                  )}

                  {renderSlot(
                    isFinal ? scaleX : mx,
                    my,
                    match.player1,
                    match.winner,
                    match.status,
                    match.status === "active",
                  )}
                  {renderSlot(
                    isFinal ? scaleX : mx,
                    my + SLOT_H + MATCH_GAP,
                    match.player2,
                    match.winner,
                    match.status,
                    match.status === "active",
                  )}
                </g>
              );
            });
          })}
        </svg>
      </div>

      {/* Prize display */}
      <div className="flex items-center justify-center gap-6 pt-2 border-t border-white/[0.06]">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-lg">{"\uD83E\uDD47"}</span>
          <span className="text-yellow-400 font-bold">{prizes.first.toLocaleString()}</span>
          <span className="text-slate-500">u2coin</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-lg">{"\uD83E\uDD48"}</span>
          <span className="text-slate-300 font-bold">{prizes.second.toLocaleString()}</span>
          <span className="text-slate-500">u2coin</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-lg">{"\uD83E\uDD49"}</span>
          <span className="text-amber-600 font-bold">{prizes.thirdFourth.toLocaleString()}</span>
          <span className="text-slate-500">u2coin</span>
        </div>
      </div>
    </div>
  );
}
