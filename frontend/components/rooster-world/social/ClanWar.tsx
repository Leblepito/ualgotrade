"use client";

// React imports removed — no hooks used in this component
import type { ClanWar as ClanWarType, ClanWarFighter, ClanWarMatch } from "@/lib/rooster-world/clan";

interface ClanWarProps {
  war: ClanWarType | null;
  myClanId?: string;
  onClose: () => void;
}

// Generate mock war if none provided
function generateMockWar(): ClanWarType {
  const fighters1: ClanWarFighter[] = [
    { id: "f1-1", name: "GoldenTail", breed: "thai_game", level: 45, arenaElo: 1850 },
    { id: "f1-2", name: "FlameWing", breed: "shamo", level: 38, arenaElo: 1720 },
    { id: "f1-3", name: "EmberClaw", breed: "ogye", level: 30, arenaElo: 1550 },
    { id: "f1-4", name: "IronBeak", breed: "malay", level: 35, arenaElo: 1600 },
    { id: "f1-5", name: "StormTail", breed: "onagadori", level: 33, arenaElo: 1580 },
  ];
  const fighters2: ClanWarFighter[] = [
    { id: "f2-1", name: "DarkBlade", breed: "ogye", level: 42, arenaElo: 1900 },
    { id: "f2-2", name: "NightStrike", breed: "sumatra", level: 35, arenaElo: 1600 },
    { id: "f2-3", name: "ShadowFang", breed: "shamo", level: 37, arenaElo: 1650 },
    { id: "f2-4", name: "VoidTalon", breed: "ogye", level: 31, arenaElo: 1520 },
    { id: "f2-5", name: "PhantomWing", breed: "silkie", level: 29, arenaElo: 1480 },
  ];

  const matches: ClanWarMatch[] = [
    { index: 0, fighter1Id: "f1-1", fighter2Id: "f2-1", winnerId: "f1-1", status: "completed" },
    { index: 1, fighter1Id: "f1-2", fighter2Id: "f2-2", winnerId: "f2-2", status: "completed" },
    { index: 2, fighter1Id: "f1-3", fighter2Id: "f2-3", winnerId: "f1-3", status: "completed" },
    { index: 3, fighter1Id: "f1-4", fighter2Id: "f2-4", status: "in_progress" },
    { index: 4, fighter1Id: "f1-5", fighter2Id: "f2-5", status: "pending" },
  ];

  return {
    id: "war-1",
    clan1: { id: "clan-1", name: "Phoenix Order", tag: "PHNX", fighters: fighters1 },
    clan2: { id: "clan-2", name: "Shadow Talons", tag: "SHAD", fighters: fighters2 },
    matches,
    status: "in_progress",
    startedAt: new Date().toISOString(),
    rewards: { xp: 500, gold: 2000 },
  };
}

export function ClanWar({ war: warProp, myClanId: _myClanId, onClose }: ClanWarProps) {
  const war = warProp ?? generateMockWar();

  const clan1Wins = war.matches.filter((m) => {
    const f = war.clan1.fighters.find((f) => f.id === m.fighter1Id);
    return m.winnerId && m.winnerId === f?.id;
  }).length;

  const clan2Wins = war.matches.filter((m) => {
    const f = war.clan2.fighters.find((f) => f.id === m.fighter2Id);
    return m.winnerId && m.winnerId === f?.id;
  }).length;

  function getFighter(id: string): ClanWarFighter | undefined {
    return [...war.clan1.fighters, ...war.clan2.fighters].find((f) => f.id === id);
  }

  function getMatchStatusBadge(match: ClanWarMatch) {
    if (match.status === "completed") {
      return <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] text-emerald-400">Done</span>;
    }
    if (match.status === "in_progress") {
      return <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[9px] text-amber-400 animate-pulse">Live</span>;
    }
    return <span className="rounded-full bg-white/5 px-2 py-0.5 text-[9px] text-slate-500">Pending</span>;
  }

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl mx-4 rounded-2xl border border-white/10 bg-slate-950/95 backdrop-blur-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">Clan War</h2>
            <p className="text-[10px] text-slate-500">Weekly 5v5 Tournament • Best of 5</p>
          </div>
          <button onClick={onClose} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-400 hover:bg-white/10">
            Close
          </button>
        </div>

        <div className="p-6">
          {/* Clan vs Clan header */}
          <div className="flex items-center justify-center gap-6 mb-6">
            <div className="text-center">
              <div className="text-lg font-bold text-white">[{war.clan1.tag}]</div>
              <div className="text-xs text-slate-400">{war.clan1.name}</div>
              <div className={`text-2xl font-bold mt-1 ${clan1Wins >= 3 ? "text-emerald-400" : "text-white"}`}>
                {clan1Wins}
              </div>
            </div>

            <div className="text-slate-600 text-xl font-bold">VS</div>

            <div className="text-center">
              <div className="text-lg font-bold text-white">[{war.clan2.tag}]</div>
              <div className="text-xs text-slate-400">{war.clan2.name}</div>
              <div className={`text-2xl font-bold mt-1 ${clan2Wins >= 3 ? "text-emerald-400" : "text-white"}`}>
                {clan2Wins}
              </div>
            </div>
          </div>

          {/* Match list */}
          <div className="space-y-2">
            {war.matches.map((match) => {
              const f1 = getFighter(match.fighter1Id);
              const f2 = getFighter(match.fighter2Id);
              const f1Won = match.winnerId === match.fighter1Id;
              const f2Won = match.winnerId === match.fighter2Id;

              return (
                <div
                  key={match.index}
                  className={`rounded-xl border p-3 ${
                    match.status === "in_progress"
                      ? "border-amber-500/30 bg-amber-500/5"
                      : "border-white/5 bg-white/[0.02]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Match number */}
                    <div className="text-[10px] text-slate-500 w-8">#{match.index + 1}</div>

                    {/* Fighter 1 */}
                    <div className={`flex-1 text-right ${f1Won ? "text-emerald-400" : match.status === "completed" ? "text-rose-400/60" : "text-white"}`}>
                      <div className="text-xs font-medium">{f1?.name ?? "?"}</div>
                      <div className="text-[9px] text-slate-500">Lv.{f1?.level} • {f1?.breed}</div>
                    </div>

                    {/* Status */}
                    <div className="w-16 text-center">
                      {getMatchStatusBadge(match)}
                    </div>

                    {/* Fighter 2 */}
                    <div className={`flex-1 ${f2Won ? "text-emerald-400" : match.status === "completed" ? "text-rose-400/60" : "text-white"}`}>
                      <div className="text-xs font-medium">{f2?.name ?? "?"}</div>
                      <div className="text-[9px] text-slate-500">Lv.{f2?.level} • {f2?.breed}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Rewards */}
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-center">
            <div className="text-[10px] text-slate-500 mb-1">VICTORY REWARDS</div>
            <div className="flex items-center justify-center gap-4">
              <span className="text-xs text-[#00f0ff]">+{war.rewards.xp} Clan XP</span>
              <span className="text-xs text-amber-400">+{war.rewards.gold} Gold</span>
              <span className="text-xs text-emerald-400">+ Territory Claim</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
