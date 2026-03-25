"use client";

import { useState, useEffect } from "react";
import type { Quest, QuestProgress } from "@/lib/rooster-world/types";
import { getQuests, acceptQuest, completeQuest } from "@/lib/rooster-world/api";

interface QuestPanelProps {
  characterId: string;
  onClose: () => void;
}

type TabKey = "available" | "active" | "completed";

const QUEST_ICONS: Record<string, string> = {
  daily_care: "Care",
  first_battle: "Battle",
  win_streak_3: "Streak",
  explore_3_zones: "Explore",
  breed_first: "Breed",
  reach_level_5: "Level",
};

function QuestCard({ quest, progress, onAccept, onComplete, busy }: {
  quest: Quest;
  progress?: QuestProgress;
  onAccept?: () => void;
  onComplete?: () => void;
  busy?: boolean;
}) {
  const isActive = progress?.status === "active";
  const isCompleted = progress?.status === "completed";
  const progressKeys = Object.keys(quest.requirements);
  const current = progress?.progress_data ?? {};

  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-white">{quest.name}</p>
          <p className="text-[10px] text-slate-500">{QUEST_ICONS[quest.quest_type] ?? quest.quest_type}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0 text-[10px]">
          <span className="text-[#00ff88]">+{quest.xp_reward} XP</span>
          <span className="text-[#ffaa00]">+{quest.coin_reward} u2</span>
        </div>
      </div>
      <p className="text-[11px] text-slate-400">{quest.description}</p>
      {isActive && progressKeys.map((key) => (
        <div key={key}>
          <div className="flex justify-between text-[10px] text-slate-500 mb-0.5">
            <span className="capitalize">{key.replace(/_/g, " ")}</span>
            <span>{current[key] ?? 0}/{quest.requirements[key]}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#00f0ff] transition-all" style={{ width: `${Math.min(100, ((current[key] ?? 0) / quest.requirements[key]) * 100)}%` }} />
          </div>
        </div>
      ))}
      {!isActive && !isCompleted && onAccept && (
        <button onClick={onAccept} disabled={busy} className="w-full rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] py-1.5 text-xs font-bold text-white disabled:opacity-50 hover:opacity-90 transition-opacity">
          {busy ? "..." : "Accept Quest"}
        </button>
      )}
      {isActive && onComplete && (() => {
        const allMet = progressKeys.every((k) => (current[k] ?? 0) >= quest.requirements[k]);
        return allMet ? (
          <button onClick={onComplete} disabled={busy} className="w-full rounded-lg bg-gradient-to-r from-[#00ff88] to-[#00c070] py-1.5 text-xs font-bold text-black disabled:opacity-50 hover:opacity-90 transition-opacity">
            {busy ? "..." : "Complete Quest"}
          </button>
        ) : <p className="text-center text-[10px] text-slate-500">In progress...</p>;
      })()}
      {isCompleted && <p className="text-center text-[10px] text-[#00ff88]">Completed</p>}
    </div>
  );
}

export function QuestPanel({ characterId, onClose }: QuestPanelProps) {
  const [tab, setTab] = useState<TabKey>("available");
  const [available, setAvailable] = useState<Quest[]>([]);
  const [active, setActive] = useState<QuestProgress[]>([]);
  const [completed, setCompleted] = useState<QuestProgress[]>([]);
  const [questMap, setQuestMap] = useState<Record<string, Quest>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  async function fetchAll() {
    try {
      const data = await getQuests() as { available: Quest[]; active: QuestProgress[]; completed: QuestProgress[] };
      setAvailable(data.available ?? []);
      setActive(data.active ?? []);
      setCompleted(data.completed ?? []);
      const map: Record<string, Quest> = {};
      for (const q of data.available ?? []) map[q.quest_id] = q;
      setQuestMap(map);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchAll(); }, []);

  async function handleAccept(questId: string) {
    setBusy(questId);
    try {
      await acceptQuest(questId, characterId);
      setMessage({ text: "Quest accepted!", ok: true });
      await fetchAll();
    } catch { setMessage({ text: "Failed", ok: false }); }
    finally { setBusy(null); setTimeout(() => setMessage(null), 2500); }
  }

  async function handleComplete(questId: string) {
    setBusy(questId);
    try {
      const r = await completeQuest(questId, characterId);
      setMessage({ text: `+${r.xpRewarded} XP, +${r.coinRewarded} u2coin`, ok: true });
      await fetchAll();
    } catch { setMessage({ text: "Failed", ok: false }); }
    finally { setBusy(null); setTimeout(() => setMessage(null), 3000); }
  }

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "available", label: "Available", count: available.length },
    { key: "active", label: "Active", count: active.length },
    { key: "completed", label: "Completed", count: completed.length },
  ];

  return (
    <div className="pointer-events-auto absolute left-1/2 top-16 -translate-x-1/2 w-96 max-h-[80vh] overflow-hidden rounded-xl border border-white/10 bg-black/80 backdrop-blur-sm flex flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 shrink-0">
        <h3 className="text-sm font-bold text-[#FFD700]">Quest Journal</h3>
        <button onClick={onClose} className="text-slate-500 hover:text-white">X</button>
      </div>
      <div className="flex border-b border-white/10 shrink-0">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex-1 px-3 py-2 text-xs font-semibold transition-colors ${tab === t.key ? "border-b-2 border-[#FFD700] text-[#FFD700]" : "text-slate-500 hover:text-slate-300"}`}>
            {t.label} {t.count > 0 && <span className="ml-1 rounded-full bg-white/10 px-1.5 py-0.5 text-[9px]">{t.count}</span>}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {message && <div className={`rounded-lg px-3 py-2 text-xs border ${message.ok ? "border-[#00ff88]/30 bg-[#00ff88]/10 text-[#00ff88]" : "border-[#ff3366]/30 bg-[#ff3366]/10 text-[#ff3366]"}`}>{message.text}</div>}
        {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading...</p> :
          tab === "available" ? (available.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No quests</p> :
            available.map((q) => <QuestCard key={q.quest_id} quest={q} onAccept={() => handleAccept(q.quest_id)} busy={busy === q.quest_id} />)
          ) : tab === "active" ? (active.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No active quests</p> :
            active.map((p) => { const q = questMap[p.quest_id]; return q ? <QuestCard key={p.id} quest={q} progress={p} onComplete={() => handleComplete(p.quest_id)} busy={busy === p.quest_id} /> : null; })
          ) : (completed.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">None yet</p> :
            completed.map((p) => { const q = questMap[p.quest_id]; return q ? <QuestCard key={p.id} quest={q} progress={p} /> : null; })
          )}
      </div>
    </div>
  );
}
