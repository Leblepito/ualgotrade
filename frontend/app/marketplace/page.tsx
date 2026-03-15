"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { apiBaseUrl } from "@/lib/publicEnv";
import { Footer } from "@/components/Footer";
import { getAccessToken } from "@/lib/auth";
import { useUser } from "@/hooks/useUser";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

interface MarketplaceItem {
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
}

type Tab = "all" | "indicators" | "bots" | "education";

/* ------------------------------------------------------------------ */
/*  Algo Bot Catalog (frontend-defined until backend is ready)          */
/* ------------------------------------------------------------------ */

const ALGO_BOTS = [
  {
    id: "bot-smc-scalper",
    slug: "smc-scalper",
    name: "SMC Scalper Bot",
    description: "Automated scalping strategy based on Order Block touches and Fair Value Gap fills. Targets 1-3% per trade with tight stop losses.",
    category: "bot",
    provider: "u2algo",
    priceUsd: 79.99,
    isFree: false,
    isSubscription: true,
    minPlan: "premium",
    iconEmoji: "🤖",
    features: ["Auto OB entry", "FVG fill detection", "Dynamic SL/TP", "Binance integration", "Max 10 trades/day"],
    ratingAvg: 4.5,
    ratingCount: 12,
    downloadCount: 48,
    isOwned: false,
  },
  {
    id: "bot-elliott-swing",
    slug: "elliott-swing",
    name: "Elliott Wave Swing Bot",
    description: "Swing trading bot that identifies Elliott Wave 3 entries and rides impulse waves. Holds positions 2-7 days with trailing stops.",
    category: "bot",
    provider: "u2algo",
    priceUsd: 99.99,
    isFree: false,
    isSubscription: true,
    minPlan: "premium",
    iconEmoji: "🌊",
    features: ["Wave 3 detection", "Fibonacci targets", "Trailing stop", "Multi-pair", "Risk sentinel integration"],
    ratingAvg: 4.3,
    ratingCount: 8,
    downloadCount: 31,
    isOwned: false,
  },
  {
    id: "bot-confluence-sniper",
    slug: "confluence-sniper",
    name: "Confluence Sniper Bot",
    description: "Waits for SMC + Elliott Wave + S/R confluence zones, then enters with high-probability setups. Low frequency, high accuracy.",
    category: "bot",
    provider: "u2algo",
    priceUsd: 149.99,
    isFree: false,
    isSubscription: true,
    minPlan: "premium",
    iconEmoji: "🎯",
    features: ["3-indicator confluence", "Auto risk/reward calc", "Telegram signals", "Kill switch", "Performance dashboard"],
    ratingAvg: 4.7,
    ratingCount: 5,
    downloadCount: 19,
    isOwned: false,
  },
  {
    id: "bot-dca-grid",
    slug: "dca-grid",
    name: "Smart DCA Grid Bot",
    description: "Dollar-cost averaging with SMC-aware grid placement. Places buy orders at Order Block zones instead of fixed intervals.",
    category: "bot",
    provider: "u2algo",
    priceUsd: 49.99,
    isFree: false,
    isSubscription: true,
    minPlan: "pro",
    iconEmoji: "📐",
    features: ["SMC-aware grids", "Auto rebalance", "Multiple pairs", "Low risk mode", "Spot only (no leverage)"],
    ratingAvg: 4.1,
    ratingCount: 15,
    downloadCount: 67,
    isOwned: false,
  },
];

/* ------------------------------------------------------------------ */
/*  Education Packs                                                     */
/* ------------------------------------------------------------------ */

const EDU_PACKS = [
  {
    id: "edu-smc-masterclass",
    slug: "smc-masterclass",
    name: "SMC Masterclass Bundle",
    description: "Complete Smart Money Concepts education: Order Blocks, Breaker Blocks, FVG, Liquidity, and Market Structure — 20 lessons with quizzes.",
    category: "education",
    provider: "u2algo",
    priceUsd: 29.99,
    isFree: false,
    isSubscription: false,
    minPlan: "pro",
    iconEmoji: "🎓",
    features: ["20 lessons", "Interactive quizzes", "Certificate", "Lifetime access"],
    ratingAvg: 4.8,
    ratingCount: 22,
    downloadCount: 156,
    isOwned: false,
  },
  {
    id: "edu-elliott-complete",
    slug: "elliott-complete",
    name: "Elliott Wave Complete Guide",
    description: "From basics to multi-degree analysis: impulse waves, corrective patterns, Fibonacci projections, and real-world case studies.",
    category: "education",
    provider: "u2algo",
    priceUsd: 29.99,
    isFree: false,
    isSubscription: false,
    minPlan: "pro",
    iconEmoji: "🌊",
    features: ["15 lessons", "Wave counting practice", "Case studies", "Lifetime access"],
    ratingAvg: 4.6,
    ratingCount: 18,
    downloadCount: 134,
    isOwned: false,
  },
];

/* ------------------------------------------------------------------ */
/*  API                                                                 */
/* ------------------------------------------------------------------ */

const API_BASE = apiBaseUrl();

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export default function MarketplacePage() {
  const [tab, setTab] = useState<Tab>("all");
  const [indicators, setIndicators] = useState<MarketplaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useUser();
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(id);
    }
  }, [toast]);

  const fetchIndicators = useCallback(async () => {
    setLoading(true);
    try {
      const token = getAccessToken();
      const headers: HeadersInit = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/marketplace/indicators`, { headers, credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setIndicators(data);
      }
    } catch {
      // Fallback: use hardcoded data when API is unavailable
      setIndicators([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIndicators();
  }, [fetchIndicators]);

  const allItems: MarketplaceItem[] = [
    ...indicators,
    ...ALGO_BOTS as unknown as MarketplaceItem[],
    ...EDU_PACKS as unknown as MarketplaceItem[],
  ];

  const filtered = tab === "all"
    ? allItems
    : tab === "indicators"
    ? indicators
    : tab === "bots"
    ? ALGO_BOTS as unknown as MarketplaceItem[]
    : EDU_PACKS as unknown as MarketplaceItem[];

  const handlePurchase = async (item: MarketplaceItem) => {
    if (!user) {
      setToast("Please sign in to purchase.");
      return;
    }
    // For now, show coming soon
    setToast(`${item.name} — payment integration coming soon!`);
  };

  const TABS: { id: Tab; label: string; count: number }[] = [
    { id: "all", label: "All Products", count: allItems.length },
    { id: "indicators", label: "Indicators", count: indicators.length },
    { id: "bots", label: "Algo Bots", count: ALGO_BOTS.length },
    { id: "education", label: "Education Packs", count: EDU_PACKS.length },
  ];

  return (
    <div className="flex flex-col min-h-screen" style={{ backgroundColor: "var(--u2-surface-base)" }}>
      <Navbar />

      <main className="flex-grow">
        <div className="relative">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-violet-500/10 via-transparent to-transparent pointer-events-none" />

          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 mb-8">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-overlay)] px-3 py-1 text-[11px] font-semibold text-[var(--u2-text-secondary)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-pulse" />
                  Marketplace
                </div>
                <h1 className="mt-4 text-3xl sm:text-4xl font-bold font-display text-[var(--u2-text-primary)] tracking-tight">
                  Digital Products Store
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[var(--u2-text-secondary)] max-w-xl">
                  Purchase indicators, algorithmic trading bots, and education packs.
                  All products unlock based on your membership tier.
                </p>
              </div>
              {user && (
                <div className="flex items-center gap-2 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-overlay)] px-4 py-2">
                  <span className="text-xs text-[var(--u2-text-secondary)]">Your plan:</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    user.planCode === "premium" ? "bg-[#ffaa00]/20 text-amber-300" :
                    user.planCode === "pro" ? "bg-blue-500/20 text-blue-300" :
                    "bg-[var(--u2-surface-hover)] text-[var(--u2-text-secondary)]"
                  }`}>
                    {user.planCode?.toUpperCase() || "FREE"}
                  </span>
                </div>
              )}
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 mb-8 overflow-x-auto pb-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                    tab === t.id
                      ? "bg-violet-500/20 border border-violet-500/30 text-violet-300"
                      : "bg-[var(--u2-surface-overlay)] border border-[var(--u2-border-subtle)] text-[var(--u2-text-secondary)] hover:text-[var(--u2-text-primary)] hover:bg-[var(--u2-surface-hover)]"
                  }`}
                >
                  {t.label}
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--u2-surface-hover)]">{t.count}</span>
                </button>
              ))}
            </div>

            {/* Products Grid */}
            {loading ? (
              <div className="text-center py-20">
                <div className="animate-spin text-3xl mb-3">⏳</div>
                <p className="text-[var(--u2-text-secondary)]">Loading products...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filtered.map((item) => (
                  <div
                    key={item.id || item.slug}
                    className="flex flex-col rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-overlay)] p-5 hover:border-[var(--u2-border-hover)] transition-colors"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{item.iconEmoji}</span>
                        <div>
                          <h3 className="text-sm font-bold text-[var(--u2-text-primary)]">{item.name}</h3>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                            item.category === "bot" ? "bg-[#ff3366]/20 text-[#ff3366]" :
                            item.category === "education" ? "bg-[#00ff88]/20 text-[#00ff88]" :
                            "bg-blue-500/20 text-blue-300"
                          }`}>
                            {item.category === "bot" ? "Algo Bot" :
                             item.category === "education" ? "Education" :
                             item.category}
                          </span>
                        </div>
                      </div>
                      {item.isOwned && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00ff88]/20 text-[#00ff88] font-bold">
                          OWNED
                        </span>
                      )}
                    </div>

                    {/* Description */}
                    <p className="text-xs text-[var(--u2-text-secondary)] mb-3 flex-1 line-clamp-3">
                      {item.description}
                    </p>

                    {/* Features */}
                    <div className="flex flex-wrap gap-1 mb-3">
                      {(item.features || []).slice(0, 4).map((f, i) => (
                        <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--u2-surface-overlay)] border border-[var(--u2-border-subtle)] text-[var(--u2-text-secondary)]">
                          {f}
                        </span>
                      ))}
                      {(item.features || []).length > 4 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--u2-surface-overlay)] text-[var(--u2-text-muted)]">
                          +{item.features.length - 4} more
                        </span>
                      )}
                    </div>

                    {/* Rating & Downloads */}
                    <div className="flex items-center gap-4 mb-4 text-xs text-[var(--u2-text-secondary)]">
                      {item.ratingAvg > 0 && (
                        <span>{"⭐".repeat(Math.round(item.ratingAvg))} {item.ratingAvg}</span>
                      )}
                      <span>{item.downloadCount} users</span>
                      {item.minPlan !== "free" && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          item.minPlan === "premium" ? "bg-[#ffaa00]/20 text-amber-300" : "bg-blue-500/20 text-blue-300"
                        }`}>
                          {item.minPlan.toUpperCase()}+
                        </span>
                      )}
                    </div>

                    {/* Price & Action */}
                    <div className="flex items-center justify-between pt-3 border-t border-[var(--u2-border-subtle)]">
                      <div>
                        {item.isFree ? (
                          <span className="text-lg font-bold font-mono-nums text-[#00ff88]">Free</span>
                        ) : (
                          <div>
                            <span className="text-lg font-bold font-mono-nums text-[var(--u2-text-primary)]">${item.priceUsd}</span>
                            {item.isSubscription && (
                              <span className="text-[10px] text-[var(--u2-text-secondary)] ml-1">/month</span>
                            )}
                          </div>
                        )}
                      </div>
                      {item.isOwned ? (
                        <Link
                          href="/indicators"
                          className="rounded-lg bg-[var(--u2-surface-hover)] px-4 py-2 text-xs font-semibold text-[var(--u2-text-primary)] hover:bg-[var(--u2-surface-hover)] transition-colors"
                        >
                          Use Now
                        </Link>
                      ) : item.isFree ? (
                        <button
                          onClick={() => handlePurchase(item)}
                          className="rounded-lg bg-[#00ff88] px-4 py-2 text-xs font-semibold text-black hover:bg-[#00ff88]/80 transition-colors"
                        >
                          Activate Free
                        </button>
                      ) : (
                        <button
                          onClick={() => handlePurchase(item)}
                          className="rounded-lg bg-gradient-to-r from-violet-500 to-purple-600 px-4 py-2 text-xs font-semibold text-[var(--u2-text-primary)] hover:from-violet-400 hover:to-purple-500 transition-colors"
                        >
                          Purchase
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Membership Benefits */}
            <div className="mt-12 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-overlay)] p-6">
              <h3 className="text-lg font-bold font-display text-[var(--u2-text-primary)] mb-4">Membership Benefits</h3>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-overlay)] p-4">
                  <div className="text-sm font-bold font-display text-[var(--u2-text-primary)] mb-2">Free</div>
                  <ul className="text-xs text-[var(--u2-text-secondary)] space-y-1">
                    <li>&#10003; S/R Indicator</li>
                    <li>&#10003; Candle Quiz game</li>
                    <li>&#10003; Explorer track (kids)</li>
                    <li className="text-[var(--u2-text-muted)]">&#10007; SMC/Elliott indicators</li>
                    <li className="text-[var(--u2-text-muted)]">&#10007; Algo bots</li>
                    <li className="text-[var(--u2-text-muted)]">&#10007; Daily analysis</li>
                  </ul>
                </div>
                <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 ring-1 ring-blue-500/20">
                  <div className="text-sm font-bold font-display text-blue-300 mb-2">Pro — <span className="font-mono-nums">$39.99</span>/mo</div>
                  <ul className="text-xs text-[var(--u2-text-secondary)] space-y-1">
                    <li>&#10003; All Free features</li>
                    <li>&#10003; SMC + Elliott indicators</li>
                    <li>&#10003; All games & school</li>
                    <li>&#10003; Trader track (teens)</li>
                    <li>&#10003; DCA Grid Bot access</li>
                    <li>&#10003; 20 backtests/day</li>
                  </ul>
                </div>
                <div className="rounded-lg border border-[#ffaa00]/20 bg-[#ffaa00]/5 p-4 ring-1 ring-[#ffaa00]/20">
                  <div className="text-sm font-bold font-display text-amber-300 mb-2">Premium — <span className="font-mono-nums">$59.99</span>/mo</div>
                  <ul className="text-xs text-[var(--u2-text-primary)] space-y-1">
                    <li>&#10003; All Pro features</li>
                    <li>&#10003; Confluence indicators</li>
                    <li>&#10003; All algo bots</li>
                    <li>&#10003; Investor track (adults)</li>
                    <li>&#10003; Daily AI analysis</li>
                    <li>&#10003; 50 backtests/day</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] px-5 py-3 text-sm text-[var(--u2-text-primary)] shadow-xl">
          {toast}
        </div>
      )}

      <Footer />
    </div>
  );
}
