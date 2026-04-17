"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";
import { useUser } from "@/hooks/useUser";
import { useI18n } from "@/lib/i18n/useI18n";
import type { MarketplaceItem } from "@/types/marketplace";
import { getRiskLevel, getRiskColor } from "@/lib/marketplace-metrics";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
type CategoryFilter = "All" | "indicator" | "bot" | "strategy";
type SortOption = "Popular" | "Newest" | "Top Rated" | "Price Low" | "Best Performance" | "Lowest Risk";
type PriceFilter = "All" | "Free" | "Paid";

const CATEGORIES: CategoryFilter[] = ["All", "indicator", "bot", "strategy"];
const CATEGORY_LABELS: Record<string, string> = {
  All: "All",
  indicator: "Indicators",
  bot: "Bots",
  strategy: "Strategies",
};
const SORTS: SortOption[] = ["Popular", "Newest", "Top Rated", "Price Low", "Best Performance", "Lowest Risk"];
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
    indicator: "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10",
    bot: "border-[#a855f7]/30 text-[#a855f7] bg-[#a855f7]/10",
    strategy: "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10",
    overlay: "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10",
    pattern: "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10",
    structure: "border-[#a855f7]/30 text-[#a855f7] bg-[#a855f7]/10",
    oscillator: "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${styles[category] || "border-slate-500/30 text-slate-400 bg-slate-500/10"}`}>
      {category}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Skeleton Card (loading state)                                      */
/* ------------------------------------------------------------------ */
function SkeletonCard() {
  return (
    <div className={cn(tw.card, "p-5 animate-pulse")}>
      <div className="flex items-start gap-3 mb-3">
        <div className="w-8 h-8 rounded-lg bg-white/[0.06]" />
        <div className="flex-1">
          <div className="h-4 w-24 rounded bg-white/[0.06] mb-2" />
          <div className="h-3 w-16 rounded bg-white/[0.04]" />
        </div>
      </div>
      <div className="h-3 w-full rounded bg-white/[0.04] mb-2" />
      <div className="h-3 w-3/4 rounded bg-white/[0.04] mb-4" />
      <div className="flex gap-4 mb-4">
        <div className="h-4 w-16 rounded bg-white/[0.04]" />
        <div className="h-4 w-16 rounded bg-white/[0.04]" />
      </div>
      <div className="h-8 w-full rounded-xl bg-white/[0.04]" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Marketplace Client                                                 */
/* ------------------------------------------------------------------ */
export default function MarketplaceClient() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("All");
  const [sort, setSort] = useState<SortOption>("Popular");
  const [price, setPrice] = useState<PriceFilter>("All");

  const [items, setItems] = useState<MarketplaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isPro, isPremium, canBuyOnMarketplace } = useUser();

  // Fetch marketplace data from API (indicators + bots)
  useEffect(() => {
    let cancelled = false;
    async function fetchItems() {
      setLoading(true);
      setError(null);
      try {
        const [indicatorsRes, botsRes] = await Promise.allSettled([
          fetch("/api/marketplace/indicators", { signal: AbortSignal.timeout(10_000) }),
          fetch("/api/marketplace/indicators?category=bot", { signal: AbortSignal.timeout(10_000) }),
        ]);

        const allItems: MarketplaceItem[] = [];

        if (indicatorsRes.status === "fulfilled" && indicatorsRes.value.ok) {
          const indicators: MarketplaceItem[] = await indicatorsRes.value.json();
          if (Array.isArray(indicators)) {
            allItems.push(...indicators);
          }
        }

        if (!cancelled) {
          setItems(allItems);
        }
      } catch (err) {
        if (!cancelled) {
          setError("Failed to load marketplace items");
          console.error("Marketplace fetch error:", err);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchItems();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    let result = [...items];

    // Category filter
    if (category !== "All") {
      result = result.filter((s) => s.category === category);
    }

    // Price filter
    if (price === "Free") {
      result = result.filter((s) => s.isFree);
    } else if (price === "Paid") {
      result = result.filter((s) => !s.isFree);
    }

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.description || "").toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
      );
    }

    // Sort
    switch (sort) {
      case "Popular":
        result.sort((a, b) => b.downloadCount - a.downloadCount);
        break;
      case "Newest":
        result.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "Top Rated":
        result.sort((a, b) => b.ratingAvg - a.ratingAvg);
        break;
      case "Price Low":
        result.sort((a, b) => a.priceUsd - b.priceUsd);
        break;
      case "Best Performance":
        result.sort((a, b) => (b.winRate ?? -1) - (a.winRate ?? -1));
        break;
      case "Lowest Risk":
        result.sort((a, b) => (a.riskScore ?? 999) - (b.riskScore ?? 999));
        break;
    }

    return result;
  }, [items, category, price, search, sort]);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#a855f7]/20 bg-[#a855f7]/[0.03] px-3 py-1 text-[11px] font-semibold text-[#a855f7] mb-3">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a855f7] animate-pulse" />
            {t("marketplace.badge")}
          </div>
          <h1 className="text-2xl font-bold font-display text-white mb-1">
            {t("marketplace.title")}
          </h1>
          <p className="text-sm text-slate-400">
            {t("marketplace.subtitle")}
            {!loading && (
              <span className="ml-2 text-[10px] text-slate-500 tabular-nums">{items.length} items available</span>
            )}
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
              placeholder={t("marketplace.searchPlaceholder")}
              className="pl-10 pr-4 py-2.5 w-56 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-base sm:text-sm min-h-[44px] placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
            />
          </div>

          {/* Publish button (ghost) — Pro+ only */}
          {(isPro || isPremium) && (
            <Link
              href="/marketplace/publish"
              className="px-4 py-2.5 text-sm font-medium border border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1] rounded-xl transition-colors whitespace-nowrap"
            >
              {t("marketplace.publishStrategy")}
            </Link>
          )}
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-white/[0.02] backdrop-blur-sm border border-white/[0.04]">
        {/* Category */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mr-1">{t("marketplace.category")}</span>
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
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <span className="w-px h-5 bg-white/[0.06] hidden sm:block" />

        {/* Sort */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mr-1">{t("marketplace.sort")}</span>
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
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mr-1">{t("marketplace.price")}</span>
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

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-xl bg-[#ff3366]/10 border border-[#ff3366]/20 text-sm text-[#ff3366]">
          {error}
        </div>
      )}

      {/* Loading skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-slate-500 text-sm">{t("marketplace.noResults")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item, i) => (
            <div
              key={item.id || item.slug}
              className={cn(tw.card, tw.cardHover, "backdrop-blur-sm p-5 flex flex-col hover:border-[#00f0ff]/20 group animate-fade-in")}
              style={{ animationDelay: `${Math.min(i * 60, 360)}ms`, animationFillMode: "backwards" }}
            >
              {/* Top: icon + name + badge */}
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl">{item.iconEmoji || "📊"}</span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-white group-hover:text-[#00f0ff] transition-colors truncate">
                    {item.name}
                  </h3>
                  <div className="mt-1">
                    <CategoryBadge category={item.category} />
                  </div>
                </div>
                {item.isOwned && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00ff88]/10 border border-[#00ff88]/30 text-[#00ff88]">
                    {t("marketplace.owned")}
                  </span>
                )}
              </div>

              {/* Description */}
              <p className="text-xs text-slate-500 mb-4 line-clamp-2 flex-1">
                {item.description}
              </p>

              {/* Metrics row */}
              <div className="flex items-center gap-4 mb-4 text-xs">
                <div>
                  <span className="text-slate-400">Users</span>{" "}
                  <span className="font-bold text-white tabular-nums">{item.downloadCount}</span>
                </div>
                {item.features.length > 0 && (
                  <div>
                    <span className="text-slate-400">Features</span>{" "}
                    <span className="font-bold text-white tabular-nums">{item.features.length}</span>
                  </div>
                )}
              </div>

              {/* Performance metrics */}
              {(item.winRate != null || item.riskScore != null) && (
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  {item.winRate != null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88]">
                      🎯 {item.winRate.toFixed(0)}% {t("marketplace.successRate")}
                    </span>
                  )}
                  {item.riskScore != null && (() => {
                    const level = getRiskLevel(item.riskScore);
                    const color = getRiskColor(level);
                    return (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold"
                        style={{ backgroundColor: `${color}15`, color }}
                      >
                        🛡️ {item.riskScore}/10 {t(`marketplace.risk${level.charAt(0).toUpperCase() + level.slice(1)}`)}
                      </span>
                    );
                  })()}
                </div>
              )}

              {/* Price + Rating */}
              <div className="flex items-center justify-between mb-4">
                <span className={`text-sm font-bold font-mono ${item.isFree ? "text-[#00ff88]" : "text-white"}`}>
                  {item.isFree ? t("marketplace.free") : `$${item.priceUsd}/mo`}
                </span>
                <StarDisplay rating={item.ratingAvg} count={item.ratingCount} />
              </div>

              {/* CTA */}
              <div className="flex gap-2">
                <Link
                  href={`/marketplace/${item.slug}`}
                  className="flex-1 text-center py-2 rounded-xl text-xs font-semibold border border-white/[0.08] text-slate-300 hover:bg-white/[0.06] hover:text-white transition-all"
                >
                  {t("marketplace.viewDetails")}
                </Link>
                {!item.isOwned && !item.isFree && canBuyOnMarketplace && (
                  <Link
                    href={`/marketplace/${item.slug}?action=buy`}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white hover:opacity-90 transition-opacity"
                  >
                    {t("marketplace.buy")}
                  </Link>
                )}
                {!item.isOwned && !item.isFree && !canBuyOnMarketplace && (
                  <Link
                    href="/pricing"
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#ffaa00]/30 text-[#ffaa00] hover:bg-[#ffaa00]/10 transition-colors"
                    title="Upgrade to Pro or Premium to buy"
                  >
                    {t("marketplace.upgrade")}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
