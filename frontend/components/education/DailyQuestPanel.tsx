"use client";

import { useEffect, useState } from "react";
import { CheckCircle, BookOpen, TrendingUp, BarChart2, Zap, Coins } from "lucide-react";

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  progress: number;   // 0-100
  target: number;
  current: number;
  xpReward: number;
  coinReward: number;
  expiresAt: string;  // ISO date
  completed: boolean;
}

export interface DailyQuestPanelProps {
  quests: DailyQuest[];
  streakDays: number;
  onClaim?: (questId: string) => void;
}

// ── Mock data ──────────────────────────────────────────────────────────────────

function midnightUTCToday(): string {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

const MOCK_QUESTS: DailyQuest[] = [
  {
    id: "q1",
    title: "Complete 2 Lessons",
    description: "Finish any 2 education lessons today.",
    progress: 50,
    target: 2,
    current: 1,
    xpReward: 50,
    coinReward: 100,
    expiresAt: midnightUTCToday(),
    completed: false,
  },
  {
    id: "q2",
    title: "Win 1 Prediction",
    description: "Make a correct price direction prediction.",
    progress: 0,
    target: 1,
    current: 0,
    xpReward: 75,
    coinReward: 150,
    expiresAt: midnightUTCToday(),
    completed: false,
  },
  {
    id: "q3",
    title: "Place 3 Trades",
    description: "Execute 3 paper trades in the simulator.",
    progress: 100,
    target: 3,
    current: 3,
    xpReward: 100,
    coinReward: 200,
    expiresAt: midnightUTCToday(),
    completed: true,
  },
];

const MOCK_PROPS: DailyQuestPanelProps = {
  quests: MOCK_QUESTS,
  streakDays: 7,
};

// ── Helpers ────────────────────────────────────────────────────────────────────

const BONUS_XP = 200;
const BONUS_COIN = 500;

function questIcon(title: string): React.ReactNode {
  const t = title.toLowerCase();
  if (t.includes("lesson") || t.includes("learn")) return <BookOpen size={16} />;
  if (t.includes("predict")) return <TrendingUp size={16} />;
  if (t.includes("trade") || t.includes("signal")) return <BarChart2 size={16} />;
  return <Zap size={16} />;
}

function flameSize(streak: number): string {
  if (streak >= 30) return "text-3xl";
  if (streak >= 14) return "text-2xl";
  if (streak >= 7) return "text-xl";
  return "text-base";
}

function useCountdown(expiresAt: string): string {
  function calc(): string {
    const now = Date.now();
    const end = new Date(expiresAt).getTime();
    const diff = Math.max(0, end - now);
    const h = Math.floor(diff / 3_600_000);
    const m = Math.floor((diff % 3_600_000) / 60_000);
    const s = Math.floor((diff % 60_000) / 1_000);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  const [display, setDisplay] = useState<string>(calc);

  useEffect(() => {
    const id = setInterval(() => setDisplay(calc()), 1_000);
    return () => clearInterval(id);
  // expiresAt is the only external dep; calc is defined inline so we close over it
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt]);

  return display;
}

// ── Quest card ─────────────────────────────────────────────────────────────────

interface QuestCardProps {
  quest: DailyQuest;
  claimed: boolean;
  onClaim: () => void;
}

function QuestCard({ quest, claimed, onClaim }: QuestCardProps) {
  const isCompleted = quest.completed || claimed;

  return (
    <div
      className={`relative bg-white/[0.03] border rounded-xl p-4 flex flex-col gap-3 transition-all duration-200 ${
        isCompleted
          ? "border-[#00ff88]/20"
          : "border-white/[0.06] hover:border-white/[0.10]"
      }`}
      style={isCompleted ? { boxShadow: "0 0 16px rgba(0,255,136,0.06)" } : undefined}
    >
      {/* Title row */}
      <div className="flex items-center gap-2.5">
        <span
          className={`p-1.5 rounded-lg shrink-0 ${
            isCompleted
              ? "bg-[#00ff88]/10 text-[#00ff88]"
              : "bg-[#00f0ff]/10 text-[#00f0ff]"
          }`}
        >
          {questIcon(quest.title)}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white leading-tight truncate">
            {quest.title}
          </p>
          <p className="text-[11px] text-slate-500 leading-tight">{quest.description}</p>
        </div>
        {isCompleted && (
          <CheckCircle size={18} style={{ color: "#00ff88" }} className="shrink-0" />
        )}
      </div>

      {/* Progress bar */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            {quest.current}/{quest.target}
          </span>
          <span
            className="text-[11px] font-semibold"
            style={{ color: isCompleted ? "#00ff88" : "#00f0ff" }}
          >
            {quest.progress}%
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${quest.progress}%`,
              background: isCompleted
                ? "linear-gradient(to right, #00ff88, #00cc66)"
                : "linear-gradient(to right, #00f0ff, #0080ff)",
              boxShadow: isCompleted
                ? "0 0 6px rgba(0,255,136,0.40)"
                : "0 0 6px rgba(0,240,255,0.40)",
            }}
          />
        </div>
      </div>

      {/* Rewards + CTA */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-[12px] font-semibold text-[#00f0ff]">
            <Zap size={12} />+{quest.xpReward} XP
          </span>
          <span className="flex items-center gap-1 text-[12px] font-semibold text-[#ffaa00]">
            <Coins size={12} />+{quest.coinReward}
          </span>
        </div>

        {isCompleted ? (
          claimed ? (
            <span className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-[#00ff88]/10 border border-[#00ff88]/20 text-[#00ff88]">
              Claimed
            </span>
          ) : (
            <button
              onClick={onClaim}
              className="text-[12px] font-bold px-3 py-1.5 rounded-lg transition-all"
              style={{
                background: "linear-gradient(to right, #00ff88, #00cc66)",
                color: "#000",
                boxShadow: "0 0 12px rgba(0,255,136,0.30)",
              }}
            >
              Claim
            </button>
          )
        ) : (
          <span className="text-[11px] text-slate-600 italic">In progress…</span>
        )}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function DailyQuestPanel({
  quests,
  streakDays,
  onClaim,
}: DailyQuestPanelProps) {
  const [claimed, setClaimed] = useState<Set<string>>(new Set());

  // Use the first quest's expiresAt as the shared countdown target
  const expiresAt = quests[0]?.expiresAt ?? midnightUTCToday();
  const countdown = useCountdown(expiresAt);

  const allDone =
    quests.length > 0 &&
    quests.every((q) => q.completed || claimed.has(q.id));

  function handleClaim(questId: string) {
    setClaimed((prev) => new Set(prev).add(questId));
    onClaim?.(questId);
  }

  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-5 flex flex-col gap-4">
      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <h2 className="text-white font-bold text-base leading-tight">Daily Quests</h2>

          {/* Streak badge */}
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ffaa00]/10 border border-[#ffaa00]/20">
            <span className={`${flameSize(streakDays)} leading-none select-none`}>
              {/* Flame scales with streak */}
              {streakDays >= 30 ? "🔥🔥" : "🔥"}
            </span>
            <span className="text-[12px] font-bold text-[#ffaa00]">{streakDays}d streak</span>
          </div>
        </div>

        {/* Countdown */}
        <div className="flex flex-col items-end">
          <span className="text-[10px] text-slate-500 uppercase tracking-wide leading-none mb-0.5">
            Resets in
          </span>
          <span className="text-sm font-bold font-mono text-[#ff3366] tabular-nums">
            {countdown}
          </span>
        </div>
      </div>

      {/* ── Quest cards ── */}
      <div className="flex flex-col gap-3">
        {quests.map((quest) => (
          <QuestCard
            key={quest.id}
            quest={quest}
            claimed={claimed.has(quest.id)}
            onClaim={() => handleClaim(quest.id)}
          />
        ))}
      </div>

      {/* ── Bonus footer ── */}
      <div
        className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 flex-wrap transition-all duration-300 ${
          allDone
            ? "border-[#ffaa00]/30 bg-[#ffaa00]/08"
            : "border-white/[0.06] bg-white/[0.02]"
        }`}
        style={allDone ? { background: "rgba(255,170,0,0.06)" } : undefined}
      >
        <div className="flex items-center gap-2">
          <span className="text-base leading-none select-none">
            {allDone ? "🏆" : "🎯"}
          </span>
          <p className="text-[12px] text-slate-400 leading-tight">
            {allDone ? (
              <span className="text-[#ffaa00] font-semibold">All quests complete! Bonus claimed.</span>
            ) : (
              <>
                Complete all 3 quests for{" "}
                <span className="text-[#ffaa00] font-semibold">bonus rewards</span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="flex items-center gap-1 text-[12px] font-bold text-[#00f0ff]">
            <Zap size={12} />+{BONUS_XP} XP
          </span>
          <span className="flex items-center gap-1 text-[12px] font-bold text-[#ffaa00]">
            <Coins size={12} />+{BONUS_COIN}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MockDailyQuestPanel() {
  return <DailyQuestPanel {...MOCK_PROPS} />;
}
