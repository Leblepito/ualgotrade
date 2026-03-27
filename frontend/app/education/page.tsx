"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { getXP, getLevelInfo, getLevelProgress, LEVELS } from "@/lib/game-engine";
import { useUser } from "@/hooks/useUser";
import { Bird, BarChart3, Zap, Gamepad2, ShoppingBag, TrendingUp, FlaskConical, GraduationCap, Trophy, Scale, Dice5, Waves, Briefcase, Target, Coins, Bot, Users, BookOpen, Flame, Sprout, BookText, Layers } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Age Group Tracks                                                    */
/* ------------------------------------------------------------------ */

const AGE_TRACKS = [
    {
        id: "kids",
        href: "/education/kids",
        trackIcon: "kids",
        title: "Explorer Track",
        ageRange: "Ages 7-12",
        mentor: "Grandmaster Owl",
        description:
            "Fun, visual stories with Grandmaster Owl. Discover markets through colourful analogies — Order Blocks are Giant's Footprints, Elliott Waves are the Sea's Breathing.",
        tags: ["Story-based", "Bilingual", "Quizzes", "AI Chat"],
        color: "from-emerald-500/20 to-teal-500/10",
        border: "border-emerald-500/30",
        badge: "bg-emerald-500/20 text-emerald-300",
        badgeHover: "group-hover:bg-emerald-500/30",
        cta: "Start Exploring",
        ctaColor: "bg-emerald-500 hover:bg-[#00ff88] hover:shadow-emerald-400/30",
        plan: "Free",
        planColor: "text-emerald-400",
        progress: 0,
        modules: [
            { name: "Market Basics", done: false },
            { name: "Candle Shapes", done: false },
            { name: "What is Risk?", done: false },
        ],
        glowColor: "shadow-emerald-500/10",
    },
    {
        id: "teens",
        href: "/education/school",
        trackIcon: "teens",
        title: "Trader Track",
        ageRange: "Ages 13-17",
        mentor: "Coach Alpha",
        description:
            "Real concepts, real charts. Coach Alpha teaches SMC foundations, Elliott Wave basics, risk management, and simulated trading — no shortcuts.",
        tags: ["SMC Basics", "Chart Practice", "Risk Management", "Simulations"],
        color: "from-blue-500/20 to-purple-500/10",
        border: "border-blue-500/30",
        badge: "bg-blue-500/20 text-blue-300",
        badgeHover: "group-hover:bg-blue-500/30",
        cta: "Start Training",
        ctaColor: "bg-blue-500 hover:bg-blue-400 hover:shadow-blue-400/30",
        plan: "Pro",
        planColor: "text-blue-400",
        progress: 0,
        modules: [
            { name: "Market Structure", done: false },
            { name: "Order Blocks", done: false },
            { name: "Elliott Wave 1-5", done: false },
            { name: "Position Sizing", done: false },
        ],
        glowColor: "shadow-blue-500/10",
    },
    {
        id: "adults",
        href: "/education/school",
        trackIcon: "adults",
        title: "Investor Track",
        ageRange: "Ages 18+",
        mentor: "u2Algo Expert",
        description:
            "Advanced SMC + Elliott Wave confluence analysis, backtesting, algorithmic strategies, and AI-generated entry zones. Professional-grade education.",
        tags: ["Advanced SMC", "Elliott Pro", "Confluence Zones", "Algo Bots"],
        color: "from-amber-500/20 to-orange-500/10",
        border: "border-amber-500/30",
        badge: "bg-amber-500/20 text-amber-300",
        badgeHover: "group-hover:bg-amber-500/30",
        cta: "Master Trading",
        ctaColor: "bg-amber-500 hover:bg-[#ffaa00] hover:shadow-amber-400/30",
        plan: "Premium",
        planColor: "text-amber-400",
        progress: 0,
        modules: [
            { name: "FVG & Liquidity", done: false },
            { name: "Multi-Degree Elliott", done: false },
            { name: "Algo Strategy Builder", done: false },
            { name: "Confluence Trading", done: false },
        ],
        glowColor: "shadow-amber-500/10",
    },
];

const DIFFICULTIES = [
    { key: "beginner", label: "Beginner", color: "text-emerald-400", border: "border-emerald-500/40", bg: "bg-emerald-500/10" },
    { key: "intermediate", label: "Intermediate", color: "text-blue-400", border: "border-blue-500/40", bg: "bg-blue-500/10" },
    { key: "advanced", label: "Advanced", color: "text-amber-400", border: "border-amber-500/40", bg: "bg-amber-500/10" },
] as const;

/* ------------------------------------------------------------------ */
/*  Learning Activities                                                 */
/* ------------------------------------------------------------------ */

const ACTIVITIES = [
    {
        href: "/education/games",
        actIcon: "games",
        title: "Trading Games",
        description: "Candle Quiz, Entry Sniper, Order Block Hunt, Wave Counter, Risk Roulette",
        badge: "7 Games",
        color: "from-violet-500/20 to-purple-500/10",
        border: "border-violet-500/30",
        hoverBorder: "hover:border-violet-400/50",
        glow: "hover:shadow-violet-500/10",
    },
    {
        href: "/marketplace",
        actIcon: "store",
        title: "Indicator Store",
        description: "Purchase SMC, Elliott Wave, and confluence indicators for live chart testing",
        badge: "7+ Indicators",
        color: "from-rose-500/20 to-pink-500/10",
        border: "border-rose-500/30",
        hoverBorder: "hover:border-rose-400/50",
        glow: "hover:shadow-rose-500/10",
    },
    {
        href: "/indicators",
        actIcon: "charts",
        title: "Live Charts",
        description: "Test purchased indicators on real-time charts with drawing tools and alerts",
        badge: "Real-time",
        color: "from-cyan-500/20 to-blue-500/10",
        border: "border-cyan-500/30",
        hoverBorder: "hover:border-cyan-400/50",
        glow: "hover:shadow-cyan-500/10",
    },
    {
        href: "/backtest",
        actIcon: "backtest",
        title: "Backtesting Lab",
        description: "Test strategies on historical data with detailed performance metrics",
        badge: "Pro+",
        color: "from-teal-500/20 to-green-500/10",
        border: "border-teal-500/30",
        hoverBorder: "hover:border-teal-400/50",
        glow: "hover:shadow-teal-500/10",
    },
];

const STAT_ICONS: Record<string, React.ReactNode> = {
    "Age Tracks": <Users className="w-4 h-4 text-cyan-400" strokeWidth={1.5} />,
    "Lessons": <BookOpen className="w-4 h-4 text-blue-400" strokeWidth={1.5} />,
    "Mini-Games": <Gamepad2 className="w-4 h-4 text-violet-400" strokeWidth={1.5} />,
    "Indicators": <BarChart3 className="w-4 h-4 text-emerald-400" strokeWidth={1.5} />,
    "AI Mentors": <Bot className="w-4 h-4 text-amber-400" strokeWidth={1.5} />,
    "AI Analysis": <Zap className="w-4 h-4 text-rose-400" strokeWidth={1.5} />,
};

const stats = [
    { value: "3", label: "Age Tracks" },
    { value: "50+", label: "Lessons" },
    { value: "7", label: "Mini-Games" },
    { value: "7+", label: "Indicators" },
    { value: "3", label: "AI Mentors" },
    { value: "24/7", label: "AI Analysis" },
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
/*  Continue Where You Left Off                                          */
/* ------------------------------------------------------------------ */

function ContinueSection({ xp }: { xp: number }) {
    const levelInfo = getLevelInfo(xp);
    const levelPct = getLevelProgress(xp);
    const nextLevel = LEVELS.find((l) => l.level === levelInfo.level + 1);

    const recentGames = [
        { name: "Block Master", href: "/education/games/block-master", gIcon: "blocks", lastScore: "Round 4" },
        { name: "Bollinger Storm", href: "/education/games/bollinger-storm", gIcon: "storm", lastScore: "Score 300" },
        { name: "Market Pac-Man", href: "/education/games/market-pacman", gIcon: "pacman", lastScore: "Best: 1240" },
    ];

    if (xp === 0) return null;

    return (
        <section className="max-w-6xl mx-auto px-6 pb-8">
            <div className="rounded-xl border border-[var(--u2-edu-accent)]/20 bg-gradient-to-r from-[var(--u2-edu-accent)]/5 via-card to-[var(--u2-edu-warm)]/5 p-6">
                <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center">
                    {/* XP Progress */}
                    <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--u2-edu-accent)]/20 to-[var(--u2-edu-warm)]/20 border border-[var(--u2-edu-accent)]/30 flex items-center justify-center text-xl">
                                {levelInfo.level <= 1 ? <Sprout className="w-5 h-5 text-[var(--u2-edu-success)]" strokeWidth={1.5} /> : levelInfo.level === 2 ? <BookText className="w-5 h-5 text-blue-400" strokeWidth={1.5} /> : levelInfo.level === 3 ? <Zap className="w-5 h-5 text-[var(--u2-edu-warm)]" strokeWidth={1.5} /> : levelInfo.level === 4 ? <Flame className="w-5 h-5 text-orange-400" strokeWidth={1.5} /> : <Trophy className="w-5 h-5 text-yellow-400" strokeWidth={1.5} />}
                            </div>
                            <div>
                                <div className="text-base font-bold text-white">Continue Your Journey</div>
                                <div className="text-xs text-slate-400">{levelInfo.title} — Level {levelInfo.level}</div>
                            </div>
                        </div>
                        <div className="flex justify-between items-center mb-1.5 text-xs">
                            <span className="text-slate-400">XP Progress</span>
                            <span className="font-bold text-[var(--u2-edu-accent)] tabular-nums">{xp.toLocaleString()} XP</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden mb-1">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-[var(--u2-edu-accent)] to-[var(--u2-edu-warm)] transition-all duration-700"
                                style={{ width: `${levelPct}%` }}
                            />
                        </div>
                        {nextLevel && (
                            <div className="text-[10px] text-slate-400">
                                {(nextLevel.min - xp).toLocaleString()} XP to unlock {nextLevel.title}
                            </div>
                        )}
                    </div>

                    {/* Quick Resume Cards */}
                    <div className="flex gap-2 flex-wrap">
                        {recentGames.map((g) => (
                            <Link
                                key={g.href}
                                href={g.href}
                                className="flex flex-col items-center gap-1.5 rounded-xl border border-white/[0.08] bg-card hover:bg-white/[0.05] hover:border-[var(--u2-edu-accent)]/30 transition-all duration-300 px-4 py-3 group"
                            >
                                <div className="group-hover:scale-110 transition-transform">
                                  {g.gIcon === "blocks" ? <Layers className="w-5 h-5 text-cyan-400" strokeWidth={1.5} /> :
                                   g.gIcon === "storm" ? <Zap className="w-5 h-5 text-amber-400" strokeWidth={1.5} /> :
                                   <Target className="w-5 h-5 text-yellow-400" strokeWidth={1.5} />}
                                </div>
                                <span className="text-[10px] font-semibold text-slate-300 whitespace-nowrap">{g.name}</span>
                                <span className="text-[10px] text-slate-400">{g.lastScore}</span>
                            </Link>
                        ))}
                        <Link
                            href="/education/games"
                            className="flex flex-col items-center gap-1.5 rounded-xl border border-[var(--u2-edu-accent)]/20 bg-[var(--u2-edu-accent)]/5 hover:bg-[var(--u2-edu-accent)]/10 hover:border-[var(--u2-edu-accent)]/40 transition-all duration-300 px-4 py-3 group"
                        >
                            <div className="group-hover:scale-110 transition-transform"><Gamepad2 className="w-5 h-5 text-violet-400" strokeWidth={1.5} /></div>
                            <span className="text-[10px] font-semibold text-violet-300 whitespace-nowrap">All Games</span>
                            <span className="text-[10px] text-slate-400">7 total</span>
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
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

    const levelIcon = levelInfo.level <= 1 ? <Sprout className="w-6 h-6 text-emerald-400" strokeWidth={1.5} /> : levelInfo.level === 2 ? <BookText className="w-6 h-6 text-blue-400" strokeWidth={1.5} /> : levelInfo.level === 3 ? <Zap className="w-6 h-6 text-amber-400" strokeWidth={1.5} /> : levelInfo.level === 4 ? <Flame className="w-6 h-6 text-orange-400" strokeWidth={1.5} /> : <Trophy className="w-6 h-6 text-yellow-400" strokeWidth={1.5} />;

    return (
        <section className="max-w-6xl mx-auto px-6 pb-16">
            <div className="grid lg:grid-cols-3 gap-6">
                {/* My Progress card */}
                <div className="lg:col-span-1">
                    <h2 className="font-display text-2xl font-bold text-white mb-2">My Progress</h2>
                    <p className="text-sm text-slate-400 mb-4">Your XP and level across all games and lessons.</p>

                    {!mounted || !isLoggedIn ? (
                        <div className="rounded-xl border border-white/[0.08] bg-card p-6 text-center">
                            <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[var(--u2-edu-accent)]/10 to-[var(--u2-edu-warm)]/10 border border-[var(--u2-edu-accent)]/20 flex items-center justify-center text-3xl mx-auto mb-3">
                                <GraduationCap className="w-8 h-8 text-[var(--u2-edu-accent)]" strokeWidth={1.5} />
                            </div>
                            <p className="text-sm text-slate-400 mb-4">Sign in to track your progress and appear on the leaderboard.</p>
                            <Link
                                href="/auth/login"
                                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--u2-edu-accent)] hover:text-[var(--u2-edu-accent)]/80 transition-colors"
                            >
                                Sign In →
                            </Link>
                        </div>
                    ) : (
                        <div className="rounded-xl border border-[var(--u2-edu-accent)]/20 bg-gradient-to-br from-card to-[var(--u2-edu-accent)]/5 p-6 shadow-lg shadow-[var(--u2-edu-accent)]/5">
                            {/* Level badge */}
                            <div className="flex items-center gap-3 mb-5">
                                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[var(--u2-edu-accent)]/20 to-[var(--u2-edu-warm)]/20 border border-[var(--u2-edu-accent)]/30 flex items-center justify-center text-2xl shadow-lg shadow-[var(--u2-edu-accent)]/10">
                                    {levelIcon}
                                </div>
                                <div>
                                    <div className="text-lg font-bold text-white">{levelInfo.title}</div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-xs text-slate-400">Level {levelInfo.level}</span>
                                        <span className="w-1 h-1 rounded-full bg-slate-600" />
                                        <span className="text-xs font-bold text-[var(--u2-edu-accent)]">{xp.toLocaleString()} XP</span>
                                    </div>
                                </div>
                            </div>

                            {/* XP Progress Bar */}
                            <div className="mb-5">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs text-slate-400 font-medium">Level Progress</span>
                                    <span className="text-xs font-bold text-[var(--u2-edu-accent)]">{levelPct}%</span>
                                </div>
                                <div className="h-3 rounded-full bg-white/[0.06] overflow-hidden relative">
                                    <div
                                        className="h-full rounded-full bg-gradient-to-r from-[var(--u2-edu-accent)] to-[var(--u2-edu-warm)] transition-all duration-700 shadow-lg shadow-[var(--u2-edu-accent)]/30"
                                        style={{ width: `${levelPct}%` }}
                                    />
                                    {/* Glow pulse on the tip */}
                                    <div
                                        className="absolute top-0 h-full w-2 rounded-full bg-white/30 blur-sm transition-all duration-700"
                                        style={{ left: `calc(${levelPct}% - 4px)` }}
                                    />
                                </div>
                                {nextLevel && (
                                    <div className="text-[10px] text-slate-400 mt-1.5">
                                        {(nextLevel.min - xp).toLocaleString()} XP to {nextLevel.title}
                                    </div>
                                )}
                            </div>

                            {/* Stats row */}
                            <div className="grid grid-cols-2 gap-3 mb-4">
                                <div className="rounded-xl bg-card border border-white/[0.08] p-3 text-center hover:bg-white/[0.05] transition-colors duration-300">
                                    <div className="text-lg font-bold text-white tabular-nums">{xp.toLocaleString()}</div>
                                    <div className="text-[10px] text-slate-500">Total XP</div>
                                </div>
                                <div className="rounded-xl bg-card border border-white/[0.08] p-3 text-center hover:bg-white/[0.05] transition-colors duration-300">
                                    <div className="text-lg font-bold text-white">Lv. {levelInfo.level}</div>
                                    <div className="text-[10px] text-slate-500">{levelInfo.title}</div>
                                </div>
                            </div>

                            {/* Level milestones */}
                            <div className="space-y-1.5">
                                {LEVELS.filter(l => l.level <= 5).map((l) => (
                                    <div key={l.level} className="flex items-center gap-2">
                                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${
                                            xp >= l.min
                                                ? "bg-[var(--u2-edu-accent)] text-white"
                                                : "bg-white/[0.04] border border-white/[0.06] text-slate-400"
                                        }`}>
                                            {xp >= l.min ? "✓" : l.level}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className={`text-[10px] font-semibold truncate ${xp >= l.min ? "text-slate-300" : "text-slate-400"}`}>
                                                {l.title}
                                            </div>
                                        </div>
                                        <div className={`text-[10px] tabular-nums shrink-0 ${xp >= l.min ? "text-[var(--u2-edu-accent)]" : "text-slate-500"}`}>
                                            {l.min === 0 ? "Start" : l.min.toLocaleString()}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Leaderboard */}
                <div className="lg:col-span-2">
                    <div className="flex items-center justify-between mb-2">
                        <h2 className="font-display text-2xl font-bold text-white">Top Traders</h2>
                        <span className="text-xs text-slate-500">Live Rankings</span>
                    </div>
                    <p className="text-sm text-slate-400 mb-4">Global XP leaderboard across all education tracks.</p>

                    {/* Tabs */}
                    <div className="flex gap-1.5 mb-4">
                        {TABS.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                    activeTab === tab.key
                                        ? "bg-[var(--u2-edu-accent)]/20 text-[var(--u2-edu-accent)] border border-[var(--u2-edu-accent)]/30 shadow-lg shadow-[var(--u2-edu-accent)]/10"
                                        : "bg-white/[0.02] text-slate-400 border border-white/[0.06] hover:text-white hover:bg-white/[0.04]"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-card overflow-hidden">
                        {loadingLb ? (
                            <div className="py-10 text-center">
                                <div className="inline-flex gap-1 items-center">
                                    <span className="w-2 h-2 rounded-full bg-[var(--u2-edu-accent)] animate-bounce" style={{ animationDelay: "0ms" }} />
                                    <span className="w-2 h-2 rounded-full bg-[var(--u2-edu-accent)] animate-bounce" style={{ animationDelay: "150ms" }} />
                                    <span className="w-2 h-2 rounded-full bg-[var(--u2-edu-accent)] animate-bounce" style={{ animationDelay: "300ms" }} />
                                </div>
                                <p className="text-slate-500 text-sm mt-2">Loading leaderboard...</p>
                            </div>
                        ) : leaderboard.length === 0 ? (
                            <div className="py-12 text-center">
                                <div className="mb-3 flex justify-center"><Trophy className="w-8 h-8 text-slate-400" strokeWidth={1.5} /></div>
                                <p className="text-sm text-slate-500">No traders on the board yet.</p>
                                <p className="text-xs text-slate-400 mt-1">Be the first to earn XP!</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-white/[0.04]">
                                {leaderboard.map((entry, i) => (
                                    <div
                                        key={i}
                                        className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.02] ${
                                            i === 0 ? "bg-gradient-to-r from-amber-500/5 to-transparent" :
                                            i === 1 ? "bg-gradient-to-r from-slate-400/5 to-transparent" :
                                            i === 2 ? "bg-gradient-to-r from-amber-700/5 to-transparent" : ""
                                        }`}
                                    >
                                        {/* Rank */}
                                        <div className="w-7 text-center shrink-0">
                                            {i === 0 ? <Trophy className="w-4 h-4 text-yellow-400 mx-auto" strokeWidth={1.5} /> :
                                             i === 1 ? <Trophy className="w-4 h-4 text-slate-300 mx-auto" strokeWidth={1.5} /> :
                                             i === 2 ? <Trophy className="w-4 h-4 text-amber-600 mx-auto" strokeWidth={1.5} /> :
                                             <span className="text-xs font-bold text-slate-400">#{entry.rank}</span>}
                                        </div>

                                        {/* Avatar */}
                                        <div className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-base shrink-0">
                                            {entry.avatarEmoji}
                                        </div>

                                        {/* Name + group */}
                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm font-semibold text-white truncate">{entry.displayName}</div>
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-[10px] text-slate-500 capitalize">{entry.ageGroup}</span>
                                                <span className="w-0.5 h-0.5 rounded-full bg-slate-600" />
                                                <span className="text-[10px] text-slate-500">Lv.{entry.level}</span>
                                            </div>
                                        </div>

                                        {/* Streak */}
                                        {entry.streakDays > 0 && (
                                            <div className="text-xs text-orange-400 font-medium shrink-0">
                                                <Flame className="w-3 h-3 inline" strokeWidth={2} />{entry.streakDays}
                                            </div>
                                        )}

                                        {/* XP */}
                                        <div className="text-right shrink-0">
                                            <div className="text-sm font-bold text-[var(--u2-edu-accent)] tabular-nums">
                                                {entry.xpTotal.toLocaleString()}
                                            </div>
                                            <div className="text-[10px] text-slate-400">XP</div>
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

/* ------------------------------------------------------------------ */
/*  Track Selection Difficulty Filter                                    */
/* ------------------------------------------------------------------ */

export default function EducationPage() {
    const [activeDifficulty, setActiveDifficulty] = useState<"beginner" | "intermediate" | "advanced" | "all">("all");
    const [xp, setXp] = useState(0);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
        setXp(getXP());
    }, []);

    const difficultyToTrack: Record<string, string> = {
        beginner: "kids",
        intermediate: "teens",
        advanced: "adults",
    };

    const filteredTracks = activeDifficulty === "all"
        ? AGE_TRACKS
        : AGE_TRACKS.filter(t => t.id === difficultyToTrack[activeDifficulty]);

    return (
        <main className="min-h-screen bg-background text-white">
            <Navbar />

            {/* Hero — Warm Education Gradient */}
            <section className="relative overflow-hidden border-b border-white/[0.06]">
                <div className="absolute inset-0 bg-gradient-to-br from-[var(--u2-edu-accent)]/15 via-background to-[var(--u2-edu-warm)]/10 pointer-events-none" />
                {/* Soft radial glow */}
                <div className="absolute inset-0 pointer-events-none" style={{
                    background: "radial-gradient(ellipse at 30% 20%, rgba(124,58,237,0.12) 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, rgba(245,158,11,0.08) 0%, transparent 50%)"
                }} />
                <div className="relative max-w-6xl mx-auto px-6 py-20 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--u2-edu-accent)]/10 border border-[var(--u2-edu-accent)]/25 text-[var(--u2-edu-accent)] text-xs font-semibold mb-6">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--u2-edu-accent)] animate-pulse" />
                        U2Algo Education Hub
                    </div>
                    <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight mb-4">
                        Learn Trading,{" "}
                        <span className="bg-gradient-to-r from-[var(--u2-edu-accent)] to-[var(--u2-edu-warm)] bg-clip-text text-transparent">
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
                            <div key={s.label} className="bg-card border border-white/[0.08] rounded-xl py-3 px-2 hover:bg-white/[0.05] hover:border-[var(--u2-edu-accent)]/20 transition-all duration-300 group">
                                <div className="mb-1.5">{STAT_ICONS[s.label]}</div>
                                <div className="text-xl font-bold text-white">{s.value}</div>
                                <div className="text-[10px] text-slate-400">{s.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Continue Where You Left Off — only shown when user has XP */}
            {mounted && xp > 0 && <ContinueSection xp={xp} />}

            {/* Track Selection with Difficulty Filter */}
            <section className="max-w-6xl mx-auto px-6 py-16">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div>
                        <h2 className="font-display text-2xl font-bold text-white mb-1">Choose Your Track</h2>
                        <p className="text-sm text-slate-400">
                            Each track is designed for a specific age group with appropriate content, difficulty, and AI mentor.
                        </p>
                    </div>

                    {/* Difficulty Filter */}
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setActiveDifficulty("all")}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                                activeDifficulty === "all"
                                    ? "bg-white/[0.08] border-white/20 text-white"
                                    : "bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-white"
                            }`}
                        >
                            All
                        </button>
                        {DIFFICULTIES.map((d) => (
                            <button
                                key={d.key}
                                type="button"
                                onClick={() => setActiveDifficulty(d.key)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                                    activeDifficulty === d.key
                                        ? `${d.bg} ${d.border} ${d.color}`
                                        : "bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-white"
                                }`}
                            >
                                {d.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className={`grid gap-6 transition-all duration-300 ${
                    filteredTracks.length === 1 ? "max-w-md mx-auto" :
                    filteredTracks.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
                }`}>
                    {filteredTracks.map((t) => (
                        <Link
                            key={t.id}
                            href={t.href}
                            className={`group relative flex flex-col rounded-xl border ${t.border} bg-gradient-to-br ${t.color} p-6 hover:scale-[1.02] hover:shadow-xl ${t.glowColor} transition-all duration-300`}
                        >
                            {/* Hover shimmer overlay */}
                            <div className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-white/[0.02]" />

                            <div className="flex items-start justify-between mb-4">
                                <div className="w-10 h-10 rounded-xl bg-white/[0.06] flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  {t.trackIcon === "kids" ? <Bird className="w-5 h-5 text-emerald-400" strokeWidth={1.5} /> :
                   t.trackIcon === "teens" ? <BarChart3 className="w-5 h-5 text-blue-400" strokeWidth={1.5} /> :
                   <Zap className="w-5 h-5 text-amber-400" strokeWidth={1.5} />}
                </div>
                                <div className="flex flex-col items-end gap-1.5">
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${t.badge} ${t.badgeHover} transition-colors`}>
                                        {t.plan}
                                    </span>
                                    <span className={`text-[10px] font-semibold ${t.planColor} opacity-70`}>{t.ageRange}</span>
                                </div>
                            </div>

                            <h3 className="text-lg font-bold text-white mb-1">{t.title}</h3>
                            <div className="text-xs text-slate-400 mb-3">Mentor: {t.mentor}</div>

                            <p className="text-sm text-slate-400 leading-relaxed flex-1 mb-4">
                                {t.description}
                            </p>

                            {/* Module list with progress dots */}
                            <div className="space-y-2 mb-4">
                                {t.modules.map((mod, i) => (
                                    <div key={i} className="flex items-center gap-2 text-xs">
                                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${
                                            mod.done
                                                ? "bg-emerald-500 text-white"
                                                : "bg-white/[0.04] border border-white/[0.10] text-slate-400"
                                        }`}>
                                            {mod.done ? "✓" : i + 1}
                                        </div>
                                        <span className={mod.done ? "text-emerald-300 line-through" : "text-slate-300"}>
                                            {mod.name}
                                        </span>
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

                            <span className={`inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-white rounded-xl py-2.5 px-4 transition-all shadow-lg ${t.ctaColor}`}>
                                {t.cta}
                                <svg className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                            </span>
                        </Link>
                    ))}
                </div>
            </section>

            {/* Activities Grid */}
            <section className="max-w-6xl mx-auto px-6 pb-16">
                <h2 className="font-display text-2xl font-bold text-white mb-2">Tools & Activities</h2>
                <p className="text-sm text-slate-400 mb-8">
                    Practice with games, purchase indicators, test on live charts, and backtest strategies.
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {ACTIVITIES.map((a) => (
                        <Link
                            key={a.href}
                            href={a.href}
                            className={`group flex flex-col rounded-xl border ${a.border} ${a.hoverBorder} bg-gradient-to-br ${a.color} p-5 hover:scale-[1.02] hover:shadow-xl ${a.glow} transition-all duration-300`}
                        >
                            <div className="flex items-center justify-between mb-3">
                                <div className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                                  {a.actIcon === "games" ? <Gamepad2 className="w-4 h-4 text-violet-400" strokeWidth={1.5} /> :
                                   a.actIcon === "store" ? <ShoppingBag className="w-4 h-4 text-rose-400" strokeWidth={1.5} /> :
                                   a.actIcon === "charts" ? <TrendingUp className="w-4 h-4 text-cyan-400" strokeWidth={1.5} /> :
                                   <FlaskConical className="w-4 h-4 text-teal-400" strokeWidth={1.5} />}
                                </div>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-slate-300 font-medium">
                                    {a.badge}
                                </span>
                            </div>
                            <h3 className="text-sm font-bold text-white mb-1">{a.title}</h3>
                            <p className="text-xs text-slate-400 flex-1">{a.description}</p>
                            <div className="mt-3 flex items-center gap-1 text-xs text-slate-500 group-hover:text-slate-300 transition-colors">
                                <span>Explore</span>
                                <svg className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            {/* Progress & Leaderboard */}
            <ProgressLeaderboard />

            {/* Academy Section */}
            <section className="max-w-6xl mx-auto px-6 pb-16">
                <div className="flex items-center justify-between mb-2">
                    <h2 className="font-display text-2xl font-bold text-white">Trading Math Academy</h2>
                    <Link href="/education/academy" className="text-xs text-[var(--u2-edu-accent)] hover:text-[var(--u2-edu-accent)]/80 font-semibold transition-colors">
                        View All Lessons &rarr;
                    </Link>
                </div>
                <p className="text-sm text-slate-400 mb-6">
                    Master the math behind trading: correlation, risk management, probability, volatility, and portfolio theory.
                </p>
                <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {[
                        { slug: "correlation-matrix", Icon: BarChart3, color: "text-cyan-400", title: "Correlation", xp: 150 },
                        { slug: "risk-reward", Icon: Scale, color: "text-emerald-400", title: "Risk & Reward", xp: 100 },
                        { slug: "probability", Icon: Dice5, color: "text-blue-400", title: "Probability", xp: 200 },
                        { slug: "volatility", Icon: Waves, color: "text-amber-400", title: "Volatility", xp: 120 },
                        { slug: "portfolio", Icon: Briefcase, color: "text-violet-400", title: "Portfolio", xp: 250 },
                    ].map((l) => (
                        <Link
                            key={l.slug}
                            href={`/education/academy/${l.slug}`}
                            className="group flex flex-col items-center rounded-xl bg-card border border-white/[0.08] p-4 hover:bg-white/[0.05] hover:border-[var(--u2-edu-accent)]/20 transition-all duration-300"
                        >
                            <div className="mb-2 group-hover:scale-110 transition-transform"><l.Icon className={`w-5 h-5 ${l.color}`} strokeWidth={1.5} /></div>
                            <span className="text-xs font-semibold text-white mb-1">{l.title}</span>
                            <span className="text-[10px] text-[var(--u2-edu-warm)]">+{l.xp} XP</span>
                        </Link>
                    ))}
                </div>
            </section>

            {/* Arena Section */}
            <section className="max-w-6xl mx-auto px-6 pb-16">
                <div className="flex items-center justify-between mb-2">
                    <h2 className="font-display text-2xl font-bold text-white">Prediction Arena</h2>
                    <Link href="/education/arena" className="text-xs text-[#ffaa00] hover:text-[#ffaa00]/80 font-semibold transition-colors">
                        Enter Arena &rarr;
                    </Link>
                </div>
                <p className="text-sm text-slate-400 mb-6">
                    Predict crypto price movements, compete on the leaderboard, and earn u2coin.
                </p>
                <div className="grid sm:grid-cols-3 gap-4">
                    <div className="rounded-xl bg-[#ffaa00]/5 border border-[#ffaa00]/20 p-5 text-center">
                        <div className="mb-2 flex justify-center"><Target className="w-6 h-6 text-[#ffaa00]" strokeWidth={1.5} /></div>
                        <div className="text-xl font-bold text-[#ffaa00]">4</div>
                        <div className="text-xs text-slate-400">Active Predictions</div>
                    </div>
                    <div className="rounded-xl bg-[#00ff88]/5 border border-[#00ff88]/20 p-5 text-center">
                        <div className="mb-2 flex justify-center"><Trophy className="w-6 h-6 text-[#00ff88]" strokeWidth={1.5} /></div>
                        <div className="text-xl font-bold text-[#00ff88]">Live</div>
                        <div className="text-xs text-slate-400">Leaderboard</div>
                    </div>
                    <Link href="/education/wallet" className="rounded-xl bg-card border border-white/[0.08] p-5 text-center hover:bg-white/[0.05] transition-colors duration-300 group">
                        <div className="mb-2 flex justify-center"><Coins className="w-6 h-6 text-white group-hover:text-[#ffaa00] transition-colors" strokeWidth={1.5} /></div>
                        <div className="text-xl font-bold text-white group-hover:text-[#ffaa00] transition-colors">u2coin</div>
                        <div className="text-xs text-slate-400">Wallet &rarr;</div>
                    </Link>
                </div>
            </section>

            {/* Membership CTA */}
            <section className="border-t border-white/[0.06] bg-gradient-to-b from-transparent to-slate-900/50">
                <div className="max-w-6xl mx-auto px-6 py-14">
                    <div className="rounded-xl border border-[var(--u2-edu-accent)]/20 bg-gradient-to-r from-[var(--u2-edu-accent)]/10 to-[var(--u2-edu-warm)]/10 p-8 text-center relative overflow-hidden">
                        <div className="absolute inset-0 opacity-[0.02]" style={{
                            backgroundImage: "radial-gradient(circle at 50% 0%, var(--u2-edu-accent), transparent 70%)"
                        }} />
                        <h3 className="text-xl font-bold text-white mb-3">
                            Go Pro: Real-Time Signals + Advanced Analysis
                        </h3>
                        <p className="text-sm text-slate-400 max-w-xl mx-auto mb-6">
                            Free members get basic lessons and S/R indicator. Upgrade to Pro or Premium
                            to unlock advanced SMC & Elliott Wave content, indicators, bots, and AI analysis.
                        </p>
                        <div className="flex items-center justify-center gap-4 flex-wrap">
                            <Link
                                href="/pricing"
                                className="rounded-xl bg-gradient-to-r from-[var(--u2-edu-accent)] to-[var(--u2-edu-fun)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-all shadow-lg shadow-[var(--u2-edu-accent)]/20"
                            >
                                View Plans & Pricing
                            </Link>
                            <Link
                                href="/marketplace"
                                className="rounded-xl border border-white/[0.10] bg-card px-6 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/[0.05] transition-colors"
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
