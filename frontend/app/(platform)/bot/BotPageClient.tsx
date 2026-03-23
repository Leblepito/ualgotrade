"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { useUser } from "@/hooks/useUser";
import { fetcher } from "@/lib/fetcher";
import { BotGrid } from "@/components/BotGrid";
import BotDashboard from "./BotDashboard";
import HedgeBotDetail from "@/components/HedgeBotDetail";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import Link from "next/link";

interface AIBot {
  id: string;
  name: string;
  symbol: string;
  timeframe: string;
  status: string;
  is_paper: boolean;
  total_pnl: number;
  total_trades: number;
  win_count: number;
}

function AIBotsTab() {
  const [bots, setBots] = useState<AIBot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetcher<{ bots?: AIBot[] }>("/api/bot-deploy/bots")
      .then((d) => setBots(d.bots || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading AI bots...</div>;
  }

  if (bots.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-slate-500 mb-4">No AI bots deployed yet.</p>
        <Link
          href="/strategies"
          className="inline-block px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
        >
          Deploy Your First Strategy
        </Link>
      </div>
    );
  }

  return (
    <div className="grid sm:grid-cols-2 gap-4">
      {bots.map((bot) => {
        const pnlColor = bot.total_pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";
        const statusColor = bot.status === "running" ? "bg-[#00ff88]" : bot.status === "paused" ? "bg-[#ffaa00]" : "bg-[#ff3366]";
        return (
          <Link
            key={bot.id}
            href={`/strategies/${bot.id}/deploy`}
            className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 hover:bg-white/[0.05] transition-colors"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-white">{bot.name || "AI Bot"}</span>
              <div className="flex items-center gap-1.5">
                {bot.is_paper && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#ffaa00]/10 text-[#ffaa00]">PAPER</span>
                )}
                <span className={`w-2 h-2 rounded-full ${statusColor}`} />
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span>{bot.symbol}</span>
              <span>{bot.timeframe}</span>
              <span className={`font-bold ${pnlColor}`}>
                ${bot.total_pnl >= 0 ? "+" : ""}{bot.total_pnl.toFixed(2)}
              </span>
              <span>{bot.total_trades} trades</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function BotPageClient() {
  const [selectedBot, setSelectedBot] = useState("ew-smc");
  const [activeTab, setActiveTab] = useState<"system" | "ai">("system");
  const { isAdmin } = useUser();

  const botLabel = selectedBot === "hedge" ? "Hedge Bot" : "EW-SMC Trader";
  const botStatus = selectedBot === "ew-smc" || selectedBot === "hedge" ? "active" : "inactive";

  return (
    <div className="min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 pt-20 pb-12">
        {/* Page header */}
        <div className="flex items-center justify-between mb-6">
          <h1
            className="text-2xl font-bold font-display"
            style={{ color: "var(--u2-text-primary)" }}
          >
            Trading Bots
          </h1>
          <Badge variant="outline" className="text-xs">
            {botLabel}
          </Badge>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 mb-6 bg-white/[0.03] rounded-xl p-1 border border-white/[0.06] w-fit">
          <button
            type="button"
            onClick={() => setActiveTab("system")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === "system"
                ? "bg-[#00f0ff]/15 text-[#00f0ff]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            System Bots
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ai")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === "ai"
                ? "bg-[#00f0ff]/15 text-[#00f0ff]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            AI Strategy Bots ✨
          </button>
        </div>

        {activeTab === "ai" ? (
          <Card>
            <CardHeader className="border-b border-border/40 pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                AI Strategy Bots
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <AIBotsTab />
            </CardContent>
          </Card>
        ) : (
        <>
        {/* Bot selector card */}
        <Card className="mb-6">
          <CardHeader className="border-b border-border/40 pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Bot Seçimi
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <BotGrid
              selectedBot={selectedBot}
              onSelect={setSelectedBot}
              isAdmin={isAdmin}
            />
          </CardContent>
        </Card>

        {/* Bot detail card */}
        {(selectedBot === "hedge" || selectedBot === "ew-smc") && (
          <Card>
            <CardHeader className="border-b border-border/40 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {botLabel} — Dashboard
                </CardTitle>
                <Badge
                  variant={botStatus === "active" ? "default" : "outline"}
                  className="text-[10px]"
                >
                  {botStatus === "active" ? "Aktif" : "Pasif"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {selectedBot === "hedge" ? (
                <HedgeBotDetail isAdmin={isAdmin} />
              ) : (
                <BotDashboard />
              )}
            </CardContent>
          </Card>
        )}
        </>
        )}
      </main>
    </div>
  );
}
