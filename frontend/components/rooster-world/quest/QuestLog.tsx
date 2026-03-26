"use client";

import { useState, useEffect, useCallback } from "react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
interface QuestObjective {
  description: string;
  current: number;
  required: number;
}

interface ActiveQuest {
  id: string;
  title: string;
  type: string;
  objectives: QuestObjective[];
}

interface AvailableQuest {
  id: string;
  title: string;
  type: string;
  requiredLevel: number;
  description: string;
  rewards: { xp: number; gold: number };
}

interface QuestLogProps {
  activeQuests: ActiveQuest[];
  completedQuests: string[];
  availableQuests: AvailableQuest[];
  playerLevel: number;
  onAccept: (questId: string) => void;
  onClaim: (questId: string) => void;
  onClose: () => void;
}

type TabKey = "active" | "completed" | "available";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const QUEST_TYPE_ICONS: Record<string, string> = {
  story: "\u{1F4DC}",
  daily: "\u2600\uFE0F",
  npc: "\u{1F464}",
  trading: "\u{1F4CA}",
};

const QUEST_TYPE_COLORS: Record<string, string> = {
  story: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  daily: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  npc: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  trading: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
};

function getIcon(type: string): string {
  return QUEST_TYPE_ICONS[type] ?? "\u2753";
}

function getBadgeClass(type: string): string {
  return QUEST_TYPE_COLORS[type] ?? "bg-white/10 text-slate-300 border-white/10";
}

function progressPercent(current: number, required: number): number {
  if (required <= 0) return 100;
  return Math.min(Math.round((current / required) * 100), 100);
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */
function ActiveQuestCard({
  quest,
  selected,
  onClick,
}: {
  quest: ActiveQuest;
  selected: boolean;
  onClick: () => void;
}) {
  const totalCurrent = quest.objectives.reduce((s, o) => s + o.current, 0);
  const totalRequired = quest.objectives.reduce((s, o) => s + o.required, 0);
  const pct = progressPercent(totalCurrent, totalRequired);

  return (
    <button
      onClick={onClick}
      className={`w-full rounded-lg border p-3 text-left transition-all ${
        selected
          ? "border-[#FFD700]/40 bg-[#FFD700]/[0.06]"
          : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]"
      }`}
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-base">{getIcon(quest.type)}</span>
        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-semibold text-white">{quest.title}</p>
          <span className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[9px] font-medium uppercase ${getBadgeClass(quest.type)}`}>
            {quest.type}
          </span>
        </div>
        <span className="shrink-0 text-xs font-bold tabular-nums text-[#00f0ff]">{pct}%</span>
      </div>
      {/* Objectives mini */}
      <div className="mt-2 space-y-1.5">
        {quest.objectives.map((obj, i) => {
          const objPct = progressPercent(obj.current, obj.required);
          const done = obj.current >= obj.required;
          return (
            <div key={i}>
              <div className="flex items-center justify-between text-[10px]">
                <span className={done ? "text-[#00ff88] line-through" : "text-slate-400"}>
                  {obj.description}
                </span>
                <span className="ml-2 shrink-0 tabular-nums text-slate-500">
                  {obj.current}/{obj.required}
                </span>
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${done ? "bg-[#00ff88]" : "bg-[#00f0ff]"}`}
                  style={{ width: `${objPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </button>
  );
}

function CompletedQuestCard({
  questId,
  claimed,
  onClaim,
}: {
  questId: string;
  claimed: boolean;
  onClaim: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
      <div className="flex items-center gap-2">
        <span className="text-[#00ff88]">{"\u2714"}</span>
        <span className="text-sm text-slate-300">{questId}</span>
      </div>
      {!claimed ? (
        <button
          onClick={onClaim}
          className="rounded-lg bg-gradient-to-r from-[#FFD700] to-[#FFA500] px-3 py-1 text-xs font-bold text-black transition-opacity hover:opacity-90"
        >
          Claim Reward
        </button>
      ) : (
        <span className="text-[10px] text-[#00ff88]">Claimed</span>
      )}
    </div>
  );
}

function AvailableQuestCard({
  quest,
  playerLevel,
  selected,
  onClick,
  onAccept,
}: {
  quest: AvailableQuest;
  playerLevel: number;
  selected: boolean;
  onClick: () => void;
  onAccept: () => void;
}) {
  const locked = playerLevel < quest.requiredLevel;

  return (
    <button
      onClick={onClick}
      className={`w-full rounded-lg border p-3 text-left transition-all ${
        selected
          ? "border-[#00f0ff]/40 bg-[#00f0ff]/[0.06]"
          : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]"
      } ${locked ? "opacity-50" : ""}`}
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-base">{getIcon(quest.type)}</span>
        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-semibold text-white">{quest.title}</p>
          <span className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[9px] font-medium uppercase ${getBadgeClass(quest.type)}`}>
            {quest.type}
          </span>
        </div>
        {locked && (
          <span className="shrink-0 rounded border border-[#ff3366]/30 bg-[#ff3366]/10 px-1.5 py-0.5 text-[9px] text-[#ff3366]">
            Lv.{quest.requiredLevel}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-[11px] text-slate-400 line-clamp-2">{quest.description}</p>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex gap-3 text-[10px]">
          <span className="text-[#00f0ff]">+{quest.rewards.xp} XP</span>
          <span className="text-[#FFD700]">+{quest.rewards.gold} Gold</span>
        </div>
        {!locked && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAccept();
            }}
            className="rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-3 py-1 text-[10px] font-bold text-white transition-opacity hover:opacity-90"
          >
            Accept
          </button>
        )}
      </div>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Detail panel                                                        */
/* ------------------------------------------------------------------ */
function DetailPanel({
  quest,
  activeQuest,
}: {
  quest: AvailableQuest | null;
  activeQuest: ActiveQuest | null;
}) {
  if (!quest && !activeQuest) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        Select a quest to view details
      </div>
    );
  }

  if (activeQuest) {
    return (
      <div className="space-y-4 p-4">
        <div>
          <span className="text-base">{getIcon(activeQuest.type)}</span>
          <h4 className="mt-1 text-base font-bold text-white">{activeQuest.title}</h4>
          <span className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[9px] font-medium uppercase ${getBadgeClass(activeQuest.type)}`}>
            {activeQuest.type}
          </span>
        </div>
        <div className="space-y-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Objectives</p>
          {activeQuest.objectives.map((obj, i) => {
            const pct = progressPercent(obj.current, obj.required);
            const done = obj.current >= obj.required;
            return (
              <div key={i} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                <div className="flex items-center gap-2">
                  <span className={`text-xs ${done ? "text-[#00ff88]" : "text-slate-500"}`}>
                    {done ? "\u2714" : "\u25CB"}
                  </span>
                  <span className={`text-xs ${done ? "text-[#00ff88]" : "text-slate-300"}`}>
                    {obj.description}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all ${done ? "bg-[#00ff88]" : "bg-[#00f0ff]"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums text-slate-400">
                    {obj.current}/{obj.required}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (quest) {
    return (
      <div className="space-y-4 p-4">
        <div>
          <span className="text-base">{getIcon(quest.type)}</span>
          <h4 className="mt-1 text-base font-bold text-white">{quest.title}</h4>
          <span className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[9px] font-medium uppercase ${getBadgeClass(quest.type)}`}>
            {quest.type}
          </span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">{quest.description}</p>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Level Requirement</p>
          <p className="mt-1 text-sm text-white">Level {quest.requiredLevel}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Rewards</p>
          <div className="mt-2 flex flex-col gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-[#00f0ff]/20 bg-[#00f0ff]/[0.06] px-3 py-2">
              <span className="text-sm">{"\u26A1"}</span>
              <span className="text-sm font-bold text-[#00f0ff]">{quest.rewards.xp} XP</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-[#FFD700]/20 bg-[#FFD700]/[0.06] px-3 py-2">
              <span className="text-sm">{"\u{1FA99}"}</span>
              <span className="text-sm font-bold text-[#FFD700]">{quest.rewards.gold} Gold</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* Main Component                                                      */
/* ------------------------------------------------------------------ */
export function QuestLog({
  activeQuests,
  completedQuests,
  availableQuests,
  playerLevel,
  onAccept,
  onClaim,
  onClose,
}: QuestLogProps) {
  const [tab, setTab] = useState<TabKey>("active");
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(null);
  const [selectedAvailableId, setSelectedAvailableId] = useState<string | null>(null);
  const [claimedSet, setClaimedSet] = useState<Set<string>>(new Set());

  /* ESC to close */
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  /* Derived */
  const selectedActive = activeQuests.find((q) => q.id === selectedActiveId) ?? null;
  const selectedAvailable = availableQuests.find((q) => q.id === selectedAvailableId) ?? null;

  const handleClaim = (id: string) => {
    onClaim(id);
    setClaimedSet((prev) => new Set(prev).add(id));
  };

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "active", label: "Active", count: activeQuests.length },
    { key: "completed", label: "Completed", count: completedQuests.length },
    { key: "available", label: "Available", count: availableQuests.length },
  ];

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Left panel: quest list */}
      <div className="relative z-10 flex h-full w-[350px] flex-col border-r border-white/10 bg-black/90 backdrop-blur-md">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h3 className="font-display text-base font-bold text-[#FFD700]">Quest Journal</h3>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            {"\u2715"}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 px-3 py-2.5 text-xs font-semibold transition-colors ${
                tab === t.key
                  ? "border-b-2 border-[#FFD700] text-[#FFD700]"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {t.label}
              {t.count > 0 && (
                <span className="ml-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white/10 px-1 text-[9px] tabular-nums">
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Quest list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {tab === "active" &&
            (activeQuests.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No active quests</p>
            ) : (
              activeQuests.map((q) => (
                <ActiveQuestCard
                  key={q.id}
                  quest={q}
                  selected={selectedActiveId === q.id}
                  onClick={() => setSelectedActiveId(q.id)}
                />
              ))
            ))}

          {tab === "completed" &&
            (completedQuests.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No completed quests yet</p>
            ) : (
              completedQuests.map((id) => (
                <CompletedQuestCard
                  key={id}
                  questId={id}
                  claimed={claimedSet.has(id)}
                  onClaim={() => handleClaim(id)}
                />
              ))
            ))}

          {tab === "available" &&
            (availableQuests.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No quests available</p>
            ) : (
              availableQuests.map((q) => (
                <AvailableQuestCard
                  key={q.id}
                  quest={q}
                  playerLevel={playerLevel}
                  selected={selectedAvailableId === q.id}
                  onClick={() => setSelectedAvailableId(q.id)}
                  onAccept={() => onAccept(q.id)}
                />
              ))
            ))}
        </div>

        {/* Footer hint */}
        <div className="border-t border-white/10 px-4 py-2 text-center text-[9px] text-slate-600">
          Press <kbd className="rounded border border-white/20 px-1 text-slate-400">ESC</kbd> to close
        </div>
      </div>

      {/* Right panel: detail */}
      <div className="relative z-10 w-[320px] overflow-y-auto border-r border-white/10 bg-black/80 backdrop-blur-sm">
        <DetailPanel
          quest={tab === "available" ? selectedAvailable : null}
          activeQuest={tab === "active" ? selectedActive : null}
        />
      </div>
    </div>
  );
}
