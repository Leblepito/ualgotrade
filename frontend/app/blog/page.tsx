"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Playfair_Display } from "next/font/google";
import { Clock, Calendar, Tag, Search, TrendingUp, BookOpen, Zap, Filter } from "lucide-react";
import { SocialFollowCTA } from "@/components/marketing/SocialFollowCTA";

const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-serif-display",
  weight: ["400", "700"],
});

/* ── Types ─────────────────────────────────────────────────── */

interface BlogPost {
  slug: string;
  locale: string;
  title: string;
  description: string;
  date: string;
  tags?: string[];
  author?: string;
  keywords?: string[];
  readingTime?: number;
}

/* ── Static content while no MDX files exist ───────────────── */

const PLACEHOLDER_POSTS: BlogPost[] = [
  {
    slug: "elliott-wave-theory-complete-guide",
    locale: "en",
    title: "Elliott Wave Theory: A Complete Trader's Guide",
    description: "Master the five-wave impulse pattern and three-wave corrective sequence. Learn how to count waves, identify key Fibonacci targets, and time your entries with precision using Elliott Wave analysis.",
    date: "2026-03-18",
    tags: ["Elliott Wave", "Technical Analysis"],
    author: "u2Algo Research",
    readingTime: 12,
  },
  {
    slug: "smart-money-concepts-order-blocks",
    locale: "en",
    title: "Smart Money Concepts: Order Blocks and How to Trade Them",
    description: "Institutional order blocks are where banks and hedge funds left unfilled orders. AI auto-detection makes spotting them effortless — here's how to build a setup around them.",
    date: "2026-03-15",
    tags: ["SMC", "Order Blocks", "Institutional"],
    author: "u2Algo Research",
    readingTime: 9,
  },
  {
    slug: "ai-trading-signals-how-they-work",
    locale: "en",
    title: "How AI Trading Signals Work: Inside the u2Algo Swarm",
    description: "Five specialized AI agents vote on every signal. AlphaScout detects opportunities, RiskSentinel scores them, and the Orchestrator filters the noise. Here's the full pipeline explained.",
    date: "2026-03-12",
    tags: ["AI", "Signals", "Swarm"],
    author: "u2Algo Team",
    readingTime: 7,
  },
  {
    slug: "crypto-backtesting-guide",
    locale: "en",
    title: "How to Backtest a Crypto Strategy (Without Lying to Yourself)",
    description: "Backtesting pitfalls like lookahead bias and overfitting kill live performance. This guide shows you how to build statistically valid tests using u2Algo's backtest engine.",
    date: "2026-03-08",
    tags: ["Backtest", "Strategy", "Risk"],
    author: "u2Algo Research",
    readingTime: 11,
  },
  {
    slug: "risk-management-for-crypto-traders",
    locale: "en",
    title: "Risk Management: The Only Edge That Compounds Forever",
    description: "Position sizing, R:R ratios, max drawdown rules — most traders ignore them until they blow up. Build a framework that protects capital across all market conditions.",
    date: "2026-03-05",
    tags: ["Risk Management", "Position Sizing"],
    author: "u2Algo Research",
    readingTime: 10,
  },
  {
    slug: "fair-value-gaps-liquidity-pools",
    locale: "en",
    title: "Fair Value Gaps and Liquidity Pools: SMC Essentials",
    description: "Price rarely moves in straight lines — it seeks liquidity above highs and below lows. Learn to identify Fair Value Gaps and liquidity pools to anticipate institutional moves.",
    date: "2026-03-01",
    tags: ["SMC", "Liquidity", "FVG"],
    author: "u2Algo Research",
    readingTime: 8,
  },
];

const ALL_CATEGORIES = ["All", "Elliott Wave", "SMC", "AI", "Backtest", "Risk Management", "Signals", "Technical Analysis"];

/* ── Helpers ────────────────────────────────────────────────── */

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
}

function getCategoryIcon(category: string) {
  const icons: Record<string, React.ReactNode> = {
    "Elliott Wave": <TrendingUp className="w-3.5 h-3.5" />,
    "AI": <Zap className="w-3.5 h-3.5" />,
    "SMC": <BookOpen className="w-3.5 h-3.5" />,
  };
  return icons[category] || <Tag className="w-3.5 h-3.5" />;
}

/* ── Featured Post Hero ─────────────────────────────────────── */

function FeaturedPost({ post }: { post: BlogPost }) {
  return (
    <Link href={`/blog/${post.slug}`} className="group block mb-12">
      <div className="relative rounded-2xl border border-white/[0.08] bg-white/[0.02] overflow-hidden hover:border-sky-500/30 transition-all duration-500">
        {/* Gradient header band */}
        <div className="h-2 bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500" />

        <div className="p-8 sm:p-10">
          {/* Featured badge */}
          <div className="flex items-center gap-2 mb-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-sky-500/10 text-sky-400 border border-sky-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
              Featured
            </span>
            {post.tags?.slice(0, 2).map((tag) => (
              <span key={tag} className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/[0.04] text-white/40 border border-white/[0.06]">
                {tag}
              </span>
            ))}
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold text-white/90 leading-tight mb-4 group-hover:text-sky-300 transition-colors duration-300" style={{ fontFamily: "var(--font-serif-display), serif" }}>
            {post.title}
          </h2>
          <p className="text-white/45 text-base leading-relaxed mb-6 max-w-2xl">
            {post.description}
          </p>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-5 text-xs text-white/30">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {formatDate(post.date)}
              </span>
              {post.readingTime && (
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {post.readingTime} min read
                </span>
              )}
              {post.author && (
                <span className="hidden sm:block">By {post.author}</span>
              )}
            </div>
            <span className="text-sm font-semibold text-sky-400 group-hover:translate-x-1 transition-transform duration-300 flex items-center gap-1.5">
              Read article
              <span>&rarr;</span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ── Blog Card ──────────────────────────────────────────────── */

function BlogCard({ post, index }: { post: BlogPost; index: number }) {
  const accents = ["from-sky-500/[0.08]", "from-indigo-500/[0.08]", "from-violet-500/[0.08]", "from-emerald-500/[0.08]"];
  const accent = accents[index % accents.length];

  return (
    <Link href={`/blog/${post.slug}`} className="group block h-full">
      <article className={`relative h-full rounded-xl border border-white/[0.06] bg-gradient-to-br ${accent} to-transparent p-6 hover:border-white/[0.14] transition-all duration-400 hover:-translate-y-0.5`}>
        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {post.tags?.slice(0, 2).map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-white/[0.05] text-white/40 border border-white/[0.06]">
              {tag}
            </span>
          ))}
        </div>

        <h3 className="text-base font-bold text-white/85 mb-3 leading-snug group-hover:text-white transition-colors duration-200" style={{ fontFamily: "var(--font-serif-display), serif" }}>
          {post.title}
        </h3>
        <p className="text-sm text-white/35 leading-relaxed mb-5 line-clamp-2">
          {post.description}
        </p>

        <div className="flex items-center justify-between mt-auto">
          <div className="flex items-center gap-3 text-[11px] text-white/25">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {formatDate(post.date)}
            </span>
            {post.readingTime && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {post.readingTime}m
              </span>
            )}
          </div>
          <span className="text-xs text-sky-400/70 group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all duration-200">
            Read &rarr;
          </span>
        </div>
      </article>
    </Link>
  );
}

/* ── Category Filter Tab ────────────────────────────────────── */

function CategoryTab({ label, active, onClick, count }: { label: string; active: boolean; onClick: () => void; count?: number }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 whitespace-nowrap ${
        active
          ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
          : "text-white/35 border border-white/[0.06] hover:border-white/[0.12] hover:text-white/60"
      }`}
    >
      {label === "All" ? <Filter className="w-3 h-3" /> : getCategoryIcon(label)}
      {label}
      {count !== undefined && count > 0 && label !== "All" && (
        <span className={`text-[10px] px-1 rounded ${active ? "bg-sky-500/20 text-sky-400" : "bg-white/[0.05] text-white/25"}`}>
          {count}
        </span>
      )}
    </button>
  );
}

/* ── Page ───────────────────────────────────────────────────── */

export default function BlogPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const filteredPosts = useMemo(() => {
    return PLACEHOLDER_POSTS.filter((post) => {
      const matchesSearch =
        !searchQuery ||
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.tags?.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCategory =
        activeCategory === "All" ||
        post.tags?.some((t) => t === activeCategory);

      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, activeCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of ALL_CATEGORIES) {
      if (cat === "All") continue;
      counts[cat] = PLACEHOLDER_POSTS.filter((p) => p.tags?.includes(cat)).length;
    }
    return counts;
  }, []);

  const featuredPost = filteredPosts[0];
  const restPosts = filteredPosts.slice(1);

  return (
    <main className={`min-h-screen ${playfair.variable}`} style={{ background: "#050510" }}>
      <div className="max-w-6xl mx-auto px-4 py-16">

        {/* ── Header ────────────────────────────────────────────── */}
        <div className="text-center mb-14">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-sky-500/10 text-sky-400 border border-sky-500/20 mb-5">
            <BookOpen className="w-3 h-3" />
            Trading Insights
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold text-white/92 mb-5 leading-tight tracking-tight" style={{ fontFamily: "var(--font-serif-display), serif" }}>
            Crypto Trading <span className="bg-clip-text text-transparent bg-gradient-to-r from-sky-400 to-violet-400">Guides & Analysis</span>
          </h1>
          <p className="text-white/40 text-lg max-w-2xl mx-auto leading-relaxed">
            Elliott Wave, Smart Money Concepts, AI signals, and risk management — written by traders, for traders.
          </p>
        </div>

        {/* ── Search ────────────────────────────────────────────── */}
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
          <input
            type="text"
            placeholder="Search articles..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white/80 placeholder:text-white/25 text-sm outline-none focus:border-sky-500/40 focus:ring-1 focus:ring-sky-500/20 transition-all"
          />
        </div>

        {/* ── Category Filter ────────────────────────────────────── */}
        <div className="flex flex-wrap gap-2 mb-12">
          {ALL_CATEGORIES.map((cat) => (
            <CategoryTab
              key={cat}
              label={cat}
              active={activeCategory === cat}
              onClick={() => setActiveCategory(cat)}
              count={categoryCounts[cat]}
            />
          ))}
        </div>

        {/* ── Social Follow CTA ─────────────────────────────────── */}
        <SocialFollowCTA />

        {/* ── Posts ─────────────────────────────────────────────── */}
        {filteredPosts.length === 0 ? (
          <div className="text-center py-24 text-white/30">
            <Search className="w-10 h-10 mx-auto mb-4 opacity-30" />
            <p className="text-lg font-medium">No articles match your search.</p>
            <button onClick={() => { setSearchQuery(""); setActiveCategory("All"); }} className="mt-4 text-sm text-sky-400 hover:text-sky-300 transition-colors">
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {/* Featured post (only when not filtering) */}
            {activeCategory === "All" && !searchQuery && featuredPost && (
              <FeaturedPost post={featuredPost} />
            )}

            {/* Grid of remaining posts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {(activeCategory === "All" && !searchQuery ? restPosts : filteredPosts).map((post, i) => (
                <BlogCard key={post.slug} post={post} index={i} />
              ))}
            </div>

            {/* Post count */}
            <p className="text-center text-xs text-white/20 mt-10">
              Showing {filteredPosts.length} article{filteredPosts.length !== 1 ? "s" : ""}
              {activeCategory !== "All" && ` in ${activeCategory}`}
            </p>
          </>
        )}
      </div>
    </main>
  );
}
