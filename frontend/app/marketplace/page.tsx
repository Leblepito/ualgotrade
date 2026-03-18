"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { apiBaseUrl } from "@/lib/publicEnv";
import { Footer } from "@/components/Footer";
import { useUser } from "@/hooks/useUser";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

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

type CategoryFilter = "all" | "bot" | "strategy" | "indicator" | "education";

/* ------------------------------------------------------------------ */
/*  Algo Bot Catalog (frontend-defined until backend is ready)          */
/* ------------------------------------------------------------------ */

const ALGO_BOTS: MarketplaceItem[] = [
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
    previewImage: null,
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
    previewImage: null,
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
    previewImage: null,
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
    previewImage: null,
    features: ["SMC-aware grids", "Auto rebalance", "Multiple pairs", "Low risk mode", "Spot only (no leverage)"],
    ratingAvg: 4.1,
    ratingCount: 15,
    downloadCount: 67,
    isOwned: false,
  },
];

const EDU_PACKS: MarketplaceItem[] = [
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
    previewImage: null,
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
    previewImage: null,
    features: ["15 lessons", "Wave counting practice", "Case studies", "Lifetime access"],
    ratingAvg: 4.6,
    ratingCount: 18,
    downloadCount: 134,
    isOwned: false,
  },
];

/* ------------------------------------------------------------------ */
/*  Star Rating display (read-only)                                     */
/* ------------------------------------------------------------------ */

function StarDisplay({ rating }: { rating: number }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} className={`w-3.5 h-3.5 ${i <= full ? "text-[#ffaa00]" : half && i === full + 1 ? "text-[#ffaa00]/60" : "text-[var(--u2-border-subtle)]"}`} fill="currentColor" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
      <span className="text-[10px] ml-1" style={{ color: "var(--u2-text-muted)" }}>{rating.toFixed(1)}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Category badge color map                                            */
/* ------------------------------------------------------------------ */

function categoryStyle(cat: string): string {
  switch (cat) {
    case "bot": return "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10";
    case "education": return "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10";
    case "strategy": return "border-violet-400/30 text-violet-300 bg-violet-500/10";
    default: return "border-blue-400/30 text-blue-300 bg-blue-500/10";
  }
}

function categoryLabel(cat: string): string {
  switch (cat) {
    case "bot": return "Algo Bot";
    case "education": return "Education";
    case "strategy": return "Strategy";
    default: return "Indicator";
  }
}

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

const API_BASE = apiBaseUrl();

export default function MarketplacePage() {
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [searchRaw, setSearchRaw] = useState("");
  const [search, setSearch] = useState("");
  const [indicators, setIndicators] = useState<MarketplaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useUser();
  const [toast, setToast] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearch(searchRaw), 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchRaw]);

  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(id);
    }
  }, [toast]);

  const fetchIndicators = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/marketplace/indicators`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setIndicators(data);
      }
    } catch {
      setIndicators([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchIndicators(); }, [fetchIndicators]);

  const allItems: MarketplaceItem[] = [
    ...indicators,
    ...ALGO_BOTS,
    ...EDU_PACKS,
  ];

  const filtered = allItems.filter((item) => {
    const matchCat = category === "all" || item.category === category;
    const q = search.toLowerCase();
    const matchSearch = !q || item.name.toLowerCase().includes(q) || (item.description || "").toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const handlePurchase = (item: MarketplaceItem) => {
    if (!user) { setToast("Please sign in to purchase."); return; }
    setToast(`${item.name} — payment integration coming soon!`);
  };

  const CATEGORIES: { id: CategoryFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "bot", label: "Bot" },
    { id: "strategy", label: "Strategy" },
    { id: "indicator", label: "Indicator" },
    { id: "education", label: "Education" },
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
                  Purchase indicators, algorithmic trading bots, and education packs. All products unlock based on your membership tier.
                </p>
              </div>
              <div className="flex flex-col items-end gap-3">
                {user && (
                  <div className="flex items-center gap-2 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-overlay)] px-4 py-2">
                    <span className="text-xs text-[var(--u2-text-secondary)]">Your plan:</span>
                    <Badge variant={user.planCode === "premium" ? "default" : user.planCode === "pro" ? "secondary" : "outline"}>
                      {(user.planCode || "free").toUpperCase()}
                    </Badge>
                  </div>
                )}
                <Button
                  className="bg-violet-600 text-white hover:bg-violet-500"
                  render={<Link href="/marketplace/publish" />}
                >
                  + Publish
                </Button>
              </div>
            </div>

            {/* Search + Category filters */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <div className="flex-1">
                <Input
                  placeholder="Search products..."
                  value={searchRaw}
                  onChange={(e) => setSearchRaw(e.target.value)}
                  className="w-full"
                />
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCategory(c.id)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all border ${
                      category === c.id
                        ? "bg-violet-500/20 border-violet-500/30 text-violet-300"
                        : "bg-[var(--u2-surface-overlay)] border-[var(--u2-border-subtle)] text-[var(--u2-text-secondary)] hover:text-[var(--u2-text-primary)] hover:bg-[var(--u2-surface-hover)]"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Products Grid */}
            {loading ? (
              <div className="text-center py-20">
                <div className="w-8 h-8 border-2 border-violet-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-[var(--u2-text-secondary)]">Loading products...</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-[var(--u2-text-secondary)]">No products found{search ? ` for "${search}"` : ""}.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filtered.map((item) => (
                  <Card
                    key={item.id || item.slug}
                    className="flex flex-col hover:ring-1 hover:ring-violet-500/30 transition-all"
                    style={{ borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-overlay)" }}
                  >
                    <CardHeader className="gap-2 pb-0">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl">{item.iconEmoji}</span>
                          <div>
                            <CardTitle className="text-sm font-bold" style={{ color: "var(--u2-text-primary)" }}>
                              {item.name}
                            </CardTitle>
                            <Badge variant="outline" className={`mt-1 text-[10px] ${categoryStyle(item.category)}`}>
                              {categoryLabel(item.category)}
                            </Badge>
                          </div>
                        </div>
                        {item.isOwned && (
                          <Badge variant="outline" className="border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10 text-[10px]">
                            OWNED
                          </Badge>
                        )}
                      </div>
                    </CardHeader>

                    <CardContent className="flex-1 pt-3">
                      <p className="text-xs text-[var(--u2-text-secondary)] mb-3 line-clamp-3">
                        {item.description}
                      </p>
                      <div className="flex flex-wrap gap-1 mb-3">
                        {(item.features || []).slice(0, 4).map((f, i) => (
                          <span key={i} className="text-[10px] px-2 py-0.5 rounded-full border border-[var(--u2-border-subtle)] text-[var(--u2-text-secondary)]" style={{ background: "var(--u2-surface-base)" }}>
                            {f}
                          </span>
                        ))}
                        {(item.features || []).length > 4 && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full text-[var(--u2-text-muted)]">
                            +{item.features.length - 4} more
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[var(--u2-text-secondary)]">
                        {item.ratingAvg > 0 && <StarDisplay rating={item.ratingAvg} />}
                        <span>{item.downloadCount} users</span>
                        {item.minPlan !== "free" && (
                          <Badge variant="outline" className={item.minPlan === "premium" ? "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10 text-[10px]" : "border-blue-400/30 text-blue-300 bg-blue-500/10 text-[10px]"}>
                            {item.minPlan.toUpperCase()}+
                          </Badge>
                        )}
                      </div>
                    </CardContent>

                    <CardFooter className="flex items-center justify-between bg-transparent pt-3" style={{ borderTop: "1px solid var(--u2-border-subtle)" }}>
                      <div>
                        {item.isFree ? (
                          <span className="text-lg font-bold font-mono text-[#00ff88]">Free</span>
                        ) : (
                          <div className="flex items-baseline gap-1">
                            <span className="text-lg font-bold font-mono" style={{ color: "var(--u2-text-primary)" }}>${item.priceUsd}</span>
                            {item.isSubscription && <span className="text-[10px] text-[var(--u2-text-secondary)]">/mo</span>}
                          </div>
                        )}
                      </div>
                      {item.isOwned ? (
                        <Button size="sm" variant="outline" render={<Link href="/indicators" />}>
                          Use Now
                        </Button>
                      ) : item.isFree ? (
                        <Button size="sm" className="bg-[#00ff88] text-black hover:bg-[#00ff88]/80" onClick={() => handlePurchase(item)}>
                          Activate
                        </Button>
                      ) : (
                        <Button size="sm" className="bg-gradient-to-r from-violet-500 to-purple-600 text-white hover:from-violet-400 hover:to-purple-500" onClick={() => handlePurchase(item)}>
                          Purchase
                        </Button>
                      )}
                    </CardFooter>
                  </Card>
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
                  </ul>
                </div>
                <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 ring-1 ring-blue-500/20">
                  <div className="text-sm font-bold font-display text-blue-300 mb-2">Pro — <span className="font-mono">$39.99</span>/mo</div>
                  <ul className="text-xs text-[var(--u2-text-secondary)] space-y-1">
                    <li>&#10003; All Free features</li>
                    <li>&#10003; SMC + Elliott indicators</li>
                    <li>&#10003; DCA Grid Bot access</li>
                    <li>&#10003; 50 backtests/day</li>
                    <li>&#10003; Marketplace sell</li>
                  </ul>
                </div>
                <div className="rounded-lg border border-[#ffaa00]/20 bg-[#ffaa00]/5 p-4 ring-1 ring-[#ffaa00]/20">
                  <div className="text-sm font-bold font-display text-amber-300 mb-2">Premium — <span className="font-mono">$59.99</span>/mo</div>
                  <ul className="text-xs text-[var(--u2-text-primary)] space-y-1">
                    <li>&#10003; All Pro features</li>
                    <li>&#10003; All algo bots</li>
                    <li>&#10003; Daily AI analysis</li>
                    <li>&#10003; Unlimited backtests</li>
                    <li>&#10003; Priority support</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] px-5 py-3 text-sm text-[var(--u2-text-primary)] shadow-xl">
          {toast}
        </div>
      )}

      <Footer />
    </div>
  );
}
