"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";

import { useUser } from "@/hooks/useUser";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useTradingContext } from "@/contexts/TradingContext";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { FundingRateBanner } from "@/components/FundingRateBanner";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { fetcher, postApi } from "@/lib/fetcher";
import type { TradingSignal } from "@/types/swarm";

import type {
  BotStatus, Trade, BinanceBalance, WalletData, PositionOrders, TabKey, EngineHealth,
} from "./bot-types";
import {
  fetchBotStatus, fetchTrades, fetchBalance, fetchWallet, fetchOpenOrders, fmtUsd, pnlColor, getEngineHealth,
} from "./bot-types";
import BotStatusPanel, { KpiCard, KillSwitchBanner } from "./BotStatusPanel";
import BotWalletPanel from "./BotWalletPanel";
import BotTradeControls from "./BotTradeControls";
import dynamic from "next/dynamic";
const BotConfigPanel = dynamic(() => import("./BotConfigPanel"), {
  loading: () => <div className="animate-pulse bg-white/[0.03] rounded-xl h-96" />,
});
const BotPerformanceMetrics = dynamic(() => import("./BotPerformanceMetrics"));

/* ================================================================== */
/*  Skeleton loaders                                                     */
/* ================================================================== */

function Skeleton({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded bg-white/[0.04] ${className ?? ""}`} />
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4 mt-4">
      {/* Hero wallet skeleton */}
      <div className="rounded-xl border border-white/[0.06] bg-[#0d1117] p-5 sm:p-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-2 w-16" />
            </div>
          ))}
        </div>
        <div className="mt-4 pt-4 border-t border-white/[0.04]">
          <Skeleton className="h-1.5 w-full" />
        </div>
      </div>
      {/* KPI strip skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="bg-[#0d1117] border border-white/[0.06] rounded-lg p-3 space-y-2">
            <Skeleton className="h-2 w-16" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
      {/* Panel skeleton */}
      <div className="bg-[#0d1117] border border-white/[0.06] rounded-xl p-5 space-y-3">
        <Skeleton className="h-4 w-40" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white/[0.02] rounded-lg p-4 space-y-2">
              <Skeleton className="h-2 w-16" />
              <Skeleton className="h-6 w-24" />
            </div>
          ))}
        </div>
        <Skeleton className="h-32 w-full mt-2" />
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Status Bar with live "ago" timer                                    */
/* ================================================================== */

function StatusBar({
  engineHealth, wsStatus, binanceStatus, isRunning, isTestnet, lastRefresh,
}: {
  engineHealth: EngineHealth;
  wsStatus: string;
  binanceStatus: string;
  isRunning: boolean;
  isTestnet?: boolean;
  lastRefresh: Date | null;
}) {
  const [agoText, setAgoText] = useState("—");
  const [isStale, setIsStale] = useState(false);

  useEffect(() => {
    if (!lastRefresh) return;
    const tick = () => {
      const diffMs = Date.now() - lastRefresh.getTime();
      const diffS = Math.round(diffMs / 1000);
      const newText = diffS < 2 ? "just now" : `${diffS}s ago`;
      const newStale = diffS > 10;
      setAgoText(prev => prev === newText ? prev : newText);
      setIsStale(prev => prev === newStale ? prev : newStale);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [lastRefresh]);

  return (
    <div className="mt-6 flex items-center justify-between text-[9px] text-slate-500 border-t border-white/[0.04] pt-3 font-mono-nums">
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5">
          <span className={`h-1 w-1 rounded-full ${
            engineHealth.status === "online" ? "bg-[#00ff88]" :
            engineHealth.status === "degraded" ? "bg-[#ffaa00] animate-pulse" :
            engineHealth.status === "offline" ? "bg-[#ff3366]" : "bg-slate-600"
          }`} />
          Engine: {engineHealth.status}
        </span>
        <span>WS: {wsStatus}</span>
        <span>Binance: {binanceStatus}</span>
        <span>Bot: {isRunning ? "running" : "stopped"}</span>
        {isTestnet && <span className="text-[#ffaa00]">DEMO</span>}
      </div>
      <div className="flex items-center gap-2">
        <span className={`flex items-center gap-1.5 ${isStale ? "text-[#ffaa00]" : "text-slate-400"}`}>
          <span className={`h-1 w-1 rounded-full ${isStale ? "bg-[#ffaa00] animate-pulse" : "bg-[#00ff88]"}`} />
          {isStale ? "Stale" : "Live"} · {agoText}
        </span>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Main Dashboard (compose only)                                       */
/* ================================================================== */

export default function BotDashboard() {
  const { user, isLoading: userLoading, isLoggedIn, isAdmin } = useUser();
  const { navigateToChart, isDemo } = useTradingContext();

  // Swarm Context
  const { signals: wsSignals, wsStatus, delayMs, isRealtime } = useSwarmContext();
  const [restSignals, setRestSignals] = useState<TradingSignal[]>([]);
  const signalPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isWsConnected = wsStatus === "connected";
  const swarmSignals = isWsConnected && wsSignals.length > 0 ? wsSignals : restSignals;

  const fetchSwarmSignals = useCallback(async () => {
    try {
      const data = await fetcher<{ signals?: TradingSignal[] }>("/api/swarm?action=signals&limit=50");
      if (data.signals && Array.isArray(data.signals)) setRestSignals(data.signals);
    } catch { /* keep existing */ }
  }, []);

  useEffect(() => {
     
    fetchSwarmSignals();
    signalPollRef.current = setInterval(fetchSwarmSignals, isWsConnected ? 30_000 : 15_000);
    return () => { if (signalPollRef.current) clearInterval(signalPollRef.current); };
  }, [fetchSwarmSignals, isWsConnected]);

  // Bot State
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [balance, setBalance] = useState<BinanceBalance | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [openOrders, setOpenOrders] = useState<PositionOrders[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>("overview");
  const [engineHealth, setEngineHealth] = useState<EngineHealth>(getEngineHealth());
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  // Gateway status
  const [gateway, setGateway] = useState<{
    rate_limit?: { remaining: number; limit: number; reset_at?: string };
    active_locks?: number;
    kill_switch?: { triggered: boolean; reason?: string };
    queue_depth?: number;
  } | null>(null);

  // Demo/Live mode switch
  const [liveModeConfirmOpen, setLiveModeConfirmOpen] = useState(false);
  const [modeSwitching, setModeSwitching] = useState(false);

  const handleModeSwitch = async (testnet: boolean) => {
    if (!testnet) {
      setLiveModeConfirmOpen(true);
      return;
    }
    setModeSwitching(true);
    try {
      await postApi("/api/bot?action=config", { binance_testnet: true });
      await refresh();
    } catch (e) {
      setOrderResult(`Error switching to Demo mode: ${e}`);
    } finally {
      setModeSwitching(false);
    }
  };

  const confirmLiveMode = async () => {
    setLiveModeConfirmOpen(false);
    setModeSwitching(true);
    try {
      await postApi("/api/bot?action=config", { binance_testnet: false });
      await refresh();
    } catch (e) {
      setOrderResult(`Error switching to Live mode: ${e}`);
    } finally {
      setModeSwitching(false);
    }
  };

  // Close position
  const [closingSymbol, setClosingSymbol] = useState<string | null>(null);
  const [closeConfirm, setCloseConfirm] = useState<{ symbol: string; side: string } | null>(null);
  const [orderResult, setOrderResult] = useState<string | null>(null);
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  // Binance Live Prices
  const activeSymbols = useMemo(() => {
    const fromSignals = swarmSignals.map((s) => s.symbol);
    const fromBot = status?.symbols?.map((s) => s.endsWith("USDT") ? s : `${s}USDT`) ?? [];
    const fromPositions = status?.wallet?.positions?.map((p) => p.symbol) ?? [];
    return Array.from(new Set([...fromSignals, ...fromBot, ...fromPositions]));
  }, [swarmSignals, status]);
  const { tickers, status: binanceStatus } = useBinanceStream(activeSymbols);

  // Fast refresh: status + positions (5s)
  const refreshFast = useCallback(async () => {
    const [s, oo] = await Promise.all([fetchBotStatus(), fetchOpenOrders()]);
    setStatus(s);
    setOpenOrders(oo);
    setEngineHealth(getEngineHealth());
    setLastRefresh(new Date());
    if (loading) {
      // First load — also fetch slow data
      const [t, b, w] = await Promise.all([fetchTrades(), fetchBalance(), fetchWallet()]);
      setTrades(t);
      setBalance(b);
      setWallet(w);
      setLoading(false);
    }
  }, [loading]);

  // Full refresh: both fast + slow (used after user actions)
  const refresh = useCallback(async () => {
    const [s, t, b, w, oo] = await Promise.all([fetchBotStatus(), fetchTrades(), fetchBalance(), fetchWallet(), fetchOpenOrders()]);
    setStatus(s);
    setTrades(t);
    setBalance(b);
    setWallet(w);
    setOpenOrders(oo);
    setLoading(false);
    setEngineHealth(getEngineHealth());
    setLastRefresh(new Date());
    fetcher<typeof gateway>("/api/bot?action=gateway-status").then(setGateway).catch(() => setGateway(null));
  }, []);

  // Slow refresh: trades + balance + wallet + gateway (30s)
  const refreshSlow = useCallback(async () => {
    const [t, b, w] = await Promise.all([fetchTrades(), fetchBalance(), fetchWallet()]);
    setTrades(t);
    setBalance(b);
    setWallet(w);
    fetcher<typeof gateway>("/api/bot?action=gateway-status").then(setGateway).catch(() => setGateway(null));
  }, []);

  useEffect(() => {
    refreshFast();
    refreshSlow();
    const fastIv = setInterval(refreshFast, 5_000);
    const slowIv = setInterval(refreshSlow, 30_000);
    return () => { clearInterval(fastIv); clearInterval(slowIv); };
  }, [refreshFast, refreshSlow]);

  const closePosition = async (symbol: string, positionSide: string) => {
    setClosingSymbol(symbol);
    try {
      const data = await postApi<{ ok?: boolean; pnl_usdt?: number; detail?: string }>("/api/bot?action=close-position", { symbol, position_side: positionSide });
      if (data.ok) {
        setOrderResult(`Closed ${symbol} — P&L: $${data.pnl_usdt?.toFixed(2)}`);
      } else {
        setOrderResult(`Error: ${data.detail || "Failed"}`);
      }
      refresh();
    } catch (e) {
      setOrderResult(`Error: ${e}`);
    } finally {
      setClosingSymbol(null);
      setCloseConfirm(null);
    }
  };

  const closePartial = async (symbol: string, positionSide: string, percent: number) => {
    setClosingSymbol(symbol);
    try {
      const data = await postApi<{ ok?: boolean; remaining_quantity?: number; detail?: string }>("/api/bot?action=close-partial", { symbol, position_side: positionSide, percent });
      if (data.ok) {
        setOrderResult(`Closed ${percent}% of ${symbol} — remaining: ${data.remaining_quantity}`);
      } else {
        setOrderResult(`Error: ${data.detail || "Failed"}`);
      }
      refresh();
    } catch (e) {
      setOrderResult(`Error: ${e}`);
    } finally {
      setClosingSymbol(null);
    }
  };

  const submitManualOrder = async (order: { symbol: string; direction: "LONG" | "SHORT"; amount: string; entry: string; sl: string; tp: string }) => {
    setOrderSubmitting(true);
    setOrderResult(null);
    try {
      const body: Record<string, unknown> = {
        symbol: order.symbol,
        direction: order.direction,
        amount_usdt: parseFloat(order.amount),
      };
      if (order.entry) body.entry_price = parseFloat(order.entry);
      if (order.sl) body.stop_loss = parseFloat(order.sl);
      if (order.tp) body.take_profit = parseFloat(order.tp);

      const data = await postApi<{ ok?: boolean; direction?: string; symbol?: string; entry_price?: number; quantity?: number; detail?: string; error?: string }>("/api/bot?action=manual-order", body);
      if (data.ok) {
        setOrderResult(`Order filled: ${data.direction} ${data.symbol} @ $${data.entry_price?.toFixed(2)} qty=${data.quantity}`);
        refresh();
      } else {
        setOrderResult(`Error: ${data.detail || data.error || "Failed"}`);
      }
    } catch (e) {
      setOrderResult(`Error: ${e}`);
    } finally {
      setOrderSubmitting(false);
    }
  };

  const isRunning = status?.is_running ?? false;
  const positions = wallet?.positions ?? status?.wallet?.positions ?? [];
  const totalBalance = wallet?.total_wallet_balance ?? 0;
  const availableBalance = wallet?.available_balance ?? 0;
  const unrealizedPnl = wallet?.total_unrealized_pnl ?? 0;
  const marginUsed = wallet?.total_initial_margin ?? 0;
  const marginPct = totalBalance > 0 ? (marginUsed / totalBalance) * 100 : 0;

  /* ── Loading / Auth ─────────────────────────────────────── */

  if (userLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="max-w-md mx-auto mt-24 text-center animate-stagger-in">
        <div className="text-4xl mb-4">&#128274;</div>
        <p className="text-xl font-bold font-display mb-2">Authentication Required</p>
        <p className="text-slate-500 text-sm mb-6">Sign in to access the trading terminal.</p>
        <a href="/auth/signin" className="inline-flex items-center gap-2 rounded-lg bg-[#00f0ff] hover:bg-[#00d4e0] px-6 py-2.5 text-sm font-semibold text-black transition-colors font-display">
          Sign In
        </a>
      </div>
    );
  }

  /* ── Tab config ─────────────────────────────────────────── */

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: "overview", label: "Overview" },
    { key: "positions", label: "Positions", count: positions.length },
    { key: "trades", label: "Trades", count: trades.length },
    { key: "signals", label: "Signals", count: swarmSignals.length },
    { key: "scan", label: "Scan" },
    { key: "settings", label: "Settings" },
  ];

  /* ── Render ─────────────────────────────────────────────── */

  return (
    <div className="text-white bot-grid-bg">
      <div className="max-w-[1400px] mx-auto px-3 py-4 sm:px-6 sm:py-6">

        {/* ── Header Row ──────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-5 gap-3 animate-stagger-in">
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight">
              Trading Terminal
            </h1>
            {isRunning ? (
              <span className="flex items-center gap-1.5 text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88] px-2.5 py-1 rounded-full border border-[#00ff88]/20">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
                LIVE
              </span>
            ) : (
              <span className="text-[10px] font-bold bg-slate-800 text-slate-500 px-2.5 py-1 rounded-full">STOPPED</span>
            )}
            {status?.is_testnet && (
              <span className="text-xs font-bold bg-[#ffaa00]/15 text-[#ffaa00] px-3 py-1.5 rounded-lg border-2 border-[#ffaa00]/30 shadow-[0_0_12px_rgba(255,170,0,0.15)] animate-pulse">DEMO MODE</span>
            )}
            {status?.kill_switch_triggered && (
              <span className="text-[10px] font-bold bg-[#ff3366]/10 text-[#ff3366] px-2 py-1 rounded-full border border-[#ff3366]/20">KILL SWITCH</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <WSStatusIndicator status={wsStatus} />
            <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-white/[0.06] bg-white/[0.02]">
              <span className={`h-1.5 w-1.5 rounded-full ${binanceStatus === "connected" ? "bg-[#00ff88] animate-live-dot" : binanceStatus === "connecting" ? "bg-[#ffaa00] animate-pulse" : "bg-slate-600"}`} />
              <span className="text-[10px] text-slate-500 font-medium font-mono-nums">
                {binanceStatus === "connected" ? "Binance" : binanceStatus === "connecting" ? "Connecting" : "Offline"}
              </span>
            </div>
          </div>
        </div>

        <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={activeSymbols} />
        <FundingRateBanner />

        {/* ── Testnet Banner ────────────────────────────── */}
        {status?.is_testnet && !loading && (
          <div className="mt-3 mb-2 rounded-lg border-2 border-[#ffaa00]/30 bg-gradient-to-r from-[#ffaa00]/[0.06] to-[#ffaa00]/[0.02] px-4 py-3 flex items-center gap-3 animate-stagger-in">
            <span className="text-[#ffaa00] font-mono text-sm font-bold px-3 py-1 rounded-lg bg-[#ffaa00]/15 border-2 border-[#ffaa00]/25 shadow-[0_0_10px_rgba(255,170,0,0.1)]">DEMO</span>
            <div className="flex-1">
              <p className="text-xs text-[#ffaa00] font-medium">Demo mode — trades are simulated, no real funds at risk.</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Testnet API keys in use. Switch to Live in Settings.</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] text-slate-500">Demo Balance</p>
              <p className="text-sm font-bold font-mono-nums text-[#ffaa00]">${fmtUsd(totalBalance)}</p>
            </div>
          </div>
        )}

        {/* ── Engine Offline Banner ──────────────────── */}
        {engineHealth.status === "offline" && (
          <div className="mt-4 mb-3 rounded-lg border border-[#ff3366]/30 bg-[#ff3366]/[0.06] px-4 py-3 flex items-start gap-3 animate-stagger-in">
            <span className="mt-0.5 shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-[#ff3366]/20">
              <span className="h-2 w-2 rounded-full bg-[#ff3366]" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-bold text-[#ff3366] font-display mb-0.5">AI Engine Offline</p>
              <p className="text-xs text-slate-400">
                The trading engine is not responding. Showing last known data.{" "}
                {engineHealth.lastSuccessful && (
                  <span className="text-slate-500">Last connected: {engineHealth.lastSuccessful.toLocaleTimeString()}</span>
                )}
              </p>
            </div>
            <button
              onClick={refresh}
              className="shrink-0 px-3 py-1.5 text-xs font-bold font-display border border-[#ff3366]/30 text-[#ff3366] rounded hover:bg-[#ff3366]/10 transition-colors"
            >
              Retry
            </button>
          </div>
        )}
        {engineHealth.status === "degraded" && (
          <div className="mt-4 mb-3 rounded-lg border border-[#ffaa00]/20 bg-[#ffaa00]/[0.04] px-4 py-3 flex items-center gap-3 animate-stagger-in">
            <span className="h-2 w-2 rounded-full bg-[#ffaa00] animate-pulse shrink-0" />
            <p className="text-xs text-[#ffaa00] font-medium">
              AI Engine responding slowly — some data may be stale
            </p>
          </div>
        )}

        {loading ? (
          <DashboardSkeleton />
        ) : (
          <>
            {/* ── Kill Switch Banner ───────────────────────── */}
            {status?.kill_switch_triggered && (
              <KillSwitchBanner
                reason={status.kill_switch_reason ?? null}
                activatedAt={status.kill_switch_activated_at ?? null}
                isAdmin={isAdmin}
                onDeactivate={async () => {
                  try {
                    await postApi("/api/bot?action=kill_switch_deactivate", { operator: user?.email ?? "admin" });
                    await refresh();
                  } catch (e) {
                    setOrderResult(`Error deactivating kill switch: ${e}`);
                  }
                }}
              />
            )}

            {/* ── Wallet Error Banner ──────────────────────── */}
            {status?.wallet_error && (
              <div className="mt-4 mb-3 rounded-lg border border-[#ffaa00]/30 bg-[#ffaa00]/10 px-4 py-3 flex items-start gap-3 animate-stagger-in">
                <span className="text-lg mt-0.5">&#x26A0;&#xFE0F;</span>
                <div>
                  <p className="text-sm font-bold text-[#ffaa00] font-display mb-1">Binance Wallet Sync Failed</p>
                  <p className="text-xs text-slate-400 mb-1">{status.wallet_error}</p>
                  <p className="text-xs text-slate-500">
                    Make sure your <code className="text-[#00f0ff]">BINANCE_TRADE_API_KEY</code> and <code className="text-[#00f0ff]">BINANCE_TRADE_API_SECRET</code> are
                    {status.is_testnet ? " demo keys (from demo.binance.com)" : " live Binance keys"}.
                  </p>
                  <p className="text-[10px] text-slate-400 mt-2">
                    Railway: Settings &rarr; Variables &rarr; <code className="text-[#00f0ff]/70">U2ALGO_BINANCE_TRADE_API_KEY</code>
                  </p>
                </div>
              </div>
            )}

            {/* ── Hero Wallet Card ──────────────────────────── */}
            <div className="mt-4 mb-5 rounded-xl border border-white/[0.06] bg-gradient-to-br from-[#0d1117] via-[#0a0e17] to-[#0d1117] p-5 sm:p-6 animate-stagger-in animate-glow-border" style={{ animationDelay: "100ms" }}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-medium mb-1">Total Balance</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-white animate-count-up">
                    ${fmtUsd(totalBalance)}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {wallet?.testnet ? "Demo" : "Live"} · {wallet?.market_type === "futures" ? "USD-M" : "Spot"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-medium mb-1">Available</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-[#00f0ff] animate-count-up" style={{ animationDelay: "100ms" }}>
                    ${fmtUsd(availableBalance)}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {marginPct.toFixed(1)}% margin used
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-medium mb-1">Unrealized P&L</p>
                  <p className={`text-2xl sm:text-3xl font-bold font-mono-nums animate-count-up ${pnlColor(unrealizedPnl)}`} style={{ animationDelay: "200ms" }}>
                    {unrealizedPnl >= 0 ? "+" : ""}${fmtUsd(unrealizedPnl)}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {positions.length} position{positions.length !== 1 ? "s" : ""} open
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-medium mb-1">Margin Used</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-[#ffaa00] animate-count-up" style={{ animationDelay: "300ms" }}>
                    ${fmtUsd(marginUsed)}
                  </p>
                  {wallet?.total_maint_margin && wallet.total_maint_margin > 0 ? (
                    <p className="text-[10px] text-slate-400 mt-1">Maint: ${fmtUsd(wallet.total_maint_margin)}</p>
                  ) : (
                    <p className="text-[10px] text-slate-400 mt-1">Initial margin</p>
                  )}
                </div>
              </div>

              {totalBalance > 0 && (
                <div className="mt-4 pt-4 border-t border-white/[0.04]">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                    <span>Margin Usage</span>
                    <span className="font-mono-nums">{marginPct.toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 bg-white/[0.04] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${marginPct > 80 ? "bg-[#ff3366]" : marginPct > 50 ? "bg-[#ffaa00]" : "bg-[#00f0ff]"}`}
                      style={{ width: `${Math.min(100, marginPct)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ── KPI Strip ─────────────────────────────────── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 mb-5">
              <KpiCard label="Portfolio" value={`$${fmtUsd(status?.portfolio_usdt ?? 0)}`} accent="cyan" delay={0} />
              <KpiCard label="Total P&L" value={`${(status?.total_pnl ?? 0) >= 0 ? "+" : ""}$${fmtUsd(status?.total_pnl ?? 0)}`} sub={`${(status?.total_pnl_pct ?? 0).toFixed(2)}%`} accent={(status?.total_pnl ?? 0) >= 0 ? "green" : "red"} delay={50} />
              <KpiCard label="Win Rate" value={`${(status?.win_rate ?? 0).toFixed(1)}%`} sub={`${status?.win_count ?? 0}W / ${status?.loss_count ?? 0}L`} accent={(status?.win_rate ?? 0) >= 50 ? "green" : "amber"} delay={100} />
              <KpiCard label="Profit Factor" value={(status?.profit_factor ?? 0).toFixed(2)} sub={`W $${(status?.avg_win ?? 0).toFixed(0)} | L $${(status?.avg_loss ?? 0).toFixed(0)}`} accent={(status?.profit_factor ?? 0) >= 1.5 ? "green" : "amber"} delay={150} />
              <KpiCard label="Daily P&L" value={`${(status?.daily_pnl ?? 0) >= 0 ? "+" : ""}$${fmtUsd(status?.daily_pnl ?? 0)}`} sub={`${status?.daily_trades ?? 0} trades`} accent={(status?.daily_pnl ?? 0) >= 0 ? "green" : "red"} delay={200} />
              <KpiCard label="Monthly P&L" value={`${(status?.monthly_pnl ?? 0) >= 0 ? "+" : ""}$${fmtUsd(status?.monthly_pnl ?? 0)}`} sub={status?.monthly_target_reached ? "Target hit" : "In progress"} accent={status?.monthly_target_reached ? "green" : "cyan"} delay={250} />
              <KpiCard label="Drawdown" value={`${(status?.current_drawdown_pct ?? 0).toFixed(2)}%`} accent={(status?.current_drawdown_pct ?? 0) > 3 ? "red" : "cyan"} delay={300} />
              <KpiCard label="Signals" value={status?.signals_generated ?? 0} sub={`${status?.active_trades ?? 0} active`} accent="purple" delay={350} />
            </div>

            {/* ── Gateway Status Strip ──────────────────────── */}
            {gateway && (
              <div className="flex items-center gap-3 mb-5 px-3 py-2 rounded-lg border border-white/[0.06] bg-white/[0.02] text-[10px] font-mono-nums animate-stagger-in" style={{ animationDelay: "400ms" }}>
                <span className="text-slate-500 font-display font-semibold uppercase tracking-wider">Gateway</span>
                <span className="flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${gateway.kill_switch?.triggered ? "bg-[#ff3366]" : "bg-[#00ff88]"}`} />
                  <span className={gateway.kill_switch?.triggered ? "text-[#ff3366]" : "text-[#00ff88]"}>
                    {gateway.kill_switch?.triggered ? "Kill Switch" : "Healthy"}
                  </span>
                </span>
                {gateway.rate_limit && (
                  <span className="text-slate-400">
                    Rate: {gateway.rate_limit.remaining}/{gateway.rate_limit.limit}
                  </span>
                )}
                {gateway.active_locks != null && (
                  <span className={gateway.active_locks > 0 ? "text-[#ffaa00]" : "text-slate-500"}>
                    Locks: {gateway.active_locks}
                  </span>
                )}
                {gateway.queue_depth != null && gateway.queue_depth > 0 && (
                  <span className="text-[#ffaa00]">Queue: {gateway.queue_depth}</span>
                )}
              </div>
            )}

            {/* ── Tab Navigation ────────────────────────────── */}
            <div className="flex gap-1 mb-5 overflow-x-auto border-b border-white/[0.06] pb-0">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`relative px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors font-display ${
                    tab === t.key ? "text-[#00f0ff]" : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {t.label}
                  {(t.count ?? 0) > 0 && (
                    <span className={`ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full font-mono-nums ${tab === t.key ? "bg-[#00f0ff]/10 text-[#00f0ff]" : "bg-white/5 text-slate-400"}`}>
                      {t.count}
                    </span>
                  )}
                  {tab === t.key && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#00f0ff] rounded-full shadow-[0_0_8px_rgba(0,240,255,0.4)]" />
                  )}
                </button>
              ))}
            </div>

            {/* ── Tab Content ────────────────────────────────── */}
            {tab === "overview" && (
              <>
                <BotStatusPanel
                  status={status}
                  positions={positions}
                  balance={balance}
                  wallet={wallet}
                  trades={trades}
                  openOrders={openOrders}
                  closingSymbol={closingSymbol}
                  onSetCloseConfirm={setCloseConfirm}
                  onClosePartial={closePartial}
                  onSetTab={setTab}
                />
                <BotPerformanceMetrics status={status} />
              </>
            )}

            {tab === "positions" && (
              <BotWalletPanel
                status={status}
                positions={positions}
                wallet={wallet}
                openOrders={openOrders}
                closingSymbol={closingSymbol}
                orderResult={orderResult}
                onSetCloseConfirm={setCloseConfirm}
                onClosePartial={closePartial}
                onSubmitManualOrder={submitManualOrder}
                orderSubmitting={orderSubmitting}
                onViewChart={navigateToChart}
              />
            )}

            {(tab === "trades" || tab === "signals" || tab === "scan") && (
              <BotTradeControls
                trades={trades}
                swarmSignals={swarmSignals}
                isRunning={isRunning}
                isRealtime={isRealtime}
                delayMs={delayMs}
                tickers={tickers}
                activeTab={tab}
              />
            )}

            {tab === "settings" && (
              <div className="space-y-5">
                {/* Trading Mode + Telegram — admin only */}
                <div className="rounded-lg border border-white/10 p-4 bg-[#0d1117] space-y-3">
                  {isAdmin && (
                    <div>
                      <h3 className="text-sm font-semibold text-white mb-2">Trading Mode</h3>
                      <div className="flex gap-2">
                        <button
                          disabled={modeSwitching}
                          className={`px-3 py-1.5 rounded text-xs ${isDemo ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" : "bg-white/5 text-slate-400"}`}
                          onClick={() => handleModeSwitch(true)}
                        >
                          Demo Mode
                        </button>
                        <button
                          disabled={modeSwitching}
                          className={`px-3 py-1.5 rounded text-xs ${isDemo === false ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-white/5 text-slate-400"}`}
                          onClick={() => handleModeSwitch(false)}
                        >
                          LIVE
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="text-xs text-slate-400">
                    Telegram:{" "}
                    {status?.telegram_connected
                      ? <span className="text-[#00ff88]">Connected</span>
                      : <span className="text-slate-500">Not configured</span>
                    }
                  </div>
                </div>

                <BotConfigPanel
                  status={status}
                  isRunning={isRunning}
                  balance={balance}
                  wallet={wallet}
                  onRefresh={refresh}
                />
              </div>
            )}
          </>
        )}

        {/* Live Mode Confirmation Modal */}
        {liveModeConfirmOpen && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center" onClick={() => setLiveModeConfirmOpen(false)}>
            <div className="bg-[#0d1117] border border-[#ff3366]/30 rounded-xl p-6 max-w-sm mx-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-sm font-bold text-[#ff3366] mb-3">Switch to LIVE Mode?</h3>
              <p className="text-xs text-slate-400 mb-4">
                This will use real Binance API keys and place real orders. Ensure your keys are configured for live trading.
              </p>
              <div className="flex gap-2">
                <button onClick={() => setLiveModeConfirmOpen(false)} className="flex-1 py-2 rounded-lg text-xs bg-white/[0.04] text-slate-400 hover:bg-white/[0.08]">Cancel</button>
                <button onClick={confirmLiveMode} className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#ff3366]/20 text-[#ff3366] hover:bg-[#ff3366]/30">
                  Switch to LIVE
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Close Confirmation Modal */}
        {closeConfirm && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center" onClick={() => setCloseConfirm(null)}>
            <div className="bg-[#0d1117] border border-white/[0.08] rounded-xl p-6 max-w-sm mx-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-sm font-bold mb-3">Close Position</h3>
              <p className="text-xs text-slate-400 mb-4">
                Close entire <span className="text-white font-bold">{closeConfirm.symbol}</span>{" "}
                <span className={closeConfirm.side === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"}>{closeConfirm.side}</span> position?
              </p>
              <div className="flex gap-2">
                <button onClick={() => setCloseConfirm(null)} className="flex-1 py-2 rounded-lg text-xs bg-white/[0.04] text-slate-400 hover:bg-white/[0.08]">Cancel</button>
                <button onClick={() => closePosition(closeConfirm.symbol, closeConfirm.side)}
                  className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#ff3366]/20 text-[#ff3366] hover:bg-[#ff3366]/30">
                  Close Position
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Status Bar ──────────────────────────────────── */}
        <StatusBar
          engineHealth={engineHealth}
          wsStatus={wsStatus}
          binanceStatus={binanceStatus}
          isRunning={isRunning}
          isTestnet={status?.is_testnet}
          lastRefresh={lastRefresh}
        />
      </div>
    </div>
  );
}
