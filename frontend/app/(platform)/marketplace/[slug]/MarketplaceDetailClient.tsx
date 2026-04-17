"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import Image from "next/image";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";
import { useUser } from "@/hooks/useUser";
import { fetcher, postApi, ApiError } from "@/lib/fetcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { StarRating } from "@/components/marketplace/StarRating";
import { ReviewForm } from "@/components/marketplace/ReviewForm";
import { PurchaseModal } from "@/components/marketplace/PurchaseModal";
import { calculateRiskScore, getRiskLevel, getRiskColor, normalizeWinRate, normalizeDrawdown } from "@/lib/marketplace-metrics";
import { useI18n } from "@/lib/i18n/useI18n";

/* ------------------------------------------------------------------ */
/*  Performance Data Types                                              */
/* ------------------------------------------------------------------ */
interface PerformanceData {
  listingType: string;
  slug: string;
  name: string;
  ratingAvg?: number;
  ratingCount?: number;
  subscriberCount?: number;
  downloadCount?: number;
  backtestResults?: Record<string, number>;
  livePerformance?: {
    activeUsers: number;
    totalTrades: number;
    totalWins: number;
    winRate: number;
    totalPnlUsd: number;
    avgPnlPct: number;
    worstDrawdown: number;
    period: string;
  };
  backtests?: Array<{
    totalReturn: number;
    sharpeRatio: number | null;
    maxDrawdown: number | null;
    winRate: number | null;
    totalTrades: number | null;
    profitFactor: number | null;
    symbol: string | null;
    timeframe: string | null;
    backtestDate: string | null;
  }>;
  backtestCount?: number;
}

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

interface Review {
  id: string;
  userId: string;
  displayName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

interface ItemDetail {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string;
  provider: string;
  priceUsd: number;
  isFree: boolean;
  isSubscription: boolean;
  minPlan: string;
  iconEmoji: string;
  previewImage: string | null;
  features: string[];
  ratingAvg: number;
  ratingCount: number;
  downloadCount: number;
  isOwned: boolean;
  coinPrice: number | null;
  creatorDisplayName?: string;
  reviews?: Review[];
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

function categoryLabel(cat: string): string {
  switch (cat) {
    case "bot": return "Algo Bot";
    case "education": return "Education";
    case "strategy": return "Strategy";
    default: return "Indicator";
  }
}

function categoryStyle(cat: string): string {
  switch (cat) {
    case "bot": return "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10";
    case "education": return "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10";
    case "strategy": return "border-violet-400/30 text-violet-300 bg-violet-500/10";
    default: return "border-blue-400/30 text-blue-300 bg-blue-500/10";
  }
}

/* ------------------------------------------------------------------ */
/*  Page Component                                                      */
/* ------------------------------------------------------------------ */

export default function MarketplaceDetailClient({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { user: _user, isLoggedIn, canBuyOnMarketplace, isPro, isPremium } = useUser();
  const { t } = useI18n();
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [renting, setRenting] = useState(false);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [perfData, setPerfData] = useState<PerformanceData | null>(null);

  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(id);
    }
  }, [toast]);

  useEffect(() => {
    const fetchItem = async () => {
      setLoading(true);
      try {
        const data = await fetcher<ItemDetail>(`/api/marketplace/indicators/${slug}`);
        setItem(data);
        // Fetch performance data in parallel
        try {
          const listingType = data.category === "bot" ? "bot" : data.category === "strategy" ? "strategy" : "indicator";
          const perf = await fetcher<PerformanceData>(`/api/marketplace/${listingType}/${slug}/performance`);
          setPerfData(perf);
        } catch { /* performance data is optional */ }
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setNotFound(true);
        }
      } finally {
        setLoading(false);
      }
    };
    fetchItem();
  }, [slug]);

  const handleBuy = async () => {
    if (!isLoggedIn) { setToast("Please sign in to purchase."); return; }
    if (!canBuyOnMarketplace) { setToast("Upgrade to Pro or Premium to buy items."); return; }
    if (!item) return;
    setPurchasing(true);
    try {
      await postApi("/api/marketplace/buy", {
        listingType: item.category === "bot" ? "bot" : "indicator",
        listingSlug: item.slug,
      });
      setToast("Purchase complete!");
      const refreshed = await fetcher<ItemDetail>(`/api/marketplace/indicators/${slug}`);
      setItem(refreshed);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Purchase failed";
      setToast(msg);
    } finally {
      setPurchasing(false);
    }
  };

  const handleRent = async () => {
    if (!isLoggedIn) { setToast("Please sign in to rent."); return; }
    if (!canBuyOnMarketplace) { setToast("Upgrade to Pro or Premium to rent items."); return; }
    if (!item) return;
    setRenting(true);
    try {
      await postApi("/api/marketplace/rent", {
        listingType: item.category === "bot" ? "bot" : "indicator",
        listingSlug: item.slug,
        rentDays: 30,
      });
      setToast("Rental activated for 30 days!");
      const refreshed = await fetcher<ItemDetail>(`/api/marketplace/indicators/${slug}`);
      setItem(refreshed);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Rental failed";
      setToast(msg);
    } finally {
      setRenting(false);
    }
  };

  const handlePurchase = async () => {
    if (!isLoggedIn) { setToast("Please sign in to purchase."); return; }
    if (!item) return;
    if (item.isFree) {
      setPurchasing(true);
      try {
        await postApi("/api/marketplace/purchase", { indicatorSlug: item.slug, paymentRef: "free" });
        setToast("Item activated!");
        try {
          const refreshed = await fetcher<ItemDetail>(`/api/marketplace/indicators/${slug}`);
          setItem(refreshed);
        } catch { /* ignore refresh failure */ }
      } catch (err) {
        setToast(err instanceof Error ? err.message : "Activation failed");
      } finally {
        setPurchasing(false);
      }
    } else {
      setShowPurchaseModal(true);
    }
  };

  const handleReviewSubmit = async (rating: number, comment: string) => {
    if (!item) return;
    await postApi("/api/marketplace/review", { indicatorSlug: item.slug, rating, reviewText: comment });
    setToast("Review submitted!");
    // Refresh reviews
    try {
      const refreshed = await fetcher<ItemDetail>(`/api/marketplace/indicators/${slug}`);
      setItem(refreshed);
    } catch { /* ignore */ }
  };

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
        <Navbar />
        <main className="flex-grow flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
        </main>
        <Footer />
      </div>
    );
  }

  if (notFound || !item) {
    return (
      <div className="flex flex-col min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
        <Navbar />
        <main className="flex-grow flex flex-col items-center justify-center gap-4">
          <p className="text-2xl font-bold" style={{ color: "var(--u2-text-primary)" }}>Product Not Found</p>
          <Button variant="outline" render={<Link href="/marketplace" />}>Back to Marketplace</Button>
        </main>
        <Footer />
      </div>
    );
  }

  const reviews = item.reviews || [];

  return (
    <div className="flex flex-col min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
      <Navbar />

      <main className="flex-grow">
        {/* Hero banner */}
        <div
          className="w-full border-b"
          style={{
            background: `linear-gradient(135deg, var(--u2-surface-raised) 0%, var(--u2-surface-base) 100%)`,
            borderColor: "var(--u2-border-subtle)",
          }}
        >
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs mb-6" style={{ color: "var(--u2-text-muted)" }}>
              <Link href="/marketplace" className="hover:text-[var(--u2-text-secondary)] transition-colors">Marketplace</Link>
              <span>/</span>
              <span style={{ color: "var(--u2-text-secondary)" }}>{item.name}</span>
            </div>

            <div className="flex items-start gap-5">
              {/* Large icon */}
              <div
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center text-4xl sm:text-5xl flex-shrink-0 border"
                style={{ background: "var(--u2-surface-overlay)", borderColor: "var(--u2-border-subtle)" }}
              >
                {item.iconEmoji}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge variant="outline" className={`text-[10px] ${categoryStyle(item.category)}`}>
                    {categoryLabel(item.category)}
                  </Badge>
                  {item.minPlan !== "free" && (
                    <Badge variant="outline" className={item.minPlan === "premium" ? "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10 text-[10px]" : "border-blue-400/30 text-blue-300 bg-blue-500/10 text-[10px]"}>
                      {item.minPlan.toUpperCase()}+
                    </Badge>
                  )}
                  {item.isFree && (
                    <Badge variant="outline" className="border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10 text-[10px]">
                      Free
                    </Badge>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">
                  {item.name}
                </h1>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  <span>by <span style={{ color: "var(--u2-text-secondary)" }}>{item.creatorDisplayName || item.provider}</span></span>
                  {item.ratingAvg > 0 && (
                    <>
                      <span>·</span>
                      <div className="flex items-center gap-1.5">
                        <StarRating value={item.ratingAvg} readonly size="sm" />
                        <span className="text-xs">{item.ratingAvg.toFixed(1)} ({item.ratingCount})</span>
                      </div>
                    </>
                  )}
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                    </svg>
                    {item.downloadCount.toLocaleString()} users
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left / Main */}
            <div className="lg:col-span-2 space-y-6">
              {/* Preview image */}
              {item.previewImage && (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--u2-border-subtle)" }}>
                  <Image src={item.previewImage} alt={`${item.name} preview`} width={960} height={540} className="w-full object-cover" priority />
                </div>
              )}

              {/* Description */}
              <Card style={{ borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
                <CardHeader>
                  <CardTitle className="text-base">About this product</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--u2-text-secondary)" }}>
                    {item.description || "No description provided."}
                  </p>
                  {(item.features || []).length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {item.features.map((f, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm" style={{ color: "var(--u2-text-secondary)" }}>
                          <span className="text-[#00ff88]">&#10003;</span>
                          {f}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              {/* Performance Summary Card */}
              {perfData && (perfData.livePerformance || (perfData.backtests && perfData.backtests.length > 0)) && (() => {
                const live = perfData.livePerformance;
                const bt = perfData.backtests?.[0];
                const winRate = live?.winRate ?? bt?.winRate ?? null;
                const worstDrawdown = live?.worstDrawdown ?? bt?.maxDrawdown ?? null;
                const sharpeRatio = bt?.sharpeRatio ?? null;
                const profitFactor = bt?.profitFactor ?? null;
                const totalTrades = live?.totalTrades ?? bt?.totalTrades ?? null;
                const riskScoreVal = calculateRiskScore({ worstDrawdown, sharpeRatio, winRate });

                return (
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 mb-6">
                    <h3 className="text-sm font-bold text-white mb-4">📊 {t("marketplace.performanceSummary")}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      {/* Success Rate */}
                      <div>
                        <p className="text-xs text-slate-500 mb-2">{t("marketplace.successRate")}</p>
                        {winRate != null ? (
                          <>
                            <div className="w-full h-3 rounded-full bg-white/[0.06] overflow-hidden mb-1">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] to-[#00ff88]"
                                style={{ width: `${Math.min(100, normalizeWinRate(winRate))}%` }}
                              />
                            </div>
                            <p className="text-lg font-bold text-white tabular-nums">{normalizeWinRate(winRate).toFixed(1)}%</p>
                            {totalTrades != null && (
                              <p className="text-[10px] text-slate-500">
                                {t("marketplace.basedOnTrades").replace("{count}", String(totalTrades))}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-sm text-slate-600">{t("marketplace.noData")}</p>
                        )}
                      </div>
                      {/* Risk Assessment */}
                      <div>
                        <p className="text-xs text-slate-500 mb-2">{t("marketplace.riskScore")}</p>
                        {riskScoreVal != null ? (() => {
                          const level = getRiskLevel(riskScoreVal);
                          const color = getRiskColor(level);
                          return (
                            <>
                              <div className="flex items-center gap-1 mb-1">
                                {Array.from({ length: 10 }).map((_, i) => (
                                  <div
                                    key={i}
                                    className="w-3 h-3 rounded-sm"
                                    style={{ backgroundColor: i < riskScoreVal ? color : "rgba(255,255,255,0.06)" }}
                                  />
                                ))}
                              </div>
                              <p className="text-lg font-bold tabular-nums" style={{ color }}>
                                {riskScoreVal}/10
                              </p>
                              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color }}>
                                {t(`marketplace.risk${level.charAt(0).toUpperCase() + level.slice(1)}`)}
                              </p>
                            </>
                          );
                        })() : (
                          <p className="text-sm text-slate-600">{t("marketplace.noData")}</p>
                        )}
                      </div>
                    </div>
                    {/* Key Metrics Row */}
                    <div className="flex items-center gap-4 mt-4 pt-4 border-t border-white/[0.06] text-xs text-slate-400 flex-wrap">
                      <span>{t("marketplace.keyMetrics")}:</span>
                      {sharpeRatio != null && <span>Sharpe: <span className="text-white font-bold">{sharpeRatio.toFixed(2)}</span></span>}
                      {worstDrawdown != null && <span>Max DD: <span className="text-[#ffaa00] font-bold">{normalizeDrawdown(worstDrawdown).toFixed(1)}%</span></span>}
                      {profitFactor != null && <span>PF: <span className="text-white font-bold">{profitFactor.toFixed(2)}</span></span>}
                    </div>
                  </div>
                );
              })()}

              {/* Performance Metrics */}
              {perfData && (
                <Card style={{ borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <span className="text-[#00f0ff]">📊</span>
                      Real Performance Data
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {/* Bot live performance */}
                    {perfData.livePerformance && (
                      <div className="space-y-3 mb-4">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                          Live Performance (Last {perfData.livePerformance.period})
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {[
                            { label: "Win Rate", value: `${perfData.livePerformance.winRate}%`, color: perfData.livePerformance.winRate >= 50 ? "#00ff88" : "#ff3366" },
                            { label: "Total PnL", value: `$${perfData.livePerformance.totalPnlUsd.toLocaleString()}`, color: perfData.livePerformance.totalPnlUsd >= 0 ? "#00ff88" : "#ff3366" },
                            { label: "Total Trades", value: perfData.livePerformance.totalTrades.toString(), color: "#00f0ff" },
                            { label: "Max Drawdown", value: `${(perfData.livePerformance.worstDrawdown * 100).toFixed(1)}%`, color: "#ffaa00" },
                          ].map((m) => (
                            <div key={m.label} className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                              <p className="text-[10px] text-slate-400 mb-1">{m.label}</p>
                              <p className="text-sm font-bold tabular-nums" style={{ color: m.color }}>{m.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Bot backtest results */}
                    {perfData.backtestResults && (
                      <div className="space-y-3 mb-4">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Backtest Results</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {Object.entries(perfData.backtestResults).map(([key, val]) => (
                            <div key={key} className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                              <p className="text-[10px] text-slate-400 mb-1 capitalize">{key.replace(/([A-Z])/g, " $1").trim()}</p>
                              <p className="text-sm font-bold tabular-nums text-white">
                                {typeof val === "number" ? (val < 1 && val > -1 ? `${(val * 100).toFixed(1)}%` : val.toFixed(2)) : String(val)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Strategy backtests */}
                    {perfData.backtests && perfData.backtests.length > 0 && (
                      <div className="space-y-3">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                          Recent Backtests ({perfData.backtestCount})
                        </p>
                        <div className="space-y-2">
                          {perfData.backtests.map((bt, i) => (
                            <div key={i} className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <span className="text-xs text-slate-400">{bt.symbol} · {bt.timeframe}</span>
                              </div>
                              <div className="flex items-center gap-4 text-xs tabular-nums">
                                <span className={bt.totalReturn >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}>
                                  {bt.totalReturn >= 0 ? "+" : ""}{(bt.totalReturn * 100).toFixed(1)}%
                                </span>
                                {bt.sharpeRatio != null && (
                                  <span className="text-slate-400">SR {bt.sharpeRatio.toFixed(2)}</span>
                                )}
                                {bt.winRate != null && (
                                  <span className="text-slate-400">WR {(bt.winRate * 100).toFixed(0)}%</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Indicator stats */}
                    {perfData.downloadCount != null && !perfData.livePerformance && !perfData.backtests && (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                          <p className="text-[10px] text-slate-400 mb-1">Downloads</p>
                          <p className="text-sm font-bold text-white tabular-nums">{perfData.downloadCount?.toLocaleString()}</p>
                        </div>
                        <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                          <p className="text-[10px] text-slate-400 mb-1">Rating</p>
                          <p className="text-sm font-bold text-[#ffaa00] tabular-nums">{perfData.ratingAvg?.toFixed(1)} / 5</p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Reviews */}
              <Card style={{ borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
                <CardHeader>
                  <CardTitle className="text-base">Reviews ({reviews.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {reviews.length === 0 ? (
                    <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>No reviews yet. Be the first to review!</p>
                  ) : (
                    reviews.map((r) => (
                      <div key={r.id} className="space-y-1 pb-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium" style={{ color: "var(--u2-text-primary)" }}>{r.displayName}</span>
                          <span className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>
                            {new Date(r.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <StarRating value={r.rating} readonly size="sm" />
                        {r.comment && (
                          <p className="text-sm mt-1" style={{ color: "var(--u2-text-secondary)" }}>{r.comment}</p>
                        )}
                      </div>
                    ))
                  )}

                  {/* Review form */}
                  {isLoggedIn ? (
                    <div className="pt-4" style={{ borderTop: reviews.length > 0 ? "1px solid var(--u2-border-subtle)" : undefined }}>
                      <h4 className="text-sm font-semibold mb-4" style={{ color: "var(--u2-text-primary)" }}>Write a Review</h4>
                      <ReviewForm onSubmit={handleReviewSubmit} />
                    </div>
                  ) : (
                    <p className="text-sm pt-2" style={{ color: "var(--u2-text-muted)" }}>
                      <Link href="/auth" className="text-[#00f0ff] hover:underline">Sign in</Link> to write a review.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right / Purchase */}
            <div className="space-y-4 lg:sticky lg:top-6 self-start">
              <div
                className="rounded-xl overflow-hidden"
                style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
              >
                {/* Price header */}
                <div className="p-5" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                  {item.isFree ? (
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold text-[#00ff88]">Free</span>
                      <span className="text-xs text-[#00ff88]">— no cost</span>
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold" style={{ color: "var(--u2-text-primary)" }}>${item.priceUsd}</span>
                      {item.isSubscription && <span className="text-sm" style={{ color: "var(--u2-text-muted)" }}>/month</span>}
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-4">
                  {/* CTA buttons */}
                  {item.isOwned ? (
                    <Button className="w-full bg-[#00ff88] text-black font-bold hover:bg-[#00ff88]/80 py-3" render={<Link href="/indicators" />}>
                      <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Use Now
                    </Button>
                  ) : item.isFree ? (
                    <Button
                      className="w-full font-bold py-3 transition-all hover:scale-[1.02] active:scale-[0.98] bg-[#00ff88] text-black hover:bg-[#00ff88]/90"
                      disabled={purchasing}
                      onClick={handlePurchase}
                    >
                      {purchasing ? (
                        <span className="flex items-center gap-2 justify-center">
                          <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                          Activating…
                        </span>
                      ) : "Activate Free"}
                    </Button>
                  ) : canBuyOnMarketplace ? (
                    <div className="space-y-2">
                      <Button
                        className="w-full font-bold py-3 transition-all hover:scale-[1.02] active:scale-[0.98] bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black"
                        disabled={purchasing}
                        onClick={handleBuy}
                      >
                        {purchasing ? (
                          <span className="flex items-center gap-2 justify-center">
                            <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                            Processing…
                          </span>
                        ) : `Buy — $${item.priceUsd}`}
                      </Button>
                      <Button
                        className="w-full font-medium py-2.5 border border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1] rounded-xl"
                        disabled={renting}
                        onClick={handleRent}
                      >
                        {renting ? (
                          <span className="flex items-center gap-2 justify-center">
                            <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                            Processing…
                          </span>
                        ) : `Rent 30 days — $${Math.max(1, Math.round(item.priceUsd * 0.4))}`}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      className="w-full font-bold py-3 border border-[#ffaa00]/30 bg-[#ffaa00]/10 text-[#ffaa00] hover:bg-[#ffaa00]/20"
                      render={<Link href="/pricing" />}
                    >
                      Upgrade to Buy — Pro or Premium Required
                    </Button>
                  )}

                  {!item.isOwned && !item.isFree && canBuyOnMarketplace && (
                    <p className="text-[10px] text-center" style={{ color: "var(--u2-text-muted)" }}>
                      Secure payment · 20% platform fee · Seller receives 80%
                    </p>
                  )}

                  {/* Meta info */}
                  <div className="space-y-2.5 pt-2" style={{ borderTop: "1px solid var(--u2-border-subtle)" }}>
                    {[
                      { label: "Category", value: categoryLabel(item.category) },
                      { label: "Required plan", value: item.minPlan.toUpperCase() },
                      { label: "Users", value: item.downloadCount.toLocaleString() },
                      { label: "Creator", value: item.creatorDisplayName || item.provider },
                    ].map((row) => (
                      <div key={row.label} className="flex justify-between text-xs">
                        <span style={{ color: "var(--u2-text-muted)" }}>{row.label}</span>
                        <span className="font-medium" style={{ color: "var(--u2-text-secondary)" }}>{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Trust badges */}
              <div className="rounded-xl p-4 space-y-2" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
                {[
                  { icon: "🔒", text: "Secure payment processing" },
                  { icon: "✅", text: "Instant access after purchase" },
                  { icon: "💬", text: "Community support included" },
                ].map((b) => (
                  <div key={b.text} className="flex items-center gap-2.5 text-xs" style={{ color: "var(--u2-text-muted)" }}>
                    <span>{b.icon}</span>
                    <span>{b.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {item && showPurchaseModal && (
        <PurchaseModal
          isOpen={showPurchaseModal}
          onClose={() => setShowPurchaseModal(false)}
          itemSlug={item.slug}
          itemName={item.name}
          priceUsd={item.priceUsd}
          category={item.category}
          onSuccess={async () => {
            setToast("Purchase complete!");
            try {
              const refreshed = await fetcher<ItemDetail>(`/api/marketplace/indicators/${slug}`);
              setItem(refreshed);
            } catch { /* ignore refresh failure */ }
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] px-5 py-3 text-sm shadow-xl" style={{ color: "var(--u2-text-primary)" }}>
          {toast}
        </div>
      )}

      <Footer />
    </div>
  );
}
