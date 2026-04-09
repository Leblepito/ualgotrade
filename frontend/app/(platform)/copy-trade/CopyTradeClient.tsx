"use client";

import { useState, useMemo } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { useUser } from "@/hooks/useUser";
import { useI18n } from "@/lib/i18n/useI18n";
import { MOCK_LEADERS, MOCK_SUBSCRIPTIONS } from "@/lib/mock/copy-trade";
import type { CopyTradeLeader } from "@/lib/mock/copy-trade";
import { TrendingUp, Users, Award, Shield, ArrowUpRight, Lock } from "lucide-react";

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (!data.length) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const w = 120;
  const h = 32;
  const points = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`).join(" ");
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" points={points} />
    </svg>
  );
}

function LeaderCard({ leader, onFollow, isPro }: { leader: CopyTradeLeader; onFollow: (id: string) => void; isPro: boolean }) {
  const pnlPositive = leader.totalPnlUsdt >= 0;
  const pnlColor = pnlPositive ? "#00ff88" : "#ff3366";

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 hover:border-white/[0.12] transition-all group">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold font-display border"
          style={{ background: `${pnlColor}10`, borderColor: `${pnlColor}30`, color: pnlColor }}
        >
          {leader.avatar}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-white truncate">{leader.displayName}</h3>
            {leader.minPlan === "premium" && (
              <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold">
                PREMIUM
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-500 truncate">{leader.bio}</p>
        </div>
      </div>

      {/* PnL + Sparkline */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-[9px] text-slate-500 uppercase tracking-wider">Total PnL</p>
          <p className="text-lg font-bold font-mono-nums" style={{ color: pnlColor }}>
            {pnlPositive ? "+" : ""}{leader.totalPnlUsdt.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            <span className="text-[10px] text-slate-500 ml-1">USDT</span>
          </p>
        </div>
        <Sparkline data={leader.pnlHistory} color={pnlColor} />
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="text-center px-2 py-1.5 rounded-lg bg-white/[0.03]">
          <p className="text-[9px] text-slate-500">Win Rate</p>
          <p className="text-xs font-bold font-mono-nums text-white">{(leader.winRate * 100).toFixed(0)}%</p>
        </div>
        <div className="text-center px-2 py-1.5 rounded-lg bg-white/[0.03]">
          <p className="text-[9px] text-slate-500">R:R</p>
          <p className="text-xs font-bold font-mono-nums text-[#ffaa00]">{leader.avgRiskReward.toFixed(1)}x</p>
        </div>
        <div className="text-center px-2 py-1.5 rounded-lg bg-white/[0.03]">
          <p className="text-[9px] text-slate-500">Max DD</p>
          <p className="text-xs font-bold font-mono-nums text-[#ff3366]">-{leader.maxDrawdownPct}%</p>
        </div>
      </div>

      {/* Bottom row */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3 text-[10px] text-slate-500">
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {leader.followerCount}
          </span>
          <span>{leader.totalTrades} trades</span>
        </div>
        <div className="flex gap-1">
          {leader.topSymbols.slice(0, 3).map((s) => (
            <span key={s} className="text-[8px] px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-400">
              {s.replace("USDT", "")}
            </span>
          ))}
        </div>
      </div>

      {/* Follow button */}
      {isPro ? (
        <button
          onClick={() => onFollow(leader.id)}
          className="w-full py-2 rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black text-xs font-bold font-display transition-all hover:opacity-90 flex items-center justify-center gap-1.5"
        >
          <ArrowUpRight className="w-3.5 h-3.5" />
          Follow Trader
        </button>
      ) : (
        <button
          className="w-full py-2 rounded-lg border border-white/[0.06] bg-white/[0.03] text-slate-500 text-xs font-bold font-display flex items-center justify-center gap-1.5 cursor-not-allowed"
          disabled
        >
          <Lock className="w-3.5 h-3.5" />
          Pro Required
        </button>
      )}
    </div>
  );
}

type SortKey = "pnl" | "winRate" | "sharpe" | "followers";

export function CopyTradeClient() {
  const { isPro } = useUser();
  const { t } = useI18n();
  const [tab, setTab] = useState("leaderboard");
  const [sortBy, setSortBy] = useState<SortKey>("pnl");

  const sortedLeaders = useMemo(() => {
    const sorted = [...MOCK_LEADERS];
    switch (sortBy) {
      case "pnl": sorted.sort((a, b) => b.totalPnlUsdt - a.totalPnlUsdt); break;
      case "winRate": sorted.sort((a, b) => b.winRate - a.winRate); break;
      case "sharpe": sorted.sort((a, b) => b.sharpeRatio - a.sharpeRatio); break;
      case "followers": sorted.sort((a, b) => b.followerCount - a.followerCount); break;
    }
    return sorted;
  }, [sortBy]);

  const handleFollow = (leaderId: string) => {
    // TODO: integrate with backend when CopyTradeController exists
    console.log("Follow leader:", leaderId);
  };

  return (
    <div className="flex flex-col min-h-screen" style={{ backgroundColor: "var(--u2-trade-surface, #0a0a0f)" }}>
      <Navbar />
      <main className="flex-grow">
        <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight font-display">
                Copy <span className="text-[#00f0ff]">Trade</span>
              </h1>
              <p className="mt-0.5 text-[10px] text-slate-500 uppercase tracking-widest">
                Follow top traders &middot; Auto-copy positions &middot; Custom risk controls
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03]">
                <Shield className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span className="text-[10px] text-slate-400">Risk-controlled copying</span>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <Tabs value={tab} onValueChange={setTab} className="mb-6">
            <TabsList variant="line" className="mb-6">
              <TabsTrigger value="leaderboard">
                <Award className="w-3.5 h-3.5 mr-1.5" />
                Leaderboard
              </TabsTrigger>
              <TabsTrigger value="subscriptions">
                <Users className="w-3.5 h-3.5 mr-1.5" />
                My Subscriptions
              </TabsTrigger>
              <TabsTrigger value="trades">
                <TrendingUp className="w-3.5 h-3.5 mr-1.5" />
                Copied Trades
              </TabsTrigger>
            </TabsList>

            {/* Leaderboard Tab */}
            <TabsContent value="leaderboard">
              {/* Sort controls */}
              <div className="flex gap-2 mb-5">
                {([
                  { key: "pnl", label: "Total PnL" },
                  { key: "winRate", label: "Win Rate" },
                  { key: "sharpe", label: "Sharpe Ratio" },
                  { key: "followers", label: "Followers" },
                ] as { key: SortKey; label: string }[]).map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setSortBy(key)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold font-display border transition-all ${
                      sortBy === key
                        ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                        : "border-white/[0.06] bg-white/[0.02] text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Leader grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedLeaders.map((leader, i) => (
                  <div key={leader.id} className="animate-stagger-in" style={{ animationDelay: `${i * 0.05}s` }}>
                    <LeaderCard leader={leader} onFollow={handleFollow} isPro={isPro} />
                  </div>
                ))}
              </div>
            </TabsContent>

            {/* Subscriptions Tab */}
            <TabsContent value="subscriptions">
              {MOCK_SUBSCRIPTIONS.length === 0 ? (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-12 text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-xl border border-white/[0.06] bg-white/[0.03] flex items-center justify-center">
                    <Users className="w-8 h-8 text-slate-600" />
                  </div>
                  <h3 className="text-sm font-bold text-white mb-2 font-display">No Active Subscriptions</h3>
                  <p className="text-[10px] text-slate-500 max-w-sm mx-auto mb-4">
                    Browse the leaderboard and follow top traders to start auto-copying their positions.
                  </p>
                  <button
                    onClick={() => setTab("leaderboard")}
                    className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black text-xs font-bold font-display"
                  >
                    Browse Leaderboard
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Active subscriptions will render here when backend is ready */}
                </div>
              )}
            </TabsContent>

            {/* Copied Trades Tab */}
            <TabsContent value="trades">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-12 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-xl border border-white/[0.06] bg-white/[0.03] flex items-center justify-center">
                  <TrendingUp className="w-8 h-8 text-slate-600" />
                </div>
                <h3 className="text-sm font-bold text-white mb-2 font-display">No Copied Trades Yet</h3>
                <p className="text-[10px] text-slate-500 max-w-sm mx-auto">
                  Once you follow a trader and they open a position, your copied trades will appear here.
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
      <Footer />
    </div>
  );
}
