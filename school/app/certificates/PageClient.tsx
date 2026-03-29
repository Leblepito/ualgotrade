"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import CertificateCard from "@/components/CertificateCard";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import {
  getAllProgress,
  getCertificates,
  getCompletionStats,
  MODULE_REGISTRY,
  type Certificate,
  type ModuleProgress,
} from "@/lib/certification";
// Lazy load certificate-pdf (Canvas API)
const lazyPdf = () => import("@/lib/certificate-pdf");

// ── Level badge styles ───────────────────────────────────────────────────────
const LEVEL_BADGE: Record<string, string> = {
  beginner:     "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  intermediate: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  advanced:     "bg-purple-500/15 text-purple-300 border-purple-500/30",
};

const COLOR_BAR: Record<string, string> = {
  cyan:    "bg-cyan-500",
  yellow:  "bg-yellow-500",
  purple:  "bg-purple-500",
  emerald: "bg-emerald-500",
  blue:    "bg-blue-500",
  amber:   "bg-amber-500",
  rose:    "bg-rose-500",
};

// ── Sub-components ───────────────────────────────────────────────────────────

function StatBubble({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-6 py-4 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
      <span className="text-3xl font-bold text-white">{value}</span>
      <span className="text-xs text-slate-400 uppercase tracking-wider">{label}</span>
    </div>
  );
}

function ProgressRing({ percentage }: { percentage: number }) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const offset = circ - (percentage / 100) * circ;
  return (
    <div className="relative flex items-center justify-center w-28 h-28">
      <svg width="112" height="112" className="-rotate-90" aria-hidden="true">
        <circle cx="56" cy="56" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
        <circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          stroke="url(#cyanGrad)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
        <defs>
          <linearGradient id="cyanGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00f0ff" />
            <stop offset="100%" stopColor="#0080ff" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-xl font-bold text-white">{percentage}%</span>
    </div>
  );
}

function ModuleProgressRow({ moduleId, progress }: { moduleId: string; progress: ModuleProgress | undefined }) {
  const meta = MODULE_REGISTRY[moduleId];
  if (!meta) return null;

  const lessonsCompleted = progress?.lessonsCompleted ?? 0;
  const totalLessons = meta.totalLessons;
  const lessonPct = totalLessons > 0 ? Math.round((lessonsCompleted / totalLessons) * 100) : 0;
  const quizScore = progress?.quizScore ?? 0;
  const earned = progress?.certificateEarned ?? false;
  const started = lessonsCompleted > 0 || quizScore > 0;
  const barColor = COLOR_BAR[meta.color] ?? "bg-cyan-500";

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/10 transition-colors duration-150">
      {/* Status icon */}
      <div className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl border border-white/10 bg-white/5">
        {earned ? (
          <span className="text-emerald-400 text-base" aria-label="Completed">✓</span>
        ) : started ? (
          <span className="text-amber-400 text-base" aria-label="In progress">◑</span>
        ) : (
          <span className="text-slate-600 text-base" aria-label="Not started">○</span>
        )}
      </div>

      {/* Module info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-medium text-white truncate">{meta.name}</p>
          <span
            className={`text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-full border ${LEVEL_BADGE[meta.level] ?? ""}`}
          >
            {meta.level}
          </span>
        </div>
        <div className="mt-1.5 flex items-center gap-3">
          {/* Lesson bar */}
          <div className="flex-1 h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div
              className={`h-full rounded-full ${barColor} transition-all duration-500`}
              style={{ width: `${lessonPct}%` }}
            />
          </div>
          <span className="shrink-0 text-xs text-slate-500 tabular-nums">
            {lessonsCompleted}/{totalLessons} lessons
          </span>
          {quizScore > 0 && (
            <span
              className={`shrink-0 text-xs tabular-nums font-medium ${
                quizScore >= 70 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {quizScore}% quiz
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function CertificatesClient() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [progressList, setProgressList] = useState<ModuleProgress[]>([]);
  const [stats, setStats] = useState({ total: 0, completed: 0, percentage: 0, totalCerts: 0 });

  useEffect(() => {
    (async () => {
      try {
        setMe(await getMe());
      } catch {
        setMe(null);
      } finally {
        setLoading(false);
      }
    })();
    // Load localStorage data on client only
    setCerts(getCertificates());
    setProgressList(getAllProgress());
    setStats(getCompletionStats());
  }, []);

  async function handleSignOut() {
    await signOut();
    setMe(null);
  }

  async function handleDownloadAll() {
    const { downloadCertificate } = await lazyPdf();
    const allCerts = getCertificates();
    for (const cert of allCerts) {
      await downloadCertificate(cert);
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  const userLabel = me?.displayName ?? me?.email ?? null;
  const progressMap = Object.fromEntries(progressList.map((p) => [p.moduleId, p]));
  const moduleIds = Object.keys(MODULE_REGISTRY);

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-950">
        <SiteNav />
        <main className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="w-10 h-10 rounded-full border-2 border-cyan-500/40 border-t-cyan-400 animate-spin" />
            <p className="text-slate-400 text-sm">Loading your progress...</p>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-white">
      <SiteNav userLabel={userLabel} onSignOut={me ? handleSignOut : undefined} />

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-14 flex flex-col gap-10">

        {/* ── Page header ── */}
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 transition-colors mb-4"
          >
            <span aria-hidden="true">←</span> Back to School
          </Link>
          <h1 className="text-3xl sm:text-4xl font-bold text-white font-space">
            My Certificates
          </h1>
          <p className="mt-2 text-slate-400 text-sm sm:text-base">
            Track your progress and earn certificates by passing module quizzes with 70%+.
          </p>
        </div>

        {/* ── Overall stats ── */}
        <section aria-labelledby="stats-heading">
          <h2 id="stats-heading" className="sr-only">Overall progress</h2>
          <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-center gap-8">
              <ProgressRing percentage={stats.percentage} />
              <div className="flex flex-wrap justify-center sm:justify-start gap-4">
                <StatBubble value={`${stats.completed}/${stats.total}`} label="Modules Completed" />
                <StatBubble value={stats.totalCerts} label="Certificates Earned" />
                <StatBubble value={`${moduleIds.length - stats.completed}`} label="Remaining" />
              </div>
            </div>
            {stats.completed === stats.total && stats.total > 0 && (
              <div className="mt-6 flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <span className="text-emerald-400 text-lg" aria-hidden="true">🎓</span>
                <p className="text-sm text-emerald-300 font-medium">
                  You have completed all modules. Congratulations, certified U2Algo trader!
                </p>
              </div>
            )}
          </div>
        </section>

        {/* ── Module progress grid ── */}
        <section aria-labelledby="modules-heading">
          <h2 id="modules-heading" className="text-lg font-semibold text-white mb-4">
            Module Progress
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {moduleIds.map((id) => (
              <ModuleProgressRow key={id} moduleId={id} progress={progressMap[id]} />
            ))}
          </div>
        </section>

        {/* ── Earned certificates ── */}
        <section aria-labelledby="certs-heading">
          <div className="flex items-center justify-between mb-4">
            <h2 id="certs-heading" className="text-lg font-semibold text-white">
              Earned Certificates
            </h2>
            {certs.length >= 2 && (
              <button
                onClick={handleDownloadAll}
                className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors duration-150"
              >
                Download All
              </button>
            )}
          </div>
          {certs.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 py-16 rounded-2xl bg-white/[0.02] border border-dashed border-white/10">
              <span className="text-4xl" aria-hidden="true">🎓</span>
              <p className="text-slate-400 text-sm text-center max-w-sm">
                Complete modules with a 70% or higher quiz score to earn your first certificate.
              </p>
              <Link
                href="/"
                className="mt-2 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-sm font-semibold transition-all duration-150"
              >
                Browse Modules
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {certs.map((cert) => (
                <CertificateCard key={cert.id} certificate={cert} />
              ))}
            </div>
          )}
        </section>

        {/* ── Dr. Wave tip ── */}
        <aside
          className="flex items-start gap-3 p-4 rounded-2xl bg-cyan-500/5 border border-cyan-500/20"
          aria-label="Dr. Wave tip"
        >
          <span className="text-2xl shrink-0" aria-hidden="true">🌊</span>
          <p className="text-sm text-cyan-200">
            <span className="font-semibold text-cyan-300">Dr. Wave says: </span>
            Complete all modules to become a certified U2Algo trader! Each certificate proves you
            understand the core mechanics behind profitable algorithmic trading.
          </p>
        </aside>

      </main>

      <SiteFooter />
    </div>
  );
}
