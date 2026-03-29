"use client";

import { useState, useEffect, useCallback } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { useUser } from "@/hooks/useUser";
import { fetcher, postApi } from "@/lib/fetcher";
import { BotGrid } from "@/components/BotGrid";
import BotDashboard from "./BotDashboard";
import HedgeBotDetail from "@/components/HedgeBotDetail";
// Card components available for future use
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { DrawdownGauge } from "@/components/trading/RiskGauge";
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
    return (
      <div className="py-12 text-center">
        <div className="h-5 w-5 mx-auto border-2 border-[#00f0ff]/40 border-t-[#00f0ff] rounded-full animate-spin mb-3" />
        <span className="text-[10px] text-slate-400">Loading AI bots...</span>
      </div>
    );
  }

  if (bots.length === 0) {
    return (
      <div className="py-12 text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-xl border border-white/[0.06] bg-white/[0.02] flex items-center justify-center text-2xl">
          🤖
        </div>
        <p className="text-xs text-slate-500 mb-4">No AI bots deployed yet.</p>
        <Link
          href="/strategies"
          className="inline-block px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
        >
          Deploy Your First Strategy
        </Link>
      </div>
    );
  }

  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {bots.map((bot) => {
        const pnlColor = bot.total_pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";
        const statusDot = bot.status === "running" ? "bg-[#00ff88]" : bot.status === "paused" ? "bg-[#ffaa00]" : "bg-[#ff3366]";
        const statusPulse = bot.status === "running";
        return (
          <Link
            key={bot.id}
            href={`/strategies/${bot.id}/deploy`}
            className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 hover:bg-white/[0.05] hover:border-white/[0.12] transition-all duration-150"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-white">{bot.name || "AI Bot"}</span>
              <div className="flex items-center gap-1.5">
                {bot.is_paper && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#ffaa00]/10 text-[#ffaa00] border border-[#ffaa00]/20 font-bold">PAPER</span>
                )}
                <span className="relative flex h-2 w-2">
                  {statusPulse && <span className={`absolute inset-0 rounded-full ${statusDot} animate-ping opacity-40`} />}
                  <span className={`relative inline-block w-2 h-2 rounded-full ${statusDot}`} />
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono-nums">
              <span>{bot.symbol}</span>
              <span>{bot.timeframe}</span>
              <span className={`font-bold ${pnlColor}`}>
                {bot.total_pnl >= 0 ? "+" : ""}${bot.total_pnl.toFixed(2)}
              </span>
              <span>{bot.total_trades} trades</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

function EmergencyStopButton() {
  const [confirmStep, setConfirmStep] = useState(0);
  const [stopping, setStopping] = useState(false);

  const handleClick = useCallback(async () => {
    if (confirmStep === 0) {
      setConfirmStep(1);
      // Auto-reset after 3 seconds
      setTimeout(() => setConfirmStep(0), 3000);
      return;
    }
    // Second click: execute emergency stop
    setStopping(true);
    try {
      await postApi("/api/bot?action=emergency-stop", {});
    } catch {
      // silent
    } finally {
      setStopping(false);
      setConfirmStep(0);
    }
  }, [confirmStep]);

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={stopping}
      className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-150 ${
        confirmStep === 1
          ? "bg-[#ff3366]/20 border-2 border-[#ff3366]/60 text-[#ff3366] animate-pulse"
          : "bg-[#ff3366]/10 border border-[#ff3366]/30 text-[#ff3366] hover:bg-[#ff3366]/20"
      } disabled:opacity-50`}
      aria-live="assertive"
    >
      {stopping ? (
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 border-2 border-[#ff3366]/40 border-t-[#ff3366] rounded-full animate-spin" />
          Stopping...
        </span>
      ) : confirmStep === 1 ? (
        "Click Again to Confirm"
      ) : (
        "Emergency Stop"
      )}
    </button>
  );
}

export default function BotPageClient() {
  const [selectedBot, setSelectedBot] = useState("ew-smc");
  const [activeTab, setActiveTab] = useState<"system" | "ai">("system");
  const [currentDrawdown, setCurrentDrawdown] = useState(0);
  const [liveBotStatus, setLiveBotStatus] = useState<string>("unknown");
  const { isAdmin } = useUser();

  useEffect(() => {
    fetcher<{ current_drawdown_pct?: number; status?: string }>("/api/bot?action=status")
      .then((d) => {
        setCurrentDrawdown(d.current_drawdown_pct ?? 0);
        setLiveBotStatus(d.status ?? "unknown");
      })
      .catch(() => {});
  }, [selectedBot]);

  const botLabel = selectedBot === "hedge" ? "Hedge Bot" : "EW-SMC Trader";
  const botStatus = liveBotStatus === "running" ? "active" : liveBotStatus === "paused" ? "paused" : liveBotStatus === "unknown" ? "active" : "inactive";

  return (
    <div className="min-h-screen trading-grid-bg" style={{ background: "var(--u2-trade-surface, #0a0a0f)" }}>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 pt-20 pb-12">
        {/* Page header with emergency stop */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-white tracking-tight font-display">
              Bot <span className="text-[#00f0ff]">Command Center</span>
            </h1>
            <Badge
              variant="outline"
              className="text-[10px] font-mono-nums border-white/[0.06] text-slate-400"
            >
              {botLabel}
            </Badge>
          </div>
          <div className="flex items-center gap-4">
            <DrawdownGauge drawdown={currentDrawdown} killSwitch={15} size={80} />
            {isAdmin && <EmergencyStopButton />}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 mb-6 bg-white/[0.03] backdrop-blur-sm rounded-xl p-1 border border-white/[0.06] w-fit">
          <button
            type="button"
            onClick={() => setActiveTab("system")}
            className={`px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
              activeTab === "system"
                ? "bg-[#00f0ff]/15 text-[#00f0ff]"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            System Bots
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ai")}
            className={`px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
              activeTab === "ai"
                ? "bg-[#00f0ff]/15 text-[#00f0ff]"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            AI Strategy Bots
          </button>
        </div>

        {activeTab === "ai" ? (
          <div className="bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.04]">
              <h2 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
                AI Strategy Bots
              </h2>
            </div>
            <div className="p-4">
              <AIBotsTab />
            </div>
          </div>
        ) : (
        <>
          {/* Bot selector */}
          <div className="bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] rounded-xl overflow-hidden mb-6">
            <div className="px-4 py-3 border-b border-white/[0.04]">
              <h2 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
                Bot Secimi
              </h2>
            </div>
            <div className="p-4">
              <BotGrid
                selectedBot={selectedBot}
                onSelect={setSelectedBot}
                isAdmin={isAdmin}
              />
            </div>
          </div>

          {/* Bot detail */}
          {(selectedBot === "hedge" || selectedBot === "ew-smc") && (
            <div className="bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] rounded-xl overflow-hidden animate-fade-in">
              <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
                <h2 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
                  {botLabel} Dashboard
                </h2>
                <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${
                  botStatus === "active"
                    ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20"
                    : "bg-white/[0.03] text-slate-500 border border-white/[0.06]"
                }`}>
                  {botStatus === "active" ? "Aktif" : "Pasif"}
                </span>
              </div>
              <div className="p-4">
                {selectedBot === "hedge" ? (
                  <HedgeBotDetail isAdmin={isAdmin} />
                ) : (
                  <BotDashboard />
                )}
              </div>
            </div>
          )}
        </>
        )}
      </main>
    </div>
  );
}
