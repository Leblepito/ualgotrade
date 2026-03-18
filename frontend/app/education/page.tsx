"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { getXP, getLevelInfo, getLevelProgress, LEVELS } from "@/lib/game-engine";
import { useUser } from "@/hooks/useUser";

/* ------------------------------------------------------------------ */
/*  Age Group Tracks                                                    */
/* ------------------------------------------------------------------ */

const AGE_TRACKS = [
    {
        id: "kids",
        href: "/education/kids",
        emoji: "🦉",
        title: "Explorer Track",
        ageRange: "Ages 7-12",
        mentor: "Grandmaster Owl",
        description:
            "Fun, visual stories with Grandmaster Owl. Discover markets through colourful analogies — Order Blocks are Giant's Footprints, Elliott Waves are the Sea's Breathing.",
        tags: ["Story-based", "Bilingual", "Quizzes", "AI Chat"],
        color: "from-emerald-500/20 to-teal-500/10",
        border: "border-emerald-500/30",
        badge: "bg-emerald-500/20 text-emerald-300",
        cta: "Start Exploring",
        ctaColor: "bg-emerald-500 hover:bg-[#00ff88]",
        plan: "Free",
        modules: ["Market Basics", "Candle Shapes", "What is Risk?"],
    },
    {
        id: "teens",
        href: "/education/school",
        emoji: "📊",
        title: "Trader Track",
        ageRange: "Ages 13-17",
        mentor: "Coach Alpha",
        description:
            "Real concepts, real charts. Coach Alpha teaches SMC foundations, Elliott Wave basics, risk management, and simulated trading — no shortcuts.",
        tags: ["SMC Basics", "Chart Practice", "Risk Management", "Simulations"],
        color: "from-blue-500/20 to-purple-500/10",
        border: "border-blue-500/30",
        badge: "bg-blue-500/20 text-blue-300",
        cta: "Start Training",
        ctaColor: "bg-blue-500 hover:bg-blue-400",
        plan: "Pro",
        modules: ["Market Structure", "Order Blocks", "Elliott Wave 1-5", "Position Sizing"],
    },
    {
        id: "adults",
        href: "/education/school",
        emoji: "⚡",
        title: "Investor Track",
        ageRange: "Ages 18+",
        mentor: "u2Algo Expert",
        description:
            "Advanced SMC + Elliott Wave confluence analysis, backtesting, algorithmic strategies, and AI-generated entry zones. Professional-grade education.",
        tags: ["Advanced SMC", "Elliott Pro", "Confluence Zones", "Algo Bots"],
        color: "from-amber-500/20 to-orange-500/10",
        border: "border-amber-500/30",
        badge: "bg-amber-500/20 text-amber-300",
        cta: "Master Trading",
        ctaColor: "bg-amber-500 hover:bg-[#ffaa00]",
        plan: "Premium",
        modules: ["FVG & Liquidity", "Multi-Degree Elliott", "Algo Strategy Builder", "Confluence Trading"],
    },
];

/* ------------------------------------------------------------------ */
/*  Learning Activities                                                 */
/* ------------------------------------------------------------------ */

const ACTIVITIES = [
    {
        href: "/education/games",
        emoji: "🎮",
        title: "Trading Games",
        description: "Candle Quiz, Entry Sniper, Order Block Hunt, Wave Counter, Risk Roulette",
        badge: "5 Games",
        color: "from-violet-500/20 to-purple-500/10",
        border: "border-violet-500/30",
    },
    {
        href: "/marketplace",
        emoji: "🛒",
        title: "Indicator Store",
        description: "Purchase SMC, Elliott Wave, and confluence indicators for live chart testing",
        badge: "7+ Indicators",
        color: "from-rose-500/20 to-pink-500/10",
        border: "border-rose-500/30",
    },
    {
        href: "/indicators",
        emoji: "📈",
        title: "Live Charts",
        description: "Test purchased indicators on real-time charts with drawing tools and alerts",
        badge: "Real-time",
        color: "from-cyan-500/20 to-blue-500/10",
        border: "border-cyan-500/30",
    },
    {
        href: "/backtest",
        emoji: "🔬",
        title: "Backtesting Lab",
        description: "Test strategies on historical data with detailed performance metrics",
        badge: "Pro+",
        color: "from-teal-500/20 to-green-500/10",
        border: "border-teal-500/30",
    },
];

const stats = [
    { value: "3", label: "Age Tracks", icon: "👥" },
    { value: "50+", label: "Lessons", icon: "📚" },
    { value: "5", label: "Mini-Games", icon: "🎮" },
    { value: "7+", label: "Indicators", icon: "📊" },
    { value: "3", label: "AI Mentors", icon: "🤖" },
    { value: "24/7", label: "AI Analysis", icon: "⚡" },
];

/* ------------------------------------------------------------------ */
/*  Leaderboard types                                                   */
/* ------------------------------------------------------------------ */

interface LeaderboardEntry {
    rank: number;
    displayName: string;
    avatarEmoji: string;
    xpTotal: number;
    level: number;
    streakDays: number;
    ageGroup: string;
}

/* ------------------------------------------------------------------ */
/*  Progress + Leaderboard section                                      */
/* ------------------------------------------------------------------ */

function ProgressLeaderboard() {
    const { isLoggedIn } = useUser();
    const [activeTab, setActiveTab] = useState<"all" | "kids" | "teens" | "adults">("all");
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [loadingLb, setLoadingLb] = useState(false);
    const [xp, setXp] = useState(0);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        setXp(getXP());
    }, []);

    useEffect(() => {
        const fetchLb = async () => {
            setLoadingLb(true);
            try {
                const url = activeTab === "all"
                    ? "/api/education/leaderboard?limit=10"
                    : `/api/education/leaderboard?ageGroup=${activeTab}&limit=10`;
                const res = await fetch(url);
                if (res.ok) {
                    const data = await res.json();
                    setLeaderboard(data);
                }
            } catch {
                /* network error */
            } finally {
                setLoadingLb(false);
            }
        };
        fetchLb();
    }, [activeTab]);

    const levelInfo = getLevelInfo(xp);
    const levelPct = getLevelProgress(xp);
    const nextLevel = LEVELS.find((l) => l.level === levelInfo.level + 1);

    const TABS = [
        { key: "all" as const, label: "All" },
        { key: "kids" as const, label: "Kids" },
        { key: "teens" as const, label: "Teens" },
        { key: "adults" as const, label: "Adults" },
    ];

    return (
        <section className="max-w-6xl mx-auto px-6 pb-16">
            <div className="grid lg:grid-cols-3 gap-6">
                {/* My Progress card */}
                <div className="lg:col-span-1">
                    <h2 className="text-xl font-bold text-slate-200 mb-2">My Progress</h2>
                    <p className="text-sm text-slate-400 mb-4">Your XP and level across all games and lessons.</p>

                    {!mounted || !isLoggedIn ? (
                        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center">
                            <div className="text-3xl mb-3">🎓</div>
                            <p className="text-sm text-slate-400 mb-4">Sign in to track your progress and appear on the leaderboard.</p>
                            <Link
                                href="/auth/login"
                                className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
                            >
                                Sign In →
                            </Link>
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-white/[0.06] bg-gradient-to-br from-slate-900/70 to-slate-800/30 p-6">
                            {/* Level badge */}
                            <div className="flex items-center gap-3 mb-5">
                                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-cyan-500/30 flex items-center justify-center text-2xl">
                                    {levelInfo.level === 1 ? "🌱" : levelInfo.level === 2 ? "📘" : levelInfo.level === 3 ? "⚡" : levelInfo.level === 4 ? "🔥" : "🏆"}
                                </div>
                                <div>
                                    <div className="text-lg font-bold text-white">{levelInfo.title}</div>
                                    <div className="text-xs text-slate-400">Level {levelInfo.level}</div>
                                </div>
                            </div>

                            {/* XP */}
                            <div className="mb-4">
                                <div className="flex justify-between items-center mb-1.5">
                                    <span className="text-sm text-slate-400">XP</span>
                                    <span className="text-sm font-bold text-cyan-300 tabular-nums">{xp.toLocaleString()}</span>
                                </div>
                                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-500 transition-all duration-700"
                                        style={{ width: `${levelPct}%` }}
                                    />
                                </div>
                                {nextLevel && (
                                    <div className="text-[10px] text-slate-600 mt-1">
                                        {(nextLevel.min - xp).toLocaleString()} XP to {nextLevel.title}
                                    </div>
                                )}
                            </div>

                            {/* Stats row */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
                                    <div className="text-lg font-bold text-white tabular-nums">{xp.toLocaleString()}</div>
                                    <div className="text-[10px] text-slate-500">Total XP</div>
                                </div>
                                <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
                                    <div className="text-lg font-bold text-white">Lv. {levelInfo.level}</div>
                                    <div className="text-[10px] text-slate-500">{levelInfo.title}</div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Leaderboard */}
                <div className="lg:col-span-2">
                    <div className="flex items-center justify-between mb-2">
                        <h2 className="text-xl font-bold text-slate-200">Top Traders</h2>
                    </div>
                    <p className="text-sm text-slate-400 mb-4">Global XP leaderboard across all education tracks.</p>

                    {/* Tabs */}
                    <div className="flex gap-1.5 mb-4">
                        {TABS.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    activeTab === tab.key
                                        ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                                        : "bg-white/[0.02] text-slate-400 border border-white/[0.06] hover:text-white"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
                        {loadingLb ? (
                            <div className="py-10 text-center text-slate-500 text-sm">Loading leaderboard...</div>
                        ) : leaderboard.length === 0 ? (
                            <div className="py-10 text-center">
                                <div className="text-3xl mb-2">🏆</div>
                                <p className="text-sm text-slate-500">No traders on the board yet.<br />Be the first to earn XP!</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-white/[0.04]">
                                {leaderboard.map((entry, i) => (
                                    <div
                                        key={i}
                                        className={`flex items-center gap-3 px-4 py-3 ${i < 3 ? "bg-gradient-to-r" : ""} ${
                                            i === 0 ? "from-amber-500/5 to-transparent" :
                                            i === 1 ? "from-slate-400/5 to-transparent" :
                                            i === 2 ? "from-amber-700/5 to-transparent" : ""
                                        }`}
                                    >
                                        {/* Rank */}
                                        <div className="w-7 text-center shrink-0">
                                            {i === 0 ? <span className="text-amber-400 text-base">🥇</span> :
                                             i === 1 ? <span className="text-slate-300 text-base">🥈</span> :
                                             i === 2 ? <span className="text-amber-600 text-base">🥉</span> :
                                             <span className="text-xs font-bold text-slate-600">#{entry.rank}</span>}
                                        </div>

                                        {/* Avatar */}
                                        <div className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-base shrink-0">
                                            {entry.avatarEmoji}
                                        </div>

                                        {/* Name + group */}
                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm font-semibold text-white truncate">{entry.displayName}</div>
                                            <div className="text-[10px] text-slate-500 capitalize">{entry.ageGroup} · Lv.{entry.level}</div>
                                        </div>

                                        {/* Streak */}
                                        {entry.streakDays > 0 && (
                                            <div className="text-xs text-orange-400 font-medium shrink-0">
                                                🔥{entry.streakDays}
                                            </div>
                                        )}

                                        {/* XP */}
                                        <div className="text-sm font-bold text-cyan-300 tabular-nums shrink-0">
                                            {entry.xpTotal.toLocaleString()} XP
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

export default function EducationPage() {
    return (
        <main className="min-h-screen bg-slate-950 text-white">
            <Navbar />
            {/* Hero */}
            <section className="relative overflow-hidden border-b border-white/[0.06]">
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-900/20 via-slate-950 to-violet-900/20 pointer-events-none" />
                <div className="relative max-w-6xl mx-auto px-6 py-20 text-center">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[#00f0ff] text-xs font-semibold mb-6">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
                        U2Algo Education Hub
                    </div>
                    <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-4">
                        Learn Trading,{" "}
                        <span className="bg-gradient-to-r from-cyan-400 to-violet-400 bg-clip-text text-transparent">
                            Not Gambling.
                        </span>
                    </h1>
                    <p className="text-slate-400 text-lg max-w-2xl mx-auto">
                        Age-appropriate education powered by AI mentors. Master Smart Money Concepts
                        and Elliott Wave Theory — from kids to professionals.
                    </p>

                    {/* Stats row */}
                    <div className="mt-10 grid grid-cols-3 sm:grid-cols-6 gap-3 max-w-2xl mx-auto">
                        {stats.map((s) => (
                            <div key={s.label} className="bg-white/[0.02] border border-white/[0.06] rounded-xl py-3 px-2">
                                <div className="text-lg mb-0.5">{s.icon}</div>
                                <div className="text-xl font-bold text-white">{s.value}</div>
                                <div className="text-[10px] text-slate-400">{s.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Age Group Tracks */}
            <section className="max-w-6xl mx-auto px-6 py-16">
                <h2 className="text-xl font-bold text-slate-200 mb-2">Choose Your Track</h2>
                <p className="text-sm text-slate-400 mb-8">
                    Each track is designed for a specific age group with appropriate content, difficulty, and AI mentor.
                </p>
                <div className="grid sm:grid-cols-3 gap-6">
                    {AGE_TRACKS.map((t) => (
                        <Link
                            key={t.id}
                            href={t.href}
                            className={`group relative flex flex-col rounded-2xl border ${t.border} bg-gradient-to-br ${t.color} p-6 hover:scale-[1.02] transition-transform duration-200`}
                        >
                            <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-white/[0.02]" />

                            <div className="flex items-center justify-between mb-4">
                                <span className="text-4xl">{t.emoji}</span>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${t.badge}`}>
                                    {t.plan}
                                </span>
                            </div>

                            <h3 className="text-lg font-bold text-white mb-1">{t.title}</h3>
                            <div className="text-xs text-slate-400 mb-1">{t.ageRange} &middot; Mentor: {t.mentor}</div>

                            <p className="text-sm text-slate-400 leading-relaxed flex-1 mb-4">
                                {t.description}
                            </p>

                            {/* Modules preview */}
                            <div className="space-y-1 mb-4">
                                {t.modules.map((mod, i) => (
                                    <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                                        <span className="text-[#00f0ff]/70">{i + 1}.</span>
                                        {mod}
                                    </div>
                                ))}
                            </div>

                            {/* Tags */}
                            <div className="flex flex-wrap gap-1.5 mb-5">
                                {t.tags.map((tag) => (
                                    <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-white/[0.02] border border-white/[0.06] text-slate-300">
                                        {tag}
                                    </span>
                                ))}
                            </div>

                            <span className={`inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-white rounded-xl py-2.5 px-4 transition-colors ${t.ctaColor}`}>
                                {t.cta}
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                            </span>
                        </Link>
                    ))}
                </div>
            </section>

            {/* Activities Grid */}
            <section className="max-w-6xl mx-auto px-6 pb-16">
                <h2 className="text-xl font-bold text-slate-200 mb-2">Tools & Activities</h2>
                <p className="text-sm text-slate-400 mb-8">
                    Practice with games, purchase indicators, test on live charts, and backtest strategies.
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {ACTIVITIES.map((a) => (
                        <Link
                            key={a.href}
                            href={a.href}
                            className={`group flex flex-col rounded-2xl border ${a.border} bg-gradient-to-br ${a.color} p-5 hover:scale-[1.02] transition-transform duration-200`}
                        >
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-3xl">{a.emoji}</span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.04] text-slate-300 font-medium">
                                    {a.badge}
                                </span>
                            </div>
                            <h3 className="text-sm font-bold text-white mb-1">{a.title}</h3>
                            <p className="text-xs text-slate-400 flex-1">{a.description}</p>
                        </Link>
                    ))}
                </div>
            </section>

            {/* Progress & Leaderboard */}
            <ProgressLeaderboard />

            {/* Membership CTA */}
            <section className="border-t border-white/[0.06] bg-gradient-to-b from-transparent to-slate-900/50">
                <div className="max-w-6xl mx-auto px-6 py-14">
                    <div className="rounded-2xl border border-[#00f0ff]/20 bg-gradient-to-r from-cyan-500/10 to-violet-500/10 p-8 text-center">
                        <h3 className="text-xl font-bold text-white mb-3">
                            Unlock Your Full Trading Potential
                        </h3>
                        <p className="text-sm text-slate-400 max-w-xl mx-auto mb-6">
                            Free members get basic lessons and S/R indicator. Upgrade to Pro or Premium
                            to unlock advanced SMC & Elliott Wave content, indicators, bots, and AI analysis.
                        </p>
                        <div className="flex items-center justify-center gap-4 flex-wrap">
                            <Link
                                href="/pricing"
                                className="rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500 transition-colors"
                            >
                                View Plans & Pricing
                            </Link>
                            <Link
                                href="/marketplace"
                                className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-6 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/[0.04] transition-colors"
                            >
                                Browse Marketplace
                            </Link>
                        </div>
                    </div>
                </div>
            </section>
        </main>
    );
}
