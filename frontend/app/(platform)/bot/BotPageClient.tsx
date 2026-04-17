"use client";

import { useState, useEffect, useCallback } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { useUser } from "@/hooks/useUser";
import { fetcher, postApi } from "@/lib/fetcher";
import { BotGrid } from "@/components/BotGrid";
import BotDashboard from "./BotDashboard";
import HedgeBotDetail from "@/components/HedgeBotDetail";
import { GridBotPanel } from "./GridBotPanel";
import { DCABotPanel } from "./DCABotPanel";
import { Badge } from "@/components/ui/Badge";
import { DrawdownGauge } from "@/components/trading/RiskGauge";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";
import { CardSkeleton } from "@/components/ui/CardSkeleton";
import { ErrorFallback } from "@/components/ui/ErrorFallback";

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
  const { t } = useI18n();
  const [bots, setBots] = useState<AIBot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetcher<{ bots?: AIBot[] }>("/api/bot-deploy/bots")
      .then((d) => setBots(d.bots || []))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load bots"))
      .finally(() => setLoading(false));
  }, [retryCount]);

  if (loading) {
    return (
      <div className="grid sm:grid-cols-2 gap-3">
        <CardSkeleton className="h-[100px]" />
        <CardSkeleton className="h-[100px]" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorFallback
        message={error}
        onRetry={() => setRetryCount(prev => prev + 1)}
        className="py-12"
      />
    );
  }

  if (bots.length === 0) {
    return (
      <div className="py-12 text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-xl border border-white/[0.06] bg-white/[0.02] flex items-center justify-center text-2xl">
          🤖
        </div>
        <p className="text-xs text-slate-500 mb-4">{t("bot_no_bots")}</p>
        <Link
          href="/strategies"
          className={cn(tw.gradientBtn, "inline-block px-5 py-2.5 text-xs text-black hover:opacity-90")}
        >
          {t("bot_deploy_first")}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {bots.map((bot) => {
        const pnlColor = bot.total_pnl >= 0 ? "text-[var(--u2-trade-bullish)]" : "text-[var(--u2-trade-bearish)]";
        const statusDot = bot.status === "running" ? "bg-[var(--u2-trade-bullish)]" : bot.status === "paused" ? "bg-[var(--u2-trade-neutral)]" : "bg-[var(--u2-trade-bearish)]";
        const statusPulse = bot.status === "running";
        return (
          <Link
            key={bot.id}
            href={`/strategies/${bot.id}/deploy`}
            className={cn(tw.card, tw.cardHover, "p-4")}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-white">{bot.name || "AI Bot"}</span>
              <div className="flex items-center gap-1.5">
                {bot.is_paper && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--u2-trade-neutral)]/10 text-[var(--u2-trade-neutral)] border border-[var(--u2-trade-neutral)]/20 font-bold">PAPER</span>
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
                {(bot.total_pnl ?? 0) >= 0 ? "+" : ""}${(bot.total_pnl ?? 0).toFixed(2)}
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
  const { t } = useI18n();
  const [confirmStep, setConfirmStep] = useState(0);
  const [stopping, setStopping] = useState(false);

  const handleClick = useCallback(async () => {
    if (confirmStep === 0) {
      setConfirmStep(1);
      setTimeout(() => setConfirmStep(0), 3000);
      return;
    }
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
          ? "bg-[var(--u2-trade-bearish)]/20 border-2 border-[var(--u2-trade-bearish)]/60 text-[var(--u2-trade-bearish)] animate-pulse"
          : "bg-[var(--u2-trade-bearish)]/10 border border-[var(--u2-trade-bearish)]/30 text-[var(--u2-trade-bearish)] hover:bg-[var(--u2-trade-bearish)]/20"
      } disabled:opacity-50`}
      aria-live="assertive"
    >
      {stopping ? (
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 border-2 border-[var(--u2-trade-bearish)]/40 border-t-[var(--u2-trade-bearish)] rounded-full animate-spin" />
          {t("bot_stopping")}
        </span>
      ) : confirmStep === 1 ? (
        t("bot_click_confirm")
      ) : (
        t("bot_emergency_stop")
      )}
    </button>
  );
}

export default function BotPageClient() {
  const { t } = useI18n();
  const [selectedBot, setSelectedBot] = useState("ew-smc");
  const [activeTab, setActiveTab] = useState<"system" | "ai" | "algo">("system");
  const [currentDrawdown, setCurrentDrawdown] = useState(0);
  const [liveBotStatus, setLiveBotStatus] = useState<string>("unknown");
  const [isTestnet, setIsTestnet] = useState<boolean | null>(null);
  const [togglingMode, setTogglingMode] = useState(false);
  const { isAdmin } = useUser();

  useEffect(() => {
    fetcher<{ current_drawdown_pct?: number; status?: string; is_testnet?: boolean }>("/api/bot?action=status")
      .then((d) => {
        setCurrentDrawdown(d.current_drawdown_pct ?? 0);
        setLiveBotStatus(d.status ?? "unknown");
        setIsTestnet(d.is_testnet ?? false);
      })
      .catch(() => setCurrentDrawdown(0));
  }, [selectedBot]);

  const toggleMode = useCallback(async () => {
    if (!isAdmin || isTestnet === null) return;
    setTogglingMode(true);
    try {
      await postApi("/api/bot?action=config", { binance_testnet: !isTestnet });
      setIsTestnet(!isTestnet);
    } catch {
      // silent
    } finally {
      setTogglingMode(false);
    }
  }, [isAdmin, isTestnet]);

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
              Bot <span className={tw.accent}>{t("bot_command_center")}</span>
            </h1>
            <Badge
              variant="outline"
              className="text-[10px] font-mono-nums border-white/[0.06] text-slate-400"
            >
              {botLabel}
            </Badge>
          </div>
          <div className="flex items-center gap-4">
            {/* Paper / Live mode toggle — admin only */}
            {isAdmin && isTestnet !== null && (
              <div className="flex items-center gap-0.5 p-0.5 rounded-lg border border-white/[0.06] bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => { if (!isTestnet) toggleMode(); }}
                  disabled={togglingMode || !!isTestnet}
                  className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
                    isTestnet
                      ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                      : "text-slate-500 hover:text-slate-300"
                  } disabled:cursor-default`}
                >
                  PAPER
                </button>
                <button
                  type="button"
                  onClick={() => { if (isTestnet) toggleMode(); }}
                  disabled={togglingMode || !isTestnet}
                  className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
                    !isTestnet
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "text-slate-500 hover:text-slate-300"
                  } disabled:cursor-default`}
                >
                  LIVE
                </button>
              </div>
            )}
            <div className="w-[60px] sm:w-[80px]"><DrawdownGauge drawdown={currentDrawdown} killSwitch={15} size={80} /></div>
            {isAdmin && <EmergencyStopButton />}
          </div>
        </div>

        {/* Paper Trading Banner */}
        {isTestnet && (
          <div className="mb-6 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/30">
                PAPER
              </span>
              <p className="text-xs text-amber-400 font-medium">
                PAPER TRADING — Gercek para kullanilmiyor
              </p>
            </div>
            <span className="text-[10px] text-amber-500/60 hidden sm:block">
              Binance Testnet • Simule edilmis islemler
            </span>
          </div>
        )}

        {/* Tab Switcher */}
        <div className={cn(tw.card, "flex items-center gap-1 mb-6 backdrop-blur-sm p-1 w-fit")}>
          <button
            type="button"
            onClick={() => setActiveTab("system")}
            className={`px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
              activeTab === "system"
                ? "bg-[var(--u2-hero-accent)]/15 text-[var(--u2-hero-accent)]"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {t("bot_system_bots")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ai")}
            className={`px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
              activeTab === "ai"
                ? "bg-[var(--u2-hero-accent)]/15 text-[var(--u2-hero-accent)]"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {t("bot_ai_strategy_bots")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("algo")}
            className={`px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
              activeTab === "algo"
                ? "bg-[var(--u2-hero-accent)]/15 text-[var(--u2-hero-accent)]"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            Algo Botlari
          </button>
        </div>

        {activeTab === "ai" ? (
          <div className={cn(tw.card, "backdrop-blur-sm overflow-hidden")}>
            <div className="px-4 py-3 border-b border-white/[0.04]">
              <h2 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
                {t("bot_ai_strategy_bots")}
              </h2>
            </div>
            <div className="p-4">
              <AIBotsTab />
            </div>
          </div>
        ) : activeTab === "algo" ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-xs font-bold text-white">Algo Botlari</h2>
              <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold uppercase">
                Paper Mode
              </span>
            </div>
            <p className="text-[10px] text-slate-500 -mt-2 mb-4">
              Grid Bot ve DCA Bot simule modunda calisir — gercek emir vermez.
              Live trading icin exchange API anahtari gerekir.
            </p>
            <GridBotPanel />
            <DCABotPanel />
          </div>
        ) : (
        <>
          {/* Bot selector */}
          <div className={cn(tw.card, "backdrop-blur-sm overflow-hidden mb-6")}>
            <div className="px-4 py-3 border-b border-white/[0.04]">
              <h2 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
                {t("bot_selector")}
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
            <div className={cn(tw.card, "backdrop-blur-sm overflow-hidden animate-fade-in")}>
              <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
                <h2 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
                  {botLabel} Dashboard
                </h2>
                <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${
                  botStatus === "active"
                    ? "bg-[var(--u2-trade-bullish)]/10 text-[var(--u2-trade-bullish)] border border-[var(--u2-trade-bullish)]/20"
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
