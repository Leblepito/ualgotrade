"use client";

import { useState } from "react";
import type { ArenaMatch, BattleState, CombatAction } from "@/lib/rooster-world/types";

interface ArenaPanelProps {
  matches: ArenaMatch[];
  activeBattle: BattleState | null;
  onFindMatch: () => void;
  onPlaceBet: (matchId: string, betOn: string, amount: number) => void;
  onClose: () => void;
  searching: boolean;
}

function HpBar({ current, max, name, breed }: { current: number; max: number; name: string; breed: string }) {
  const pct = Math.round((current / max) * 100);
  const color = pct > 50 ? "#00ff88" : pct > 25 ? "#ffaa00" : "#ff3366";
  return (
    <div className="flex-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-white">{name}</span>
        <span className="text-slate-400">{breed}</span>
      </div>
      <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <p className="mt-0.5 text-right text-[10px] text-slate-500">{current}/{max} HP</p>
    </div>
  );
}

function CombatLogEntry({ action }: { action: CombatAction }) {
  return (
    <div className={`text-[11px] py-0.5 ${action.critical ? "text-[#ffaa00] font-bold" : "text-slate-300"}`}>
      <span className="text-slate-500">R{action.round}</span>{" "}
      {action.description}
    </div>
  );
}

export function ArenaPanel({ matches, activeBattle, onFindMatch, onPlaceBet, onClose, searching }: ArenaPanelProps) {
  const [betAmount, setBetAmount] = useState(50);

  return (
    <div className="pointer-events-auto absolute right-4 top-20 w-80 rounded-xl border border-white/10 bg-black/80 backdrop-blur-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <h3 className="font-display text-sm font-bold text-[#ff3366]">⚔️ Arena</h3>
        <button onClick={onClose} className="text-slate-500 hover:text-white">✕</button>
      </div>

      {/* Active Battle */}
      {activeBattle && (
        <div className="border-b border-white/10 p-4">
          <div className="flex gap-3">
            <HpBar
              current={activeBattle.rooster1.hp}
              max={activeBattle.rooster1.maxHp}
              name={activeBattle.rooster1.name}
              breed={activeBattle.rooster1.breed}
            />
            <span className="self-center text-xs font-bold text-slate-500">VS</span>
            <HpBar
              current={activeBattle.rooster2.hp}
              max={activeBattle.rooster2.maxHp}
              name={activeBattle.rooster2.name}
              breed={activeBattle.rooster2.breed}
            />
          </div>

          <div className="mt-2 text-center text-xs">
            <span className="text-slate-500">Round {activeBattle.round}/{activeBattle.maxRounds}</span>
            {activeBattle.winnerId && (
              <p className="mt-1 text-sm font-bold text-[#00ff88]">
                Winner: {activeBattle.winnerId === activeBattle.rooster1.id
                  ? activeBattle.rooster1.name
                  : activeBattle.rooster2.name}!
              </p>
            )}
          </div>

          {/* Combat log */}
          <div className="mt-2 max-h-32 overflow-y-auto rounded-lg border border-white/5 bg-white/[0.02] p-2">
            {activeBattle.log.map((action, i) => (
              <CombatLogEntry key={i} action={action} />
            ))}
          </div>
        </div>
      )}

      {/* Match list / Find match */}
      <div className="p-4">
        <button
          onClick={onFindMatch}
          disabled={searching}
          className="mb-3 w-full rounded-xl bg-gradient-to-r from-[#ff3366] to-[#ff6b6b] py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {searching ? "Searching..." : "⚔️ Find Match (100 u2coin)"}
        </button>

        {/* Live matches to bet on */}
        {matches.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Live Matches — Place Bets
            </p>
            {matches.filter(m => m.status === "live").map((match) => (
              <div key={match.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white">{match.rooster1.name}</span>
                  <span className="text-slate-500">vs</span>
                  <span className="text-white">{match.rooster2?.name}</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    value={betAmount}
                    onChange={(e) => setBetAmount(Number(e.target.value))}
                    min={10}
                    max={1000}
                    className="w-16 rounded border border-white/10 bg-white/[0.05] px-2 py-1 text-xs text-white"
                  />
                  <button
                    onClick={() => onPlaceBet(match.id, match.rooster1.name, betAmount)}
                    className="flex-1 rounded bg-[#00f0ff]/20 px-2 py-1 text-[10px] text-[#00f0ff]"
                  >
                    Bet {match.rooster1.name}
                  </button>
                  <button
                    onClick={() => onPlaceBet(match.id, match.rooster2!.name, betAmount)}
                    className="flex-1 rounded bg-[#ff3366]/20 px-2 py-1 text-[10px] text-[#ff3366]"
                  >
                    Bet {match.rooster2?.name}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
