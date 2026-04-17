"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";

import { useUser } from "@/hooks/useUser";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useTradingContext } from "@/contexts/TradingContext";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { FundingRateBanner } from "@/components/FundingRateBanner";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { fetcher, postApi } from "@/lib/fetcher";
import type { TradingSignal } from "@/types/swarm";
import { Skeleton } from "@/components/ui/skeleton";

import type {
  BotStatus, Trade, BinanceBalance, WalletData, PositionOrders, TabKey, EngineHealth,
} from "./bot-types";
import {
  fetchBotStatus, fetchTrades, fetchBalance, fetchWallet, fetchOpenOrders, fmtUsd, pnlColor, getEngineHealth,
} from "./bot-types";

import BotStatusPanel, { KpiCard, KillSwitchBanner } from "./BotStatusPanel";
import BotWalletPanel from "./BotWalletPanel";
import BotTradeControls from "./BotTradeControls";
import { StatusBar } from "./StatusBar";

const BotConfigPanel = dynamic(() => import("./BotConfigPanel"), {
  loading: () => <div className="animate-pulse bg-white/[0.03] rounded-xl h-96" />,
});
const BotPerformanceMetrics = dynamic(() => import("./BotPerformanceMetrics"));

/* ================================================================== */
/*  Skeleton loaders                                                    */
/* ================================================================== */

function DashboardSkeleton() {
  return (
    <div className="space-y-4 mt-4">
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
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="bg-[#0d1117] border border-white/[0.06] rounded-lg p-3 space-y-2">
            <Skeleton className="h-2 w-16" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Main Dashboard                                                      */
/* ================================================================== */

export default function BotDashboard() {
  const { user, isLoading: userLoading, isLoggedIn, isAdmin } = useUser();
  const { navigateToChart, isDemo } = useTradingContext();

  // Swarm Context (Real-time data from AI Engine)
  const { signals: wsSignals, wsStatus, delayMs, isRealtime, botStatus, lastTrade } = useSwarmContext();
  const [restSignals, setRestSignals] = useState<TradingSignal[]>([]);
  const signalPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isWsConnected = wsStatus === "connected";
  const swarmSignals = isWsConnected && wsSignals.length > 0 ? wsSignals : restSignals;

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

  // Modals
  const [liveModeConfirmOpen, setLiveModeConfirmOpen] = useState(false);
  const [modeSwitching, setModeSwitching] = useState(false);
  const [closingSymbol, setClosingSymbol] = useState<string | null>(null);
  const [closeConfirm, setCloseConfirm] = useState<{ symbol: string; side: string } | null>(null);
  const [orderResult, setOrderResult] = useState<string | null>(null);
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  // Data Fetchers
  const refreshFast = useCallback(async () => {
    const [s, oo] = await Promise.all([fetchBotStatus(), fetchOpenOrders()]);
    setStatus(s);
    setOpenOrders(oo);
    setEngineHealth(getEngineHealth());
    setLastRefresh(new Date());
    if (loading) {
      const [t, b, w] = await Promise.all([fetchTrades(), fetchBalance(), fetchWallet()]);
      setTrades(t);
      setBalance(b);
      setWallet(w);
      setLoading(false);
    }
  }, [loading]);

  const refreshSlow = useCallback(async () => {
    const [t, b, w] = await Promise.all([fetchTrades(), fetchBalance(), fetchWallet()]);
    setTrades(t);
    setBalance(b);
    setWallet(w);
    fetcher<any>("/api/bot?action=gateway-status").then(setGateway).catch(() => setGateway(null));
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    await Promise.all([refreshFast(), refreshSlow()]);
    setLoading(false);
  }, [refreshFast, refreshSlow]);

  // Real-time WebSocket Sync
  useEffect(() => {
    if (botStatus) {
      if (botStatus.status) {
        setStatus(prev => (prev ? { ...prev, ...botStatus.status } : botStatus.status));
      }
      if (botStatus.wallet) {
        setWallet(prev => (prev ? { ...prev, ...botStatus.wallet } : botStatus.wallet));
      }
      setLastRefresh(new Date());
    }
  }, [botStatus]);

  useEffect(() => {
    if (lastTrade) {
      refreshFast();
      if (lastTrade.type === "swarm:trade.closed" || lastTrade.type === "swarm:position.closed") {
        refreshSlow();
      }
    }
  }, [lastTrade, refreshFast, refreshSlow]);

  // Polling management
  useEffect(() => {
    refreshFast();
    refreshSlow();
    const fastInterval = isWsConnected ? 15_000 : 5_000;
    const slowInterval = isWsConnected ? 60_000 : 30_000;
    const fastIv = setInterval(refreshFast, fastInterval);
    const slowIv = setInterval(refreshSlow, slowInterval);
    return () => { clearInterval(fastIv); clearInterval(slowIv); };
  }, [refreshFast, refreshSlow, isWsConnected]);

  const fetchSwarmSignals = useCallback(async () => {
    try {
      const data = await fetcher<{ signals?: TradingSignal[] }>("/api/swarm?action=signals&limit=50");
      if (data.signals && Array.isArray(data.signals)) setRestSignals(data.signals);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    fetchSwarmSignals();
    const iv = setInterval(fetchSwarmSignals, isWsConnected ? 30_000 : 15_000);
    return () => clearInterval(iv);
  }, [fetchSwarmSignals, isWsConnected]);

  // Binance Stream
  const activeSymbols = useMemo(() => {
    const fromSignals = swarmSignals.map((s) => s.symbol);
    const fromBot = status?.symbols?.map((s) => s.endsWith("USDT") ? s : `${s}USDT`) ?? [];
    const fromPositions = (wallet?.positions ?? status?.wallet?.positions ?? []).map((p) => p.symbol);
    return Array.from(new Set([...fromSignals, ...fromBot, ...fromPositions]));
  }, [swarmSignals, status, wallet]);
  const { tickers, status: binanceStatus } = useBinanceStream(activeSymbols);

  // Actions
  const handleModeSwitch = async (testnet: boolean) => {
    if (!testnet) { setLiveModeConfirmOpen(true); return; }
    setModeSwitching(true);
    try {
      await postApi("/api/bot?action=config", { binance_testnet: true });
      await refresh();
    } catch (e) { setOrderResult(`Error: ${e}`); }
    finally { setModeSwitching(false); }
  };

  const confirmLiveMode = async () => {
    setLiveModeConfirmOpen(false);
    setModeSwitching(true);
    try {
      await postApi("/api/bot?action=config", { binance_testnet: false });
      await refresh();
    } catch (e) { setOrderResult(`Error: ${e}`); }
    finally { setModeSwitching(false); }
  };

  const closePosition = async (symbol: string, positionSide: string) => {
    setClosingSymbol(symbol);
    try {
      const data = await postApi<any>("/api/bot?action=close-position", { symbol, position_side: positionSide });
      if (data.ok) setOrderResult(`Closed ${symbol} — P&L: $${(data.pnl_usdt ?? 0).toFixed(2)}`);
      else setOrderResult(`Error: ${data.detail || "Failed"}`);
      refresh();
    } catch (e) { setOrderResult(`Error: ${e}`); }
    finally { setClosingSymbol(null); setCloseConfirm(null); }
  };

  const closePartial = async (symbol: string, positionSide: string, percent: number) => {
    setClosingSymbol(symbol);
    try {
      const data = await postApi<any>("/api/bot?action=close-partial", { symbol, position_side: positionSide, percent });
      if (data.ok) setOrderResult(`Closed ${percent}% of ${symbol}`);
      else setOrderResult(`Error: ${data.detail || "Failed"}`);
      refresh();
    } catch (e) { setOrderResult(`Error: ${e}`); }
    finally { setClosingSymbol(null); }
  };

  const submitManualOrder = async (order: any) => {
    setOrderSubmitting(true);
    setOrderResult(null);
    try {
      const data = await postApi<any>("/api/bot?action=manual-order", {
        symbol: order.symbol,
        direction: order.direction,
        amount_usdt: parseFloat(order.amount),
        entry_price: order.entry ? parseFloat(order.entry) : undefined,
        stop_loss: order.sl ? parseFloat(order.sl) : undefined,
        take_profit: order.tp ? parseFloat(order.tp) : undefined,
      });
      if (data.ok) { setOrderResult("Order filled successfully"); refresh(); }
      else setOrderResult(`Error: ${data.detail || data.error || "Failed"}`);
    } catch (e) { setOrderResult(`Error: ${e}`); }
    finally { setOrderSubmitting(false); }
  };

  // UI Derived State
  const isRunning = status?.is_running ?? false;
  const positions = wallet?.positions ?? status?.wallet?.positions ?? [];
  const totalBalance = wallet?.total_wallet_balance ?? 0;
  const availableBalance = wallet?.available_balance ?? 0;
  const unrealizedPnl = wallet?.total_unrealized_pnl ?? 0;
  const marginUsed = wallet?.total_initial_margin ?? 0;
  const marginPct = totalBalance > 0 ? (marginUsed / totalBalance) * 100 : 0;

  if (userLoading) return <div className="flex items-center justify-center h-64"><Skeleton className="h-8 w-8 rounded-full animate-spin" /></div>;
  if (!isLoggedIn) return <div className="max-w-md mx-auto mt-24 text-center">Please sign in to access.</div>;

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: "overview", label: "Overview" },
    { key: "positions", label: "Positions", count: positions.length },
    { key: "trades", label: "Trades", count: trades.length },
    { key: "signals", label: "Signals", count: swarmSignals.length },
    { key: "scan", label: "Scan" },
    { key: "settings", label: "Settings" },
  ];

  return (
    <div className="text-white bot-grid-bg">
      <div className="max-w-[1400px] mx-auto px-3 py-4 sm:px-6 sm:py-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-5 gap-3 animate-stagger-in">
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight">Trading Terminal</h1>
            {isRunning ? (
              <span className="flex items-center gap-1.5 text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88] px-2.5 py-1 rounded-full border border-[#00ff88]/20">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" /> LIVE
              </span>
            ) : <span className="text-[10px] font-bold bg-slate-800 text-slate-500 px-2.5 py-1 rounded-full">STOPPED</span>}
            {status?.is_testnet && <span className="text-xs font-bold bg-[#ffaa00]/15 text-[#ffaa00] px-3 py-1.5 rounded-lg border-2 border-[#ffaa00]/30 animate-pulse">DEMO MODE</span>}
          </div>
          <div className="flex items-center gap-3">
            <WSStatusIndicator status={wsStatus} />
            <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-white/[0.06] bg-white/[0.02]">
              <span className={`h-1.5 w-1.5 rounded-full ${binanceStatus === "connected" ? "bg-[#00ff88] animate-live-dot" : "bg-slate-600"}`} />
              <span className="text-[10px] text-slate-500 font-mono-nums">Binance</span>
            </div>
          </div>
        </div>

        <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={activeSymbols} />
        <FundingRateBanner />

        {/* Banners */}
        {status?.is_testnet && !loading && (
          <div className="mt-3 mb-2 rounded-lg border-2 border-[#ffaa00]/30 bg-[#ffaa00]/[0.06] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-[#ffaa00] font-mono text-sm font-bold px-3 py-1 rounded-lg bg-[#ffaa00]/15 border-2 border-[#ffaa00]/25">DEMO</span>
              <p className="text-xs text-[#ffaa00]">Demo mode active — simulated trades.</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500">Balance</p>
              <p className="text-sm font-bold text-[#ffaa00]">${fmtUsd(totalBalance)}</p>
            </div>
          </div>
        )}

        {/* ── Non-Admin Banner ───────────────────────── */}
        {!isAdmin && !loading && (
          <div className="mt-3 mb-2 rounded-lg border border-[#ffaa00]/25 bg-[#ffaa00]/[0.04] px-4 py-3 flex items-center gap-3 animate-stagger-in">
            <span className="text-lg">🔒</span>
            <div className="flex-1">
              <p className="text-xs font-medium text-[#ffaa00]">Read-only mode — Admin permission required to start/stop bots or place orders.</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Contact the platform administrator to get bot control access.</p>
            </div>
          </div>
        )}

        {/* ── Engine Offline Banner ──────────────────── */}
        {engineHealth.status === "offline" && (
          <div className="mt-4 mb-3 rounded-lg border border-[#ff3366]/30 bg-[#ff3366]/[0.06] px-4 py-3 flex items-center justify-between">
            <p className="text-sm font-bold text-[#ff3366]">AI Engine Offline</p>
            <button onClick={refresh} className="text-xs font-bold border border-[#ff3366]/30 text-[#ff3366] px-3 py-1.5 rounded">Retry</button>
          </div>
        )}

        {loading ? <DashboardSkeleton /> : (
          <>
            {status?.kill_switch_triggered && (
              <KillSwitchBanner
                reason={status.kill_switch_reason ?? null}
                activatedAt={status.kill_switch_activated_at ?? null}
                isAdmin={isAdmin}
                onDeactivate={async () => {
                  await postApi("/api/bot?action=kill_switch_deactivate", { operator: user?.email });
                  refresh();
                }}
              />
            )}

            {/* Wallet Hero */}
            <div className="mt-4 mb-5 rounded-xl border border-white/[0.06] bg-[#0d1117] p-5 sm:p-6 animate-glow-border">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                <div>
                  <p className="text-[10px] uppercase text-slate-400 mb-1">Total Balance</p>
                  <p className="text-2xl sm:text-3xl font-bold">${fmtUsd(totalBalance)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-400 mb-1">Available</p>
                  <p className="text-2xl sm:text-3xl font-bold text-[#00f0ff]">${fmtUsd(availableBalance)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-400 mb-1">Unrealized P&L</p>
                  <p className={`text-2xl sm:text-3xl font-bold ${pnlColor(unrealizedPnl)}`}>
                    {unrealizedPnl >= 0 ? "+" : ""}${fmtUsd(unrealizedPnl)}
                  </p>
                  {status?.is_testnet && (
                    <p className="text-[9px] text-amber-500/70 mt-0.5">(Simulated)</p>
                  )}
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-400 mb-1">Margin Used</p>
                  <p className="text-2xl sm:text-3xl font-bold text-[#ffaa00]">${fmtUsd(marginUsed)}</p>
                </div>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 mb-5">
              <KpiCard label="Portfolio" value={`$${fmtUsd(status?.portfolio_usdt ?? 0)}`} accent="cyan" />
              <KpiCard label={status?.is_testnet ? "Total P&L (Sim)" : "Total P&L"} value={`$${fmtUsd(status?.total_pnl ?? 0)}`} sub={`${(status?.total_pnl_pct ?? 0).toFixed(2)}%`} accent={(status?.total_pnl ?? 0) >= 0 ? "green" : "red"} />
              <KpiCard label="Win Rate" value={`${(status?.win_rate ?? 0).toFixed(1)}%`} accent="green" />
              <KpiCard label={status?.is_testnet ? "Daily P&L (Sim)" : "Daily P&L"} value={`$${fmtUsd(status?.daily_pnl ?? 0)}`} accent={(status?.daily_pnl ?? 0) >= 0 ? "green" : "red"} />
              <KpiCard label="Drawdown" value={`${(status?.current_drawdown_pct ?? 0).toFixed(2)}%`} accent="red" />
            </div>

            {/* Tabs */}
            <div className="flex gap-1 mb-5 border-b border-white/[0.06]">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`px-4 py-2.5 text-sm font-medium ${tab === t.key ? "text-[#00f0ff] border-b-2 border-[#00f0ff]" : "text-slate-500"}`}
                >
                  {t.label} {t.count ? `(${t.count})` : ""}
                </button>
              ))}
            </div>

            {/* Tab Content */}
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
                {isAdmin && (
                  <div className="rounded-lg border border-white/10 p-4 bg-[#0d1117] space-y-3">
                    <h3 className="text-sm font-semibold">Trading Mode</h3>
                    <div className="flex gap-2">
                      <button onClick={() => handleModeSwitch(true)} className={`px-3 py-1.5 rounded text-xs ${isDemo ? "bg-amber-500/20 text-amber-400" : "bg-white/5"}`}>Demo</button>
                      <button onClick={() => handleModeSwitch(false)} className={`px-3 py-1.5 rounded text-xs ${!isDemo ? "bg-red-500/20 text-red-400" : "bg-white/5"}`}>LIVE</button>
                    </div>
                  </div>
                )}
                <BotConfigPanel status={status} isRunning={isRunning} balance={balance} wallet={wallet} onRefresh={refresh} />
              </div>
            )}
          </>
        )}

        <StatusBar
          engineHealth={engineHealth}
          wsStatus={wsStatus}
          binanceStatus={binanceStatus}
          isRunning={isRunning}
          isTestnet={status?.is_testnet}
          lastRefresh={lastRefresh}
        />

        {/* Modals */}
        {liveModeConfirmOpen && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
            <div className="bg-[#0d1117] border border-[#ff3366]/30 rounded-xl p-6 max-w-sm">
              <h3 className="font-bold text-[#ff3366] mb-3">Switch to LIVE Mode?</h3>
              <div className="flex gap-2">
                <button onClick={() => setLiveModeConfirmOpen(false)} className="flex-1 py-2 rounded bg-white/5">Cancel</button>
                <button onClick={confirmLiveMode} className="flex-1 py-2 rounded bg-[#ff3366]/20 text-[#ff3366]">Switch</button>
              </div>
            </div>
          </div>
        )}

        {closeConfirm && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
            <div className="bg-[#0d1117] border border-white/10 rounded-xl p-6 max-w-sm">
              <h3 className="font-bold mb-3">Close {closeConfirm.symbol}?</h3>
              <div className="flex gap-2">
                <button onClick={() => setCloseConfirm(null)} className="flex-1 py-2 rounded bg-white/5">Cancel</button>
                <button onClick={() => closePosition(closeConfirm.symbol, closeConfirm.side)} className="flex-1 py-2 rounded bg-[#ff3366]/20 text-[#ff3366]">Close</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
