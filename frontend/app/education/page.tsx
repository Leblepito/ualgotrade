import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
    title: "Education Hub | U2Algo",
    description: "Learn trading through age-appropriate lessons, games, and AI mentoring. Not gambling — real skills.",
};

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
        ctaColor: "bg-emerald-500 hover:bg-emerald-400",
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
        ctaColor: "bg-amber-500 hover:bg-amber-400",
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

export default function EducationPage() {
    return (
        <main className="min-h-screen bg-slate-950 text-white">
            {/* Hero */}
            <section className="relative overflow-hidden border-b border-white/5">
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-900/20 via-slate-950 to-violet-900/20 pointer-events-none" />
                <div className="relative max-w-6xl mx-auto px-6 py-20 text-center">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold mb-6">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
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
                            <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl py-3 px-2">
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
                                        <span className="text-cyan-400/70">{i + 1}.</span>
                                        {mod}
                                    </div>
                                ))}
                            </div>

                            {/* Tags */}
                            <div className="flex flex-wrap gap-1.5 mb-5">
                                {t.tags.map((tag) => (
                                    <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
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
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-slate-300 font-medium">
                                    {a.badge}
                                </span>
                            </div>
                            <h3 className="text-sm font-bold text-white mb-1">{a.title}</h3>
                            <p className="text-xs text-slate-400 flex-1">{a.description}</p>
                        </Link>
                    ))}
                </div>
            </section>

            {/* Membership CTA */}
            <section className="border-t border-white/5 bg-gradient-to-b from-transparent to-slate-900/50">
                <div className="max-w-6xl mx-auto px-6 py-14">
                    <div className="rounded-2xl border border-cyan-500/20 bg-gradient-to-r from-cyan-500/10 to-violet-500/10 p-8 text-center">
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
                                className="rounded-lg border border-white/10 bg-white/5 px-6 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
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
