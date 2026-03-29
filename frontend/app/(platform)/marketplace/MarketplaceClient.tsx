"use client";

import { useState, useMemo } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
type CategoryFilter = "All" | "DCA" | "Grid" | "Signal" | "AI";
type SortOption = "Popular" | "Newest" | "Top Rated" | "Price Low";
type PriceFilter = "All" | "Free" | "Paid";

interface Strategy {
  id: number;
  name: string;
  emoji: string;
  category: CategoryFilter;
  description: string;
  winRate: number;
  sharpe: number;
  price: string;
  priceValue: number;
  isFree: boolean;
  rating: number;
  reviewCount: number;
}

/* ------------------------------------------------------------------ */
/*  Mock data: 9 strategy cards                                        */
/* ------------------------------------------------------------------ */
const STRATEGIES: Strategy[] = [
  { id: 1, name: "EW-SMC Alpha", emoji: "\uD83C\uDF0A", category: "Signal", description: "Combines Elliott Wave impulse detection with SMC order blocks for high-probability entries.", winRate: 73.2, sharpe: 2.1, price: "$29/mo", priceValue: 29, isFree: false, rating: 4.8, reviewCount: 342 },
  { id: 2, name: "Grid Master Pro", emoji: "\uD83D\uDCCA", category: "Grid", description: "Adaptive grid bot that adjusts spacing based on volatility and support/resistance zones.", winRate: 68.5, sharpe: 1.7, price: "$19/mo", priceValue: 19, isFree: false, rating: 4.5, reviewCount: 218 },
  { id: 3, name: "DCA Accumulator", emoji: "\uD83D\uDCB0", category: "DCA", description: "Smart dollar-cost averaging strategy with dynamic buy zone detection using RSI oversold.", winRate: 71.0, sharpe: 1.9, price: "Free", priceValue: 0, isFree: true, rating: 4.7, reviewCount: 567 },
  { id: 4, name: "Momentum Scalper", emoji: "\u26A1", category: "Signal", description: "High-frequency scalper targeting momentum breakouts with tight risk management.", winRate: 65.8, sharpe: 1.5, price: "$39/mo", priceValue: 39, isFree: false, rating: 4.2, reviewCount: 89 },
  { id: 5, name: "BB Squeeze Hunter", emoji: "\uD83C\uDFAF", category: "Signal", description: "Detects Bollinger Band squeezes and trades the breakout with trailing stop protection.", winRate: 67.3, sharpe: 1.8, price: "$24/mo", priceValue: 24, isFree: false, rating: 4.6, reviewCount: 156 },
  { id: 6, name: "Fibonacci Sniper", emoji: "\uD83E\uDDE0", category: "AI", description: "AI-powered Fibonacci retracement and extension level prediction with confluence scoring.", winRate: 62.1, sharpe: 1.4, price: "Free", priceValue: 0, isFree: true, rating: 4.1, reviewCount: 203 },
  { id: 7, name: "Trend Rider V3", emoji: "\uD83D\uDE80", category: "DCA", description: "Trend-following DCA that increases position size during confirmed uptrends.", winRate: 70.5, sharpe: 1.8, price: "$14/mo", priceValue: 14, isFree: false, rating: 4.4, reviewCount: 312 },
  { id: 8, name: "Smart Money Flow", emoji: "\uD83D\uDC8E", category: "Signal", description: "Tracks institutional order flow and smart money divergence for swing trade entries.", winRate: 76.1, sharpe: 2.4, price: "$49/mo", priceValue: 49, isFree: false, rating: 4.9, reviewCount: 78 },
  { id: 9, name: "Range Trader AI", emoji: "\uD83D\uDD04", category: "Grid", description: "AI identifies ranging markets and deploys optimized grid parameters automatically.", winRate: 64.7, sharpe: 1.6, price: "Free", priceValue: 0, isFree: true, rating: 4.3, reviewCount: 445 },
];

const CATEGORIES: CategoryFilter[] = ["All", "DCA", "Grid", "Signal", "AI"];
const SORTS: SortOption[] = ["Popular", "Newest", "Top Rated", "Price Low"];
const PRICES: PriceFilter[] = ["All", "Free", "Paid"];

/* ------------------------------------------------------------------ */
/*  Star Display                                                       */
/* ------------------------------------------------------------------ */
function StarDisplay({ rating, count }: { rating: number; count: number }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span className="flex items-center gap-1">
      <span className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <svg
            key={i}
            className={`w-3 h-3 ${
              i <= full ? "text-[#ffaa00]" : half && i === full + 1 ? "text-[#ffaa00]/60" : "text-white/[0.08]"
            }`}
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        ))}
      </span>
      <span className="text-[10px] text-[#ffaa00] font-bold tabular-nums">{rating.toFixed(1)}</span>
      <span className="text-[10px] text-slate-400">({count})</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Category Badge                                                     */
/* ------------------------------------------------------------------ */
function CategoryBadge({ category }: { category: string }) {
  const styles: Record<string, string> = {
    DCA: "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10",
    Grid: "border-[#a855f7]/30 text-[#a855f7] bg-[#a855f7]/10",
    Signal: "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10",
    AI: "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${styles[category] || "border-slate-500/30 text-slate-400 bg-slate-500/10"}`}>
      {category}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Marketplace Client                                                 */
/* ------------------------------------------------------------------ */
export default function MarketplaceClient() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("All");
  const [sort, setSort] = useState<SortOption>("Popular");
  const [price, setPrice] = useState<PriceFilter>("All");

  const filtered = useMemo(() => {
    let items = [...STRATEGIES];

    // Category filter
    if (category !== "All") {
      items = items.filter((s) => s.category === category);
    }

    // Price filter
    if (price === "Free") {
      items = items.filter((s) => s.isFree);
    } else if (price === "Paid") {
      items = items.filter((s) => !s.isFree);
    }

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
      );
    }

    // Sort
    switch (sort) {
      case "Popular":
        items.sort((a, b) => b.reviewCount - a.reviewCount);
        break;
      case "Newest":
        items.sort((a, b) => b.id - a.id);
        break;
      case "Top Rated":
        items.sort((a, b) => b.rating - a.rating);
        break;
      case "Price Low":
        items.sort((a, b) => a.priceValue - b.priceValue);
        break;
    }

    return items;
  }, [category, price, search, sort]);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#a855f7]/20 bg-[#a855f7]/[0.03] px-3 py-1 text-[11px] font-semibold text-[#a855f7] mb-3">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a855f7] animate-pulse" />
            Marketplace
          </div>
          <h1 className="text-2xl font-bold font-display text-white mb-1">
            Strategy Marketplace
          </h1>
          <p className="text-sm text-slate-400">
            Discover, compare, and deploy community-built trading strategies.
            <span className="ml-2 text-[10px] text-slate-500 tabular-nums">{STRATEGIES.length} strategies available</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search strategies..."
              className="pl-10 pr-4 py-2.5 w-56 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-sm placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
            />
          </div>

          {/* Publish button (ghost) */}
          <Link
            href="/marketplace/publish"
            className="px-4 py-2.5 text-sm font-medium border border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1] rounded-xl transition-colors whitespace-nowrap"
          >
            Publish Your Strategy
          </Link>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-white/[0.02] backdrop-blur-sm border border-white/[0.04]">
        {/* Category */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mr-1">Category</span>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                category === cat
                  ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                  : "bg-white/[0.02] border-white/[0.06] text-slate-500 hover:text-white hover:border-white/[0.12]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <span className="w-px h-5 bg-white/[0.06] hidden sm:block" />

        {/* Sort */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mr-1">Sort</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortOption)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] border border-white/[0.08] text-slate-300 focus:outline-none focus:border-[#00f0ff]/40 appearance-none cursor-pointer"
          >
            {SORTS.map((s) => (
              <option key={s} value={s} className="bg-slate-900 text-white">{s}</option>
            ))}
          </select>
        </div>

        <span className="w-px h-5 bg-white/[0.06] hidden sm:block" />

        {/* Price */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mr-1">Price</span>
          {PRICES.map((p) => (
            <button
              key={p}
              onClick={() => setPrice(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                price === p
                  ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                  : "bg-white/[0.02] border-white/[0.06] text-slate-500 hover:text-white hover:border-white/[0.12]"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Strategy Cards Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-slate-500 text-sm">No strategies found matching your filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((strategy, i) => (
            <div
              key={strategy.id}
              className="rounded-xl border border-white/[0.06] bg-white/[0.03] backdrop-blur-sm p-5 flex flex-col hover:border-[#00f0ff]/20 transition-all duration-300 group animate-fade-in"
              style={{ animationDelay: `${Math.min(i * 60, 360)}ms`, animationFillMode: "backwards" }}
            >
              {/* Top: icon + name + badge */}
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl">{strategy.emoji}</span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-white group-hover:text-[#00f0ff] transition-colors truncate">
                    {strategy.name}
                  </h3>
                  <div className="mt-1">
                    <CategoryBadge category={strategy.category} />
                  </div>
                </div>
              </div>

              {/* Description */}
              <p className="text-xs text-slate-500 mb-4 line-clamp-2 flex-1">
                {strategy.description}
              </p>

              {/* Metrics row */}
              <div className="flex items-center gap-4 mb-4 text-xs">
                <div>
                  <span className="text-slate-400">WR</span>{" "}
                  <span className="font-bold text-white tabular-nums">{strategy.winRate}%</span>
                </div>
                <div>
                  <span className="text-slate-400">Sharpe</span>{" "}
                  <span className="font-bold text-white tabular-nums">{strategy.sharpe.toFixed(1)}</span>
                </div>
              </div>

              {/* Price + Rating */}
              <div className="flex items-center justify-between mb-4">
                <span className={`text-sm font-bold font-mono ${strategy.isFree ? "text-[#00ff88]" : "text-white"}`}>
                  {strategy.price}
                </span>
                <StarDisplay rating={strategy.rating} count={strategy.reviewCount} />
              </div>

              {/* CTA */}
              <Link
                href={`/marketplace/${strategy.id}`}
                className="block w-full text-center py-2 rounded-xl text-xs font-semibold border border-white/[0.08] text-slate-300 hover:bg-white/[0.06] hover:text-white transition-all"
              >
                View Details
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Compare Placeholder */}
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-6 py-8 text-center">
        <p className="text-sm text-slate-400">Select strategies to compare</p>
      </div>
    </div>
  );
}
