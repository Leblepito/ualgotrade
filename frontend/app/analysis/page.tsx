"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getAccessToken, getMe, type MeResult } from "@/lib/auth";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

interface DailyAnalysis {
  id: string;
  symbol: string;
  timeframe: string;
  analysisDate: string;
  smcBias: string | null;
  elliottTrend: string | null;
  entryZones: EntryZone[] | null;
  riskLevel: string;
  summary: { en?: string; tr?: string } | null;
  aiCommentary: string | null;
  hasAccess: boolean;
  isBlurred: boolean;
  requiredPlan: string;
  createdAt: string;
}

interface EntryZone {
  type: string;
  priceLow: number;
  priceHigh: number;
  confidence: number;
  reasons: string[];
  stopLoss: number | null;
  targets: number[];
}

/* ------------------------------------------------------------------ */
/*  API                                                                 */
/* ------------------------------------------------------------------ */

const API_BASE = typeof window !== "undefined"
  ? process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080"
  : "";

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export default function DailyAnalysisPage() {
  const [analyses, setAnalyses] = useState<DailyAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<MeResult | null>(null);
  const [selectedSymbol, setSelectedSymbol] = useState("BTCUSDT");
  const [selectedAnalysis, setSelectedAnalysis] = useState<DailyAnalysis | null>(null);

  const SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT"];

  useEffect(() => {
    getMe().then(setUser).catch(() => {});
  }, []);

  const fetchAnalyses = useCallback(async () => {
    setLoading(true);
    try {
      const token = getAccessToken();
      if (!token) {
        setLoading(false);
        return;
      }
      const res = await fetch(
        `${API_BASE}/api/daily-analysis?symbol=${selectedSymbol}&limit=7`,
        { headers: { Authorization: `Bearer ${token}` }, credentials: "include" }
      );
      if (res.ok) {
        const data = await res.json();
        setAnalyses(data.analyses || []);
      }
    } catch {
      setAnalyses([]);
    } finally {
      setLoading(false);
    }
  }, [selectedSymbol]);

  useEffect(() => {
    fetchAnalyses();
  }, [fetchAnalyses]);

  const biasColor = (bias: string | null) => {
    if (!bias) return "text-slate-400";
    if (bias === "bullish") return "text-emerald-400";
    if (bias === "bearish") return "text-rose-400";
    return "text-amber-400";
  };

  const biasEmoji = (bias: string | null) => {
    if (!bias) return "➖";
    if (bias === "bullish") return "🟢";
    if (bias === "bearish") return "🔴";
    return "🟡";
  };

  const riskBadge = (risk: string) => {
    if (risk === "low") return "bg-emerald-500/20 text-emerald-300";
    if (risk === "high") return "bg-rose-500/20 text-rose-300";
    return "bg-amber-500/20 text-amber-300";
  };

  return (
    <div className="flex flex-col min-h-screen bg-black">
      <Navbar />

      <main className="flex-grow">
        <div className="relative">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent pointer-events-none" />

          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 mb-8">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                  Premium Feature
                </div>
                <h1 className="mt-4 text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  Daily AI Analysis
                </h1>
                <p className="mt-3 text-sm text-slate-400 max-w-xl">
                  AI-generated SMC + Elliott Wave analysis with potential entry zones.
                  Updated daily for major crypto pairs.
                </p>
              </div>
            </div>

            {/* Disclaimer */}
            <div className="mb-8 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
              <p className="text-xs text-amber-300">
                <strong>Disclaimer:</strong> This analysis is for educational and informational purposes only.
                It does NOT constitute investment advice. Always do your own research (DYOR).
                Past performance does not guarantee future results.
              </p>
            </div>

            {/* Symbol Selector */}
            <div className="flex items-center gap-2 mb-6">
              {SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  onClick={() => setSelectedSymbol(sym)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    selectedSymbol === sym
                      ? "bg-amber-500/20 border border-amber-500/30 text-amber-300"
                      : "bg-white/5 border border-white/10 text-slate-400 hover:text-white"
                  }`}
                >
                  {sym.replace("USDT", "")}
                </button>
              ))}
            </div>

            {/* Login Required */}
            {!user && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
                <div className="text-4xl mb-4">🔒</div>
                <h3 className="text-lg font-bold text-white mb-2">Sign in to view analyses</h3>
                <p className="text-sm text-slate-400 mb-4">Daily analysis is a Premium feature.</p>
                <Link
                  href="/auth"
                  className="rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 px-6 py-2.5 text-sm font-semibold text-white"
                >
                  Sign In
                </Link>
              </div>
            )}

            {/* Analyses List */}
            {user && (
              <div className="grid gap-4">
                {loading ? (
                  <div className="text-center py-10">
                    <div className="animate-spin text-3xl mb-3">⏳</div>
                    <p className="text-slate-400">Loading analysis...</p>
                  </div>
                ) : analyses.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
                    <div className="text-4xl mb-4">📊</div>
                    <h3 className="text-lg font-bold text-white mb-2">No analysis available yet</h3>
                    <p className="text-sm text-slate-400">
                      Daily analyses for {selectedSymbol} will appear here once generated.
                    </p>
                  </div>
                ) : (
                  analyses.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-2xl border p-5 transition-colors cursor-pointer ${
                        a.isBlurred
                          ? "border-white/10 bg-white/5 opacity-75"
                          : "border-white/10 bg-white/5 hover:border-amber-500/20"
                      }`}
                      onClick={() => !a.isBlurred && setSelectedAnalysis(a)}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <span className="text-lg">{biasEmoji(a.smcBias)}</span>
                          <div>
                            <div className="text-sm font-bold text-white">{a.symbol}</div>
                            <div className="text-[10px] text-slate-400">
                              {new Date(a.analysisDate).toLocaleDateString()} &middot; {a.timeframe}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold ${biasColor(a.smcBias)}`}>
                            {a.smcBias?.toUpperCase() || "N/A"}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full ${riskBadge(a.riskLevel)}`}>
                            {a.riskLevel} risk
                          </span>
                        </div>
                      </div>

                      {/* Elliott trend */}
                      {a.elliottTrend && (
                        <div className="text-xs text-slate-400 mb-2">
                          Elliott: <span className="text-slate-200">{a.elliottTrend.replace(/_/g, " ")}</span>
                        </div>
                      )}

                      {/* Entry zones preview */}
                      {a.entryZones && a.entryZones.length > 0 && !a.isBlurred ? (
                        <div className="space-y-2">
                          {a.entryZones.map((zone, i) => (
                            <div
                              key={i}
                              className={`rounded-lg px-3 py-2 text-xs ${
                                zone.type === "long" ? "bg-emerald-500/10 border border-emerald-500/20" : "bg-rose-500/10 border border-rose-500/20"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className={`font-bold ${zone.type === "long" ? "text-emerald-300" : "text-rose-300"}`}>
                                  {zone.type.toUpperCase()} Zone
                                </span>
                                <span className="text-slate-300">
                                  ${zone.priceLow.toLocaleString()} - ${zone.priceHigh.toLocaleString()}
                                </span>
                              </div>
                              <div className="mt-1 text-slate-400">
                                Confidence: {(zone.confidence * 100).toFixed(0)}% &middot;
                                SL: ${zone.stopLoss?.toLocaleString()} &middot;
                                TP: {zone.targets?.map((t) => `$${t.toLocaleString()}`).join(", ")}
                              </div>
                              <div className="mt-1 text-slate-500">{zone.reasons?.join(" | ")}</div>
                            </div>
                          ))}
                        </div>
                      ) : a.isBlurred ? (
                        <div className="rounded-lg bg-white/5 p-4 text-center blur-sm select-none">
                          <p className="text-xs text-slate-400">Entry zone data blurred for Premium users only</p>
                        </div>
                      ) : null}

                      {a.isBlurred && (
                        <div className="mt-3 text-center">
                          <Link
                            href="/pricing"
                            className="text-xs text-amber-400 hover:text-amber-300"
                          >
                            Upgrade to {a.requiredPlan} to unlock full analysis →
                          </Link>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
