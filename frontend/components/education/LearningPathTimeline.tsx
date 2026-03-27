"use client";

import { CheckCircle, Lock, BookOpen, ChevronRight, Zap, Clock } from "lucide-react";
import Link from "next/link";

export interface Lesson {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  duration: string;
  status: "completed" | "active" | "locked";
  href: string;
}

export interface LearningPathTimelineProps {
  pathTitle: string;
  lessons: Lesson[];
  totalXP: number;
  completedXP: number;
}

// ── Mock data ──────────────────────────────────────────────────────────────────

const MOCK_LESSONS: Lesson[] = [
  {
    id: "l1",
    title: "Support & Resistance",
    description: "Identify key price levels where the market historically reverses.",
    xpReward: 100,
    duration: "15 min",
    status: "completed",
    href: "/education/school/support-resistance",
  },
  {
    id: "l2",
    title: "Candlestick Patterns",
    description: "Read single and multi-candle formations to anticipate direction.",
    xpReward: 120,
    duration: "20 min",
    status: "completed",
    href: "/education/school/candlestick-patterns",
  },
  {
    id: "l3",
    title: "Elliott Wave Basics",
    description: "Understand the 5-wave impulse and 3-wave correction structure.",
    xpReward: 150,
    duration: "25 min",
    status: "completed",
    href: "/education/school/elliott-wave",
  },
  {
    id: "l4",
    title: "Market Structure",
    description:
      "Learn how Higher Highs, Higher Lows and Market Structure Breaks define trend direction.",
    xpReward: 180,
    duration: "30 min",
    status: "active",
    href: "/education/school/market-structure",
  },
  {
    id: "l5",
    title: "Order Blocks",
    description:
      "Spot institutional order blocks — the origin of impulsive moves — for high-probability entries.",
    xpReward: 200,
    duration: "35 min",
    status: "locked",
    href: "/education/school/order-blocks",
  },
  {
    id: "l6",
    title: "Risk Management",
    description:
      "Position sizing, R:R ratios, and the Half-Kelly formula for consistent capital preservation.",
    xpReward: 220,
    duration: "40 min",
    status: "locked",
    href: "/education/school/risk-management",
  },
];

const MOCK_PROPS: LearningPathTimelineProps = {
  pathTitle: "Trading Fundamentals",
  lessons: MOCK_LESSONS,
  totalXP: 970,
  completedXP: 370,
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function LessonIcon({ status }: { status: Lesson["status"] }) {
  if (status === "completed") {
    return (
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border-2 border-[#00ff88]"
        style={{ background: "rgba(0,255,136,0.12)", boxShadow: "0 0 12px rgba(0,255,136,0.30)" }}
      >
        <CheckCircle size={18} style={{ color: "#00ff88" }} />
      </div>
    );
  }
  if (status === "active") {
    return (
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border-2 border-[#00f0ff] animate-pulse"
        style={{ background: "rgba(0,240,255,0.12)", boxShadow: "0 0 16px rgba(0,240,255,0.40)" }}
      >
        <BookOpen size={16} style={{ color: "#00f0ff" }} />
      </div>
    );
  }
  return (
    <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border-2 border-white/[0.10] bg-white/[0.03]">
      <Lock size={14} className="text-slate-400" />
    </div>
  );
}

function ConnectorLine({
  fromStatus,
  toStatus,
}: {
  fromStatus: Lesson["status"];
  toStatus: Lesson["status"] | null;
}) {
  if (!toStatus) return null;

  if (fromStatus === "completed" && toStatus === "completed") {
    return <div className="w-0.5 h-6 bg-[#00ff88] mx-auto" style={{ opacity: 0.7 }} />;
  }
  if (fromStatus === "completed" && toStatus === "active") {
    return (
      <div
        className="w-0.5 h-6 mx-auto"
        style={{
          background: "linear-gradient(to bottom, #00ff88, #00f0ff)",
          opacity: 0.8,
        }}
      />
    );
  }
  return (
    <div
      className="w-0.5 h-6 mx-auto border-l-2 border-dashed border-white/[0.15]"
      style={{ background: "transparent" }}
    />
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function LearningPathTimeline({
  pathTitle,
  lessons,
  totalXP,
  completedXP,
}: LearningPathTimelineProps) {
  const progressPct = totalXP > 0 ? Math.round((completedXP / totalXP) * 100) : 0;

  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-5 flex flex-col gap-5">
      {/* ── Header ── */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-white font-bold text-lg leading-tight">{pathTitle}</h2>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[#00f0ff]">
            {progressPct}% Complete
          </span>
        </div>

        {/* Progress bar */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <Zap size={11} style={{ color: "#00f0ff" }} />
              {completedXP.toLocaleString()} / {totalXP.toLocaleString()} XP
            </span>
            <span className="text-[11px] text-slate-500">
              {lessons.filter((l) => l.status === "completed").length}/{lessons.length} lessons
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${progressPct}%`,
                background: "linear-gradient(to right, #00ff88, #00f0ff)",
                boxShadow: "0 0 8px rgba(0,240,255,0.50)",
              }}
            />
          </div>
        </div>
      </div>

      {/* ── Timeline ── */}
      <div className="flex flex-col">
        {lessons.map((lesson, idx) => {
          const nextStatus = idx < lessons.length - 1 ? lessons[idx + 1].status : null;
          const isCompleted = lesson.status === "completed";
          const isActive = lesson.status === "active";
          const isLocked = lesson.status === "locked";

          return (
            <div key={lesson.id} className="flex flex-col">
              <div className="flex gap-4 items-start">
                {/* ── Timeline column ── */}
                <div className="flex flex-col items-center shrink-0" style={{ width: 36 }}>
                  <LessonIcon status={lesson.status} />
                </div>

                {/* ── Content card ── */}
                <div
                  className={`flex-1 rounded-xl p-4 mb-1 transition-all duration-200 ${
                    isCompleted
                      ? "bg-white/[0.02] border border-white/[0.06]"
                      : isActive
                      ? "bg-white/[0.03] border border-[#00f0ff]/20"
                      : "bg-white/[0.01] border border-dashed border-white/[0.06] opacity-40"
                  }`}
                  style={
                    isActive
                      ? { boxShadow: "0 0 20px rgba(0,240,255,0.08)" }
                      : isCompleted
                      ? { borderLeft: "2px solid rgba(0,255,136,0.40)" }
                      : { borderLeft: "2px dashed rgba(255,255,255,0.08)" }
                  }
                >
                  {/* Title row */}
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <h3
                      className={`font-semibold text-sm leading-snug ${
                        isCompleted
                          ? "text-slate-400 line-through decoration-slate-500/50"
                          : isActive
                          ? "text-white"
                          : "text-slate-500"
                      }`}
                    >
                      {lesson.title}
                    </h3>

                    {isCompleted && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00ff88]/10 border border-[#00ff88]/20 text-[#00ff88] shrink-0">
                        Completed
                      </span>
                    )}
                  </div>

                  {/* Description — only active / completed */}
                  {!isLocked && (
                    <p className="text-[12px] text-slate-400 leading-relaxed mb-2.5">
                      {lesson.description}
                    </p>
                  )}

                  {/* Locked message */}
                  {isLocked && (
                    <p className="text-[11px] text-slate-400 mb-2">
                      Unlock after completing previous lesson
                    </p>
                  )}

                  {/* Footer row */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-3">
                      {/* XP reward */}
                      <span
                        className="flex items-center gap-1 text-[11px] font-semibold"
                        style={{ color: isLocked ? "#4b5563" : "#00ff88" }}
                      >
                        <Zap size={11} />+{lesson.xpReward} XP
                      </span>

                      {/* Duration — active & locked only (completed doesn't need it) */}
                      {!isCompleted && (
                        <span className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock size={11} />
                          {lesson.duration}
                        </span>
                      )}
                    </div>

                    {/* CTA */}
                    {isActive && (
                      <Link
                        href={lesson.href}
                        className="flex items-center gap-1 text-[12px] font-bold px-3 py-1.5 rounded-lg transition-all"
                        style={{
                          background: "linear-gradient(to right, #00f0ff, #0080ff)",
                          color: "#000",
                        }}
                      >
                        Continue
                        <ChevronRight size={13} />
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {/* ── Connector line between nodes ── */}
              <div className="flex gap-4">
                <div className="shrink-0" style={{ width: 36 }}>
                  <ConnectorLine fromStatus={lesson.status} toStatus={nextStatus} />
                </div>
                <div className="flex-1" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MockLearningPathTimeline() {
  return <LearningPathTimeline {...MOCK_PROPS} />;
}
