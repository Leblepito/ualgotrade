// Module completion tracking + certificate generation
// All data persisted in localStorage (no backend dependency)

export interface ModuleProgress {
  moduleId: string;
  moduleName: string;
  lessonsCompleted: number;
  totalLessons: number;
  quizScore: number;      // 0-100 percentage
  quizTotal: number;      // total questions
  completedAt?: string;   // ISO date string
  certificateEarned: boolean;
}

export interface Certificate {
  id: string;             // unique ID (moduleId + date)
  studentName: string;
  moduleName: string;
  moduleId: string;
  score: number;          // quiz percentage
  earnedAt: string;       // ISO date
  level: "beginner" | "intermediate" | "advanced";
}

// Storage keys
const PROGRESS_KEY = "u2algo_school_progress";
const CERTS_KEY = "u2algo_school_certificates";

// Module registry — all available modules with metadata
export const MODULE_REGISTRY: Record<
  string,
  { name: string; totalLessons: number; level: Certificate["level"]; color: string }
> = {
  "bot-how-it-works":   { name: "How the Bot Works",          totalLessons: 5, level: "intermediate", color: "cyan" },
  "risk-management":    { name: "Risk Management",             totalLessons: 3, level: "intermediate", color: "yellow" },
  "portfolio-theory":   { name: "Portfolio Theory",            totalLessons: 3, level: "advanced",     color: "purple" },
  "macd-mastery":       { name: "MACD Mastery",                totalLessons: 4, level: "intermediate", color: "emerald" },
  "multi-timeframe":    { name: "Multi-Timeframe Analysis",    totalLessons: 4, level: "intermediate", color: "blue" },
  "trading-psychology": { name: "Trading Psychology",          totalLessons: 4, level: "intermediate", color: "amber" },
  "advanced-strategies":{ name: "Advanced Strategies",         totalLessons: 4, level: "advanced",     color: "rose" },
};

// Helper: SSR-safe localStorage guard
function isClient(): boolean {
  return typeof window !== "undefined";
}

// ── Progress ─────────────────────────────────────────────────────────────────

export function getAllProgress(): ModuleProgress[] {
  if (!isClient()) return [];
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as ModuleProgress[]) : [];
  } catch {
    return [];
  }
}

export function getModuleProgress(moduleId: string): ModuleProgress | null {
  return getAllProgress().find((p) => p.moduleId === moduleId) ?? null;
}

function saveAllProgress(list: ModuleProgress[]): void {
  if (!isClient()) return;
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(list));
}

export function updateLessonProgress(moduleId: string, lessonsCompleted: number): void {
  const meta = MODULE_REGISTRY[moduleId];
  if (!meta) return;

  const list = getAllProgress();
  const idx = list.findIndex((p) => p.moduleId === moduleId);
  const base: ModuleProgress = idx >= 0
    ? list[idx]
    : {
        moduleId,
        moduleName: meta.name,
        lessonsCompleted: 0,
        totalLessons: meta.totalLessons,
        quizScore: 0,
        quizTotal: 0,
        certificateEarned: false,
      };

  const updated: ModuleProgress = {
    ...base,
    lessonsCompleted: Math.min(lessonsCompleted, meta.totalLessons),
    totalLessons: meta.totalLessons,
    moduleName: meta.name,
  };

  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.push(updated);
  }
  saveAllProgress(list);
}

// Record quiz completion — returns true if certificate was newly earned
export function recordQuizCompletion(
  moduleId: string,
  score: number,
  total: number,
  studentName?: string,
): boolean {
  const meta = MODULE_REGISTRY[moduleId];
  if (!meta) return false;

  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  const list = getAllProgress();
  const idx = list.findIndex((p) => p.moduleId === moduleId);

  const base: ModuleProgress = idx >= 0
    ? list[idx]
    : {
        moduleId,
        moduleName: meta.name,
        lessonsCompleted: meta.totalLessons, // assume complete if quiz attempted
        totalLessons: meta.totalLessons,
        quizScore: 0,
        quizTotal: 0,
        certificateEarned: false,
      };

  const allLessonsComplete = base.lessonsCompleted >= meta.totalLessons;
  const passed = percentage >= 70;
  const alreadyEarned = base.certificateEarned;
  const newlyEarned = passed && allLessonsComplete && !alreadyEarned;

  const updated: ModuleProgress = {
    ...base,
    quizScore: percentage,
    quizTotal: total,
    certificateEarned: alreadyEarned || newlyEarned,
    completedAt: (alreadyEarned || newlyEarned) ? (base.completedAt ?? new Date().toISOString()) : undefined,
  };

  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.push(updated);
  }
  saveAllProgress(list);

  if (newlyEarned) {
    generateCertificate(moduleId, studentName ?? "U2Algo Student", percentage);
    return true;
  }
  return false;
}

// ── Certificates ─────────────────────────────────────────────────────────────

export function getCertificates(): Certificate[] {
  if (!isClient()) return [];
  try {
    const raw = localStorage.getItem(CERTS_KEY);
    return raw ? (JSON.parse(raw) as Certificate[]) : [];
  } catch {
    return [];
  }
}

function generateCertificate(
  moduleId: string,
  studentName: string,
  score: number,
): Certificate {
  const meta = MODULE_REGISTRY[moduleId];
  const now = new Date().toISOString();
  const cert: Certificate = {
    id: `${moduleId}-${Date.now()}`,
    studentName,
    moduleName: meta?.name ?? moduleId,
    moduleId,
    score,
    earnedAt: now,
    level: meta?.level ?? "intermediate",
  };

  if (!isClient()) return cert;
  try {
    const existing = getCertificates();
    // Prevent duplicate certs for the same module
    const deduped = existing.filter((c) => c.moduleId !== moduleId);
    deduped.push(cert);
    localStorage.setItem(CERTS_KEY, JSON.stringify(deduped));
  } catch {
    // localStorage full — fail silently
  }
  return cert;
}

// ── Aggregated stats ─────────────────────────────────────────────────────────

export function getCompletionStats(): {
  total: number;
  completed: number;
  percentage: number;
  totalCerts: number;
} {
  const total = Object.keys(MODULE_REGISTRY).length;
  const progress = getAllProgress();
  const completed = progress.filter((p) => p.certificateEarned).length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  const totalCerts = getCertificates().length;
  return { total, completed, percentage, totalCerts };
}

// ── Sharing ──────────────────────────────────────────────────────────────────

export function getCertificateShareText(cert: Certificate): string {
  return `I earned the "${cert.moduleName}" certificate on U2Algo School with a ${cert.score}% score! #u2algo #trading #education`;
}
