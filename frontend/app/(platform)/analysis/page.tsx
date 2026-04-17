"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { fetcher } from "@/lib/fetcher";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { SignalFeed } from "@/components/SignalFeed";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { Footer } from "@/components/Footer";
import type { TradingSignal } from "@/types/swarm";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { Switch } from "@/components/ui/switch";
import dynamic from "next/dynamic";
import type { EnabledIndicators } from "@/components/FinancialChart";
import { PositionInfoBar } from "@/components/PositionInfoBar";

function ChartLoadingFallback() {
  return (
    <div className="flex items-center justify-center h-full bg-[var(--u2-surface-overlay)] rounded-lg">
      <div className="flex flex-col items-center gap-2">
        <div className="h-6 w-6 border-2 border-[#00f0ff]/40 border-t-[#00f0ff] rounded-full animate-spin" />
        <span className="text-[10px] text-[var(--u2-text-muted)] font-display">Loading chart…</span>
      </div>
    </div>
  );
}

const FinancialChart = dynamic(
  () => import("@/components/FinancialChart").then((mod) => mod.FinancialChart),
  {
    ssr: false,
    loading: () => <ChartLoadingFallback />,
  }
);
import { useTradingContext } from "@/contexts/TradingContext";
import type { ClosedTrade } from "@/components/chart/TradeHistoryOverlay";
import { PortfolioSummaryBar } from "@/components/PortfolioSummaryBar";
import { TimeframeSyncBanner } from "@/components/TimeframeSyncBanner";

import { AVAILABLE_SYMBOLS, ANALYSIS_TIMEFRAMES } from "@/lib/trading-constants";
import { ConfluencePanel } from "@/components/analysis/ConfluencePanel";

const TIMEFRAMES = [...ANALYSIS_TIMEFRAMES];
const CHART_TIMEFRAMES = ANALYSIS_TIMEFRAMES;

export interface ScanZone {
  type: "order_block" | "fvg" | "breaker_block";
  subtype: "bullish" | "bearish";
  high: number;
  low: number;
  candle_date: string;
  is_mitigated?: boolean;
}

export interface WavePoint {
  label: string;
  price: number;
  time: string;
}

interface ScanSetup {
  setup_type: string;
  direction: string;
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  take_profit_2?: number;
  take_profit_3?: number;
  confidence: number;
  risk_reward: number;
  score: number;
  reasoning: string[];
  confirming_indicators?: string[];
  confluence_count?: number;
  zones?: ScanZone[];
  wave_points?: WavePoint[];
}

export default function AnalysisPage() {
  const { signals: wsSignals, wsStatus } = useSwarmContext();
  const allSymbolIds = useMemo(() => AVAILABLE_SYMBOLS.map((s) => `${s}USDT`), []);
  const { tickers, status: binanceStatus } = useBinanceStream(allSymbolIds);

  const {
    selectedSymbol, setSelectedSymbol,
    botStatus, activePositions,
    sealedOrders,
    selectedTimeframe: chartTfCtx, setSelectedTimeframe: setChartTfCtx,
    setScanTimeframe,
  } = useTradingContext();

  const [selectedTf, setSelectedTf] = useState("1h");
  const [multiTfMode, setMultiTfMode] = useState(false);
  const [multiTfResults, setMultiTfResults] = useState<Record<string, { setups: ScanSetup[]; error: string | null; loading: boolean }>>({});
  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState<ScanSetup[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [tab, setTab] = useState<"scan" | "signals" | "positions" | "chart" | "oi">("scan");

  // OI Dashboard state
  const [oiData, setOiData] = useState<{
    coins: Array<{
      symbol: string;
      oi_value: number | null;
      oi_over_volume: number | null;
      price: number | null;
      change_24h: number | null;
      volume_24h: number | null;
    }>;
    total_oi_usd: number;
    coin_count: number;
  } | null>(null);
  const [oiLoading, setOiLoading] = useState(false);
  const [oiError, setOiError] = useState<string | null>(null);
  const [oiSortKey, setOiSortKey] = useState<"oi_value" | "change_24h" | "oi_over_volume" | "volume_24h">("oi_value");
  const [oiSortDesc, setOiSortDesc] = useState(true);
  const chartTf = (CHART_TIMEFRAMES.includes(chartTfCtx as typeof CHART_TIMEFRAMES[number]) ? chartTfCtx : "1h") as typeof CHART_TIMEFRAMES[number];
  const setChartTf = (tf: typeof CHART_TIMEFRAMES[number]) => setChartTfCtx(tf);

  // SMC overlay toggles
  const [showOrderBlocks, setShowOrderBlocks] = useState(true);
  const [showFVG, setShowFVG] = useState(true);
  const [showBreakerBlocks, setShowBreakerBlocks] = useState(false);

  // Trade history overlay
  const [tradeHistory, setTradeHistory] = useState<ClosedTrade[]>([]);
  const [showTradeHistory, setShowTradeHistory] = useState(true);

  useEffect(() => {
    if (!selectedSymbol) return;
    const fetchHistory = async () => {
      try {
        const data = await fetcher<ClosedTrade[]>(`/api/bot?action=trade-history&symbol=${selectedSymbol}&limit=20`);
        setTradeHistory(data);
      } catch { /* silent */ }
    };
    fetchHistory();
    const interval = setInterval(fetchHistory, 60_000);
    return () => clearInterval(interval);
  }, [selectedSymbol]);

  // Fetch OI data when OI tab is opened (lazy load, 5-min refresh)
  useEffect(() => {
    if (tab !== "oi") return;
    if (oiData) return; // already loaded
    const load = async () => {
      setOiLoading(true);
      setOiError(null);
      try {
        const data = await fetcher<typeof oiData>("/api/open-interest?action=top");
        setOiData(data);
      } catch (e) {
        setOiError(e instanceof Error ? e.message : "Failed to load OI data");
      } finally {
        setOiLoading(false);
      }
    };
    load();
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleScan = useCallback(async () => {
    if (!multiTfMode) setScanTimeframe(selectedTf);
    if (multiTfMode) {
      // Multi-timeframe: scan all timeframes in parallel
      setScanning(true);
      const initial: Record<string, { setups: ScanSetup[]; error: string | null; loading: boolean }> = {};
      for (const tf of TIMEFRAMES) {
        initial[tf] = { setups: [], error: null, loading: true };
      }
      setMultiTfResults(initial);

      await Promise.all(TIMEFRAMES.map(async (tf) => {
        try {
          const data = await fetcher<{ setups?: ScanSetup[] }>(`/api/bot?action=scan&symbol=${selectedSymbol}&timeframe=${tf}`);
          setMultiTfResults((prev) => ({
            ...prev,
            [tf]: {
              setups: data.setups || [],
              error: (!data.setups || data.setups.length === 0) ? `No setups for ${tf}` : null,
              loading: false,
            },
          }));
        } catch {
          setMultiTfResults((prev) => ({
            ...prev,
            [tf]: { setups: [], error: "Scan failed", loading: false },
          }));
        }
      }));
      setScanning(false);
    } else {
      setScanning(true);
      setScanResults([]);
      setScanError(null);
      try {
        const data = await fetcher<{ setups?: ScanSetup[] }>(`/api/bot?action=scan&symbol=${selectedSymbol}&timeframe=${selectedTf}`);
        if (data.setups && data.setups.length > 0) {
          setScanResults(data.setups);
        } else {
          setScanError(`No setups found for ${selectedSymbol} ${selectedTf}`);
        }
      } catch {
        setScanError("Scan failed — check if bot is running");
      } finally {
        setScanning(false);
      }
    }
  }, [selectedSymbol, selectedTf, multiTfMode, setScanTimeframe]);

  const symbolSignals = useMemo(() => {
    return (wsSignals || []).filter(
      (s: TradingSignal) => s.symbol === selectedSymbol || selectedSymbol === "ALL"
    );
  }, [wsSignals, selectedSymbol]);

  const selectedPosition = useMemo(() => {
    return activePositions.find((p) => p.symbol === selectedSymbol);
  }, [activePositions, selectedSymbol]);

  const ticker = tickers[selectedSymbol];

  const chartIndicators: EnabledIndicators = useMemo(() => ({
    "market-structure": showOrderBlocks || showBreakerBlocks,
    "support-resistance": true,
  }), [showOrderBlocks, showBreakerBlocks]);

  return (
    <div className="flex flex-col min-h-screen trading-grid-bg" style={{ backgroundColor: "var(--u2-trade-surface, #0a0a0f)" }}>
      <Navbar />

      <main className="flex-grow">
        {/* Migration Banner */}
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-3">
          <Link
            href="/trading"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#00f0ff]/20 bg-[#00f0ff]/5 hover:bg-[#00f0ff]/10 transition-colors group"
          >
            <span className="text-sm text-slate-300">
              This page has moved under <span className="text-[#00f0ff] font-medium">/trading</span>. Try the new Trading Hub →
            </span>
            <span className="text-[#00f0ff] group-hover:translate-x-0.5 transition-transform">→</span>
          </Link>
        </div>
        <PortfolioSummaryBar />
        <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={allSymbolIds} />

        <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Market <span className="text-[#00f0ff]">Analysis</span>
              </h1>
              <p className="mt-0.5 text-[10px] text-slate-500 uppercase tracking-widest">
                EW + SMC real-time scan &middot; Orchestrator signals &middot; Live positions
              </p>
            </div>
            <div className="flex items-center gap-3">
              <WSStatusIndicator status={wsStatus} />
              {botStatus && (
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded border text-[10px] font-bold font-display ${
                  botStatus.is_running
                    ? "bg-[#00ff88]/10 border-[#00ff88]/20 text-[#00ff88]"
                    : "bg-[var(--u2-surface-overlay)] border-[var(--u2-border-subtle)] text-[var(--u2-text-muted)]"
                }`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${botStatus.is_running ? "bg-[#00ff88] animate-live-dot" : "bg-slate-600"}`} />
                  Bot {botStatus.is_running ? "LIVE" : "OFF"}
                  {botStatus.is_running && (
                    <span className="text-[var(--u2-text-muted)] ml-1 font-mono-nums">
                      {botStatus.active_trades} trades &middot; ${botStatus.wallet?.total_wallet_balance?.toFixed(0) || "—"}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Symbol Selector */}
          <div className="mb-4 overflow-x-auto pb-2 -mx-1">
            <div className="flex gap-1.5 px-1 min-w-max">
              {AVAILABLE_SYMBOLS.map((sym) => {
                const symId = `${sym}USDT`;
                const t = tickers[symId];
                const pos = activePositions.find((p) => p.symbol === symId);
                const isActive = symId === selectedSymbol;
                const positionBorder = pos
                  ? pos.side === "LONG"
                    ? "border-[#00ff88]/40 ring-1 ring-[#00ff88]/20"
                    : "border-[#ff3366]/40 ring-1 ring-[#ff3366]/20"
                  : "";
                return (
                  <button
                    key={sym}
                    onClick={() => setSelectedSymbol(symId)}
                    className={`flex flex-col items-center px-2.5 py-1.5 rounded text-[10px] font-bold font-mono-nums transition-all border ${
                      isActive
                        ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                        : pos
                          ? `bg-[var(--u2-surface-overlay)] ${positionBorder} text-[var(--u2-text-muted)] hover:text-[var(--u2-text-secondary)]`
                          : "bg-[var(--u2-surface-overlay)] border-[var(--u2-surface-hover)] text-[var(--u2-text-muted)] hover:text-[var(--u2-text-secondary)] hover:border-white/10"
                    }`}
                  >
                    <span>{sym}</span>
                    {t && (
                      <span className={`text-[9px] mt-0.5 ${(t.priceChangePct24h ?? 0) >= 0 ? "text-[#00ff88]/70" : "text-[#ff3366]/70"}`}>
                        ${(t.price ?? 0) < 1 ? (t.price ?? 0).toFixed(4) : (t.price ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </span>
                    )}
                    {pos && (
                      <>
                        <span className={`text-[8px] mt-0.5 px-1 rounded-sm ${pos.side === "LONG" ? "bg-[#00ff88]/20 text-[#00ff88]" : "bg-[#ff3366]/20 text-[#ff3366]"}`}>
                          {pos.side}
                        </span>
                        <span className="text-[7px] text-[#ffaa00]/60 mt-0.5">No scan</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Position Banner */}
          {selectedPosition && (() => {
            const sealed = sealedOrders?.find((s) => s.symbol === selectedPosition.symbol);
            return (
              <div className={`mb-4 rounded-lg border px-4 py-3 flex flex-col gap-2 ${
                selectedPosition.unrealized_pnl >= 0
                  ? "border-[#00ff88]/20 bg-[#00ff88]/[0.03]"
                  : "border-[#ff3366]/20 bg-[#ff3366]/[0.03]"
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-4">
                    <span className={`text-sm font-bold font-display ${selectedPosition.side === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {selectedPosition.side} {selectedPosition.symbol.replace("USDT", "")}
                    </span>
                    <div className="text-[10px] text-[var(--u2-text-muted)] font-mono-nums">
                      Entry: <span className="text-[var(--u2-text-primary)]">${selectedPosition.entry_price.toLocaleString()}</span>
                      <span className="mx-2 text-slate-500">|</span>
                      {selectedPosition.leverage}x
                      <span className="mx-2 text-slate-500">|</span>
                      Qty: {selectedPosition.position_amt}
                    </div>
                  </div>
                  <div className={`text-sm font-bold font-mono-nums ${(selectedPosition.unrealized_pnl ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                    {(selectedPosition.unrealized_pnl ?? 0) >= 0 ? "+" : ""}{(selectedPosition.unrealized_pnl ?? 0).toFixed(2)} USDT
                  </div>
                </div>
                {/* Sealed SL/TP levels */}
                {sealed ? (
                  <div className="flex items-center gap-3 text-[9px] font-mono-nums border-t border-white/[0.04] pt-2">
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20">SEALED</span>
                    <span className="text-[#ff3366]">SL ${sealed.stop_loss.toLocaleString()}</span>
                    <span className="text-[#00ff88]">TP1 ${sealed.take_profit_1.toLocaleString()}{sealed.tp1_filled ? " (filled)" : ""}</span>
                    {sealed.take_profit_2 > 0 && (
                      <span className="text-[#00ff88]">TP2 ${sealed.take_profit_2.toLocaleString()}{sealed.tp2_filled ? " (filled)" : ""}</span>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[9px] border-t border-white/[0.04] pt-2">
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-[#ff3366]/10 text-[#ff3366] border border-[#ff3366]/20 animate-pulse">UNPROTECTED</span>
                    <span className="text-[#ff3366]/70">SL/TP bekleniyor — reconciler yakinda yerlestirecek</span>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Tabs */}
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mb-5">
            <TabsList variant="line" className="mb-5">
              <TabsTrigger value="scan">EW+SMC Scan</TabsTrigger>
              <TabsTrigger value="chart">Chart</TabsTrigger>
              <TabsTrigger value="signals">Signals ({(wsSignals || []).length})</TabsTrigger>
              <TabsTrigger value="positions">Positions ({activePositions.length})</TabsTrigger>
              <TabsTrigger value="oi">Open Interest</TabsTrigger>
            </TabsList>

          {/* ── Tab: Scan ── */}
          <TabsContent value="scan">
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                {/* Multi-TF toggle */}
                <button
                  type="button"
                  onClick={() => setMultiTfMode((v) => !v)}
                  className={`px-3 py-1.5 rounded text-[10px] font-bold font-display border transition-all ${
                    multiTfMode
                      ? "bg-purple-500/20 border-purple-500/40 text-purple-400"
                      : "hover:opacity-80"
                  }`}
                  style={!multiTfMode ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" } : undefined}
                  title="Scan all timeframes simultaneously"
                >
                  {multiTfMode ? "Multi-TF ON" : "Multi-TF"}
                </button>

                {!multiTfMode && (
                  <Tabs value={selectedTf} onValueChange={setSelectedTf}>
                    <TabsList variant="line">
                      {TIMEFRAMES.map((tf) => (
                        <TabsTrigger key={tf} value={tf}>{tf}</TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                )}
                {multiTfMode && (
                  <span className="text-[10px] text-purple-400 font-display font-bold">
                    All TF: {TIMEFRAMES.join(", ")}
                  </span>
                )}
                <button
                  onClick={handleScan}
                  disabled={scanning}
                  className="px-5 py-1.5 rounded-lg bg-[#00f0ff] hover:bg-[#00d4e0] text-black text-xs font-bold font-display transition-all disabled:bg-slate-800 disabled:text-[var(--u2-text-muted)] flex items-center gap-1.5"
                >
                  {scanning && <span className="h-3 w-3 border-2 border-black/30 border-t-transparent rounded-full animate-spin" />}
                  {scanning ? "Scanning..." : multiTfMode ? `Scan All TF — ${selectedSymbol.replace("USDT", "")}` : `Scan ${selectedSymbol.replace("USDT", "")} ${selectedTf}`}
                </button>
                {ticker && (
                  <div className="text-[10px] text-[var(--u2-text-muted)] ml-auto font-mono-nums">
                    Live: <span className="text-[#00f0ff] font-bold">${ticker.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                    <span className={`ml-2 ${(ticker.priceChangePct24h ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {(ticker.priceChangePct24h ?? 0) >= 0 ? "+" : ""}{(ticker.priceChangePct24h ?? 0).toFixed(2)}%
                    </span>
                  </div>
                )}
              </div>

              {/* SMC Overlay Controls */}
              <div className="flex flex-wrap items-center gap-4 mb-5 rounded-lg border px-4 py-2.5" style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.03)' }}>
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">SMC Overlays</span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Switch checked={showOrderBlocks} onCheckedChange={setShowOrderBlocks} size="sm" />
                  <span className="text-xs font-medium" style={{ color: showOrderBlocks ? 'var(--u2-text-primary)' : 'var(--u2-text-muted)' }}>Order Blocks</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Switch checked={showFVG} onCheckedChange={setShowFVG} size="sm" />
                  <span className="text-xs font-medium" style={{ color: showFVG ? 'var(--u2-text-primary)' : 'var(--u2-text-muted)' }}>FVG</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Switch checked={showBreakerBlocks} onCheckedChange={setShowBreakerBlocks} size="sm" />
                  <span className="text-xs font-medium" style={{ color: showBreakerBlocks ? 'var(--u2-text-primary)' : 'var(--u2-text-muted)' }}>Breaker Blocks</span>
                </label>
              </div>

              {/* Confluence Panel */}
              {multiTfMode && Object.keys(multiTfResults).length > 0 && (
                <ConfluencePanel
                  timeframes={TIMEFRAMES}
                  results={multiTfResults}
                  symbol={selectedSymbol}
                />
              )}

              {/* Multi-TF Results Grid */}
              {multiTfMode && Object.keys(multiTfResults).length > 0 && (
                <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {TIMEFRAMES.map((tf) => {
                    const tfData = multiTfResults[tf];
                    if (!tfData) return null;
                    const topSetup = tfData.setups[0];
                    const isLoading = tfData.loading;
                    return (
                      <div
                        key={tf}
                        className={`rounded-lg border p-3 transition-all cursor-pointer ${
                          !isLoading && topSetup
                            ? topSetup.direction === "LONG"
                              ? "border-[#00ff88]/20 bg-[#00ff88]/[0.03] hover:border-[#00ff88]/40"
                              : "border-[#ff3366]/20 bg-[#ff3366]/[0.03] hover:border-[#ff3366]/40"
                            : "hover:border-[#00f0ff]/20"
                        }`}
                        style={!topSetup && !isLoading ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)" } : undefined}
                        onClick={() => { if (!isLoading) { setSelectedTf(tf); setMultiTfMode(false); } }}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold font-display text-[#00f0ff]">{tf}</span>
                          {isLoading ? (
                            <span className="h-3.5 w-3.5 rounded-full border-2 border-[#00f0ff]/40 border-t-[#00f0ff] animate-spin" />
                          ) : topSetup ? (
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${
                              topSetup.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
                            }`}>{topSetup.direction}</span>
                          ) : (
                            <span className="text-[9px] text-slate-400">—</span>
                          )}
                        </div>
                        {isLoading ? (
                          <div className="space-y-1.5">
                            <div className="h-2 rounded bg-white/[0.04] animate-pulse" />
                            <div className="h-2 w-3/4 rounded bg-white/[0.04] animate-pulse" />
                          </div>
                        ) : topSetup ? (
                          <>
                            <p className="text-[10px] font-mono-nums" style={{ color: "var(--u2-text-muted)" }}>
                              Conf: <span className="text-[#00f0ff] font-bold">{((topSetup.confidence ?? 0) * 100).toFixed(0)}%</span>
                              <span className="mx-1.5 text-slate-500">·</span>
                              R:R: <span className="text-[#ffaa00] font-bold">{topSetup.risk_reward?.toFixed(1) ?? "—"}x</span>
                            </p>
                            <p className="text-[10px] font-mono-nums mt-1" style={{ color: "var(--u2-text-muted)" }}>
                              {topSetup.setup_type.replace(/_/g, " ")}
                            </p>
                            {tfData.setups.length > 1 && (
                              <p className="text-[9px] mt-1" style={{ color: "var(--u2-text-muted)" }}>
                                +{tfData.setups.length - 1} more setup{tfData.setups.length > 2 ? "s" : ""}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>
                            {tfData.error || "No setups"}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!multiTfMode && scanError && (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-8 text-center">
                  <p className="text-xs text-[var(--u2-text-muted)]">{scanError}</p>
                  <p className="text-[10px] text-[var(--u2-text-muted)] mt-2">Try different timeframe or symbol</p>
                </div>
              )}

              {!multiTfMode && scanResults.length > 0 && (
                <div className="space-y-3">
                  {scanResults.map((setup, i) => {
                    const isLong = setup.direction === "LONG";
                    const slPct = setup.entry_price > 0 ? Math.abs((setup.stop_loss ?? 0) - setup.entry_price) / setup.entry_price * 100 : 0;
                    const tp1Pct = setup.entry_price > 0 ? Math.abs((setup.take_profit_1 ?? 0) - setup.entry_price) / setup.entry_price * 100 : 0;
                    return (
                      <div
                        key={i}
                        className={`rounded-lg border p-4 animate-stagger-in ${
                          isLong ? "border-[#00ff88]/20 bg-[#00ff88]/[0.03]" : "border-[#ff3366]/20 bg-[#ff3366]/[0.03]"
                        }`}
                        style={{ animationDelay: `${i * 0.05}s` }}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <span className={`text-sm font-bold font-display ${isLong ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                              {setup.direction}
                            </span>
                            <span className="text-[10px] text-[var(--u2-text-muted)] bg-[var(--u2-surface-hover)] px-2 py-0.5 rounded-sm font-display">
                              {setup.setup_type.replace(/_/g, " ")}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-mono-nums">
                            <span className="text-[10px] text-[var(--u2-text-muted)]">
                              Conf: <span className="text-[#00f0ff] font-bold">{((setup.confidence ?? 0) * 100).toFixed(0)}%</span>
                            </span>
                            <span className="text-[10px] text-[var(--u2-text-muted)]">
                              R:R: <span className="text-[#ffaa00] font-bold">{setup.risk_reward?.toFixed(1) || "—"}x</span>
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                          <div className="bg-[var(--u2-surface-overlay)] rounded-lg px-3 py-2 border border-[var(--u2-surface-hover)]">
                            <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display">Entry</div>
                            <div className="text-xs text-[var(--u2-text-primary)] font-mono-nums">${setup.entry_price.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                          </div>
                          <div className="bg-[#ff3366]/[0.05] rounded-lg px-3 py-2 border border-[#ff3366]/10">
                            <div className="text-[9px] text-[#ff3366]/70 uppercase tracking-widest font-display">SL ({slPct.toFixed(1)}%)</div>
                            <div className="text-xs text-[#ff3366] font-mono-nums">${setup.stop_loss.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                          </div>
                          <div className="bg-[#00ff88]/[0.05] rounded-lg px-3 py-2 border border-[#00ff88]/10">
                            <div className="text-[9px] text-[#00ff88]/70 uppercase tracking-widest font-display">TP1 ({tp1Pct.toFixed(1)}%)</div>
                            <div className="text-xs text-[#00ff88] font-mono-nums">${setup.take_profit_1.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                          </div>
                          {setup.take_profit_2 && setup.take_profit_2 > 0 && (
                            <div className="bg-[#00ff88]/[0.05] rounded-lg px-3 py-2 border border-[#00ff88]/10">
                              <div className="text-[9px] text-[#00ff88]/70 uppercase tracking-widest font-display">TP2</div>
                              <div className="text-xs text-[#00ff88] font-mono-nums">${setup.take_profit_2.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                            </div>
                          )}
                        </div>

                        {setup.confluence_count && setup.confluence_count > 0 && (
                          <div className="mb-2">
                            <span className="text-[10px] text-purple-400 mr-2 font-display">Confluence: {setup.confluence_count}</span>
                            {setup.confirming_indicators?.map((ind, j) => (
                              <span key={j} className="text-[9px] bg-purple-500/10 text-purple-400 px-1.5 py-0.5 rounded-sm mr-1 border border-purple-500/20">
                                {ind}
                              </span>
                            ))}
                          </div>
                        )}

                        {setup.reasoning && setup.reasoning.length > 0 && (
                          <div className="text-[10px] text-[var(--u2-text-muted)] leading-relaxed font-mono-nums">
                            {setup.reasoning.slice(0, 3).join(" · ")}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!scanning && scanResults.length === 0 && !scanError && Object.keys(multiTfResults).length === 0 && (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-12 text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-xl border border-[var(--u2-border-subtle)] flex items-center justify-center text-3xl">
                    🔍
                  </div>
                  <h3 className="text-sm font-bold text-[var(--u2-text-primary)] mb-2 font-display">Run EW+SMC Analysis</h3>
                  <p className="text-[10px] text-[var(--u2-text-muted)] max-w-md mx-auto mb-4">
                    {multiTfMode
                      ? `Click "Scan All TF" to analyze ${selectedSymbol.replace("USDT", "")} across all timeframes simultaneously.`
                      : `Select a coin and timeframe, then click Scan to find Elliott Wave + Smart Money setups.`}
                  </p>
                  <div className="flex items-center justify-center gap-3 text-[10px]">
                    <span className="px-2 py-1 rounded bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20 font-bold">EW Wave 3/5</span>
                    <span className="px-2 py-1 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20 font-bold">Order Blocks</span>
                    <span className="px-2 py-1 rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20 font-bold">FVG</span>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* ── Tab: Chart ── */}
          <TabsContent value="chart">
            <div>
              {/* Chart controls: timeframe + SMC overlays on one bar */}
              <div className="flex flex-wrap items-center gap-3 mb-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-2.5">
                {/* Timeframe selector */}
                <div className="flex items-center gap-1.5 mr-2">
                  {CHART_TIMEFRAMES.map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setChartTf(tf)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold font-mono-nums border transition-all ${
                        chartTf === tf
                          ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                          : "hover:opacity-80"
                      }`}
                      style={chartTf !== tf ? { borderColor: "var(--u2-border-subtle)", background: "transparent", color: "var(--u2-text-muted)" } : undefined}
                    >
                      {tf}
                    </button>
                  ))}
                </div>

                <div className="w-px h-4 bg-white/[0.06]" />

                <span className="text-[10px] font-bold uppercase tracking-widest font-display" style={{ color: 'var(--u2-text-muted)' }}>SMC</span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Switch checked={showOrderBlocks} onCheckedChange={setShowOrderBlocks} size="sm" />
                  <span className="text-xs font-medium" style={{ color: showOrderBlocks ? 'var(--u2-text-primary)' : 'var(--u2-text-muted)' }}>OB</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Switch checked={showFVG} onCheckedChange={setShowFVG} size="sm" />
                  <span className="text-xs font-medium" style={{ color: showFVG ? 'var(--u2-text-primary)' : 'var(--u2-text-muted)' }}>FVG</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Switch checked={showBreakerBlocks} onCheckedChange={setShowBreakerBlocks} size="sm" />
                  <span className="text-xs font-medium" style={{ color: showBreakerBlocks ? 'var(--u2-text-primary)' : 'var(--u2-text-muted)' }}>BB</span>
                </label>

                <div className="w-px h-4 bg-white/[0.06]" />

                <button
                  onClick={() => setShowTradeHistory(!showTradeHistory)}
                  className={`px-2 py-1 text-xs rounded font-bold font-display transition-all ${showTradeHistory ? 'bg-blue-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}
                >
                  Trade History
                </button>

                {/* Current price badge */}
                {ticker && (
                  <div className="ml-auto flex items-center gap-2 text-[10px] font-mono-nums">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
                    <span className="text-[#00f0ff] font-bold">${ticker.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                    <span className={(ticker.priceChangePct24h ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}>
                      {(ticker.priceChangePct24h ?? 0) >= 0 ? "+" : ""}{(ticker.priceChangePct24h ?? 0).toFixed(2)}%
                    </span>
                  </div>
                )}
              </div>

              <TimeframeSyncBanner />
              {sealedOrders && sealedOrders.length > 0 && (
                <PositionInfoBar seals={sealedOrders} />
              )}
              <div className="rounded-xl border border-white/[0.06] overflow-hidden" style={{ height: '620px' }}>
                <FinancialChart
                  symbol={selectedSymbol}
                  interval={chartTf}
                  enabledIndicators={chartIndicators}
                  sealedOrders={sealedOrders}
                  tradeHistory={showTradeHistory ? tradeHistory : []}
                />
              </div>
            </div>
          </TabsContent>

          {/* ── Tab: Signals ── */}
          <TabsContent value="signals">
            <div>
              <SignalFeed signals={symbolSignals} livePrices={tickers} />
              {symbolSignals.length === 0 && (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-8 text-center mt-4">
                  <p className="text-xs text-[var(--u2-text-muted)]">No signals for {selectedSymbol.replace("USDT", "")} yet</p>
                  <p className="text-[10px] text-[var(--u2-text-muted)] mt-1">Orchestrator generates signals every scan cycle</p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* ── Tab: Positions ── */}
          <TabsContent value="positions">
            <div>
              {activePositions.length === 0 ? (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-8 text-center">
                  <div className="text-3xl mb-3">💼</div>
                  <p className="text-xs text-[var(--u2-text-muted)] font-display">No open positions</p>
                  <p className="text-[10px] text-[var(--u2-text-muted)] mt-1">
                    {botStatus?.is_running ? "Bot is running — waiting for signals" : "Start the bot to begin trading"}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activePositions.map((pos) => {
                    const t = tickers[pos.symbol];
                    const pnlPct = pos.entry_price > 0 ? ((pos.unrealized_pnl ?? 0) / (pos.entry_price * pos.position_amt / pos.leverage)) * 100 : 0;
                    const isProfit = (pos.unrealized_pnl ?? 0) >= 0;
                    return (
                      <div
                        key={pos.symbol}
                        onClick={() => setSelectedSymbol(pos.symbol)}
                        className={`rounded-lg border p-3 cursor-pointer transition-all hover:border-[#00f0ff]/20 ${
                          pos.symbol === selectedSymbol ? "border-[#00f0ff]/30 bg-[#00f0ff]/[0.03]" : "border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-sm ${
                              pos.side === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
                            }`}>
                              {pos.side}
                            </span>
                            <span className="text-sm font-bold text-[var(--u2-text-primary)] font-display">{pos.symbol.replace("USDT", "")}</span>
                            <span className="text-[10px] text-[#ffaa00] font-mono-nums">{pos.leverage}x</span>
                          </div>
                          <div className="text-right">
                            <div className={`text-xs font-bold font-mono-nums ${isProfit ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                              {isProfit ? "+" : ""}{(pos.unrealized_pnl ?? 0).toFixed(2)} USDT
                            </div>
                            <div className={`text-[9px] font-mono-nums ${isProfit ? "text-[#00ff88]/70" : "text-[#ff3366]/70"}`}>
                              {isProfit ? "+" : ""}{(pnlPct ?? 0).toFixed(2)}%
                            </div>
                          </div>
                        </div>
                        <div className="mt-1.5 flex items-center gap-4 text-[10px] text-[var(--u2-text-muted)] font-mono-nums">
                          <span>Entry: <span className="text-[var(--u2-text-secondary)]">${pos.entry_price.toLocaleString()}</span></span>
                          {t && <span>Mark: <span className="text-[var(--u2-text-secondary)]">${t.price.toLocaleString()}</span></span>}
                          <span>Qty: <span className="text-[var(--u2-text-secondary)]">{pos.position_amt}</span></span>
                        </div>
                      </div>
                    );
                  })}

                  {botStatus?.wallet && (
                    <div className="mt-4 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-4">
                      <div className="grid grid-cols-3 gap-4 text-center">
                        <div>
                          <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display">Portfolio</div>
                          <div className="text-sm font-bold text-[var(--u2-text-primary)] font-mono-nums">${(botStatus.wallet.total_wallet_balance ?? 0).toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display">Available</div>
                          <div className="text-sm font-bold text-[var(--u2-text-primary)] font-mono-nums">${(botStatus.wallet.available_balance ?? 0).toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display">Total PnL</div>
                          <div className={`text-sm font-bold font-mono-nums ${
                            activePositions.reduce((s, p) => s + (p.unrealized_pnl ?? 0), 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"
                          }`}>
                            {activePositions.reduce((s, p) => s + (p.unrealized_pnl ?? 0), 0) >= 0 ? "+" : ""}
                            {activePositions.reduce((s, p) => s + (p.unrealized_pnl ?? 0), 0).toFixed(2)}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </TabsContent>
          {/* ── Tab: Open Interest ── */}
          <TabsContent value="oi">
            <div>
              {/* Header stats */}
              {oiData && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                    <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display mb-1">Total Crypto OI</div>
                    <div className="text-base font-bold text-[var(--u2-text-primary)] font-mono-nums">
                      ${(oiData.total_oi_usd / 1e9).toFixed(2)}B
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                    <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display mb-1">Coins Tracked</div>
                    <div className="text-base font-bold text-[var(--u2-text-primary)] font-mono-nums">{oiData.coin_count}</div>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 sm:block hidden">
                    <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display mb-1">Source</div>
                    <div className="text-xs font-bold text-[#00f0ff] font-display">Binance Futures</div>
                    <div className="text-[9px] text-[var(--u2-text-muted)] mt-0.5">5-min cache</div>
                  </div>
                </div>
              )}

              {/* Refresh button */}
              <div className="flex items-center gap-3 mb-3">
                <button
                  type="button"
                  onClick={() => { setOiData(null); setOiError(null); }}
                  disabled={oiLoading}
                  className="px-3 py-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] text-[10px] font-bold font-display text-[var(--u2-text-muted)] hover:text-[#00f0ff] hover:border-[#00f0ff]/20 transition-all disabled:opacity-40"
                >
                  {oiLoading ? "Loading..." : "Refresh"}
                </button>
                <span className="text-[9px] text-[var(--u2-text-muted)]">Sorted by: </span>
                {(["oi_value", "volume_24h", "oi_over_volume", "change_24h"] as const).map((key) => {
                  const labels: Record<string, string> = { oi_value: "OI", volume_24h: "Volume", oi_over_volume: "OI/Vol", change_24h: "24h%" };
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (oiSortKey === key) setOiSortDesc((v) => !v);
                        else { setOiSortKey(key); setOiSortDesc(true); }
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-bold font-display border transition-all ${
                        oiSortKey === key
                          ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                          : "border-white/[0.06] bg-transparent text-[var(--u2-text-muted)] hover:text-[var(--u2-text-secondary)]"
                      }`}
                    >
                      {labels[key]}{oiSortKey === key ? (oiSortDesc ? " ▼" : " ▲") : ""}
                    </button>
                  );
                })}
              </div>

              {/* Loading skeleton */}
              {oiLoading && (
                <div className="space-y-1.5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="h-10 rounded-lg border border-white/[0.04] bg-white/[0.02] animate-pulse" />
                  ))}
                </div>
              )}

              {/* Error */}
              {oiError && !oiLoading && (
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.05] p-6 text-center">
                  <p className="text-xs text-rose-400 font-display">{oiError}</p>
                  <button
                    type="button"
                    onClick={() => { setOiData(null); setOiError(null); }}
                    className="mt-3 text-[10px] text-[#00f0ff] underline underline-offset-2"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Table */}
              {oiData && !oiLoading && (() => {
                const sorted = [...oiData.coins].sort((a, b) => {
                  const av = a[oiSortKey] ?? -Infinity;
                  const bv = b[oiSortKey] ?? -Infinity;
                  return oiSortDesc ? (bv as number) - (av as number) : (av as number) - (bv as number);
                });
                return (
                  <div className="rounded-xl border border-white/[0.06] overflow-hidden">
                    {/* Table header */}
                    <div className="grid grid-cols-7 gap-2 px-4 py-2.5 bg-white/[0.03] border-b border-white/[0.05]">
                      {["#", "Coin", "OI (USD)", "OI/Volume", "Price", "24h%", "Volume 24h"].map((h) => (
                        <div key={h} className="text-[9px] font-bold uppercase tracking-widest text-[var(--u2-text-muted)] font-display">{h}</div>
                      ))}
                    </div>
                    {/* Table rows */}
                    <div className="divide-y divide-white/[0.03]">
                      {sorted.map((coin, idx) => {
                        const oiRising = (coin.change_24h ?? 0) > 0;
                        const oiValueB = coin.oi_value != null ? coin.oi_value / 1e9 : null;
                        const volB = coin.volume_24h != null ? coin.volume_24h / 1e9 : null;
                        return (
                          <div
                            key={coin.symbol}
                            className="grid grid-cols-7 gap-2 px-4 py-2.5 hover:bg-white/[0.02] transition-colors"
                          >
                            <div className="text-[10px] text-[var(--u2-text-muted)] font-mono-nums self-center">{idx + 1}</div>
                            <div className="text-xs font-bold text-[var(--u2-text-primary)] font-display self-center">{coin.symbol}</div>
                            <div className={`text-xs font-bold font-mono-nums self-center ${oiRising ? "text-emerald-400" : "text-rose-400"}`}>
                              {oiValueB != null ? `$${oiValueB.toFixed(2)}B` : "—"}
                            </div>
                            <div className="text-xs text-[var(--u2-text-secondary)] font-mono-nums self-center">
                              {coin.oi_over_volume != null ? coin.oi_over_volume.toFixed(2) : "—"}
                            </div>
                            <div className="text-xs text-[var(--u2-text-secondary)] font-mono-nums self-center">
                              {coin.price != null ? `$${coin.price.toLocaleString(undefined, { maximumFractionDigits: 4 })}` : "—"}
                            </div>
                            <div className={`text-xs font-bold font-mono-nums self-center ${
                              coin.change_24h == null ? "text-[var(--u2-text-muted)]"
                              : coin.change_24h >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}>
                              {coin.change_24h != null ? `${coin.change_24h >= 0 ? "+" : ""}${coin.change_24h.toFixed(2)}%` : "—"}
                            </div>
                            <div className="text-[10px] text-[var(--u2-text-muted)] font-mono-nums self-center">
                              {volB != null ? `$${volB.toFixed(2)}B` : "—"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Empty state */}
              {!oiData && !oiLoading && !oiError && (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-8 text-center">
                  <p className="text-xs text-[var(--u2-text-muted)] font-display">Click Refresh to load Open Interest data</p>
                </div>
              )}
            </div>
          </TabsContent>
          </Tabs>

          {/* Quick Links */}
          <div className="mt-8 flex gap-3">
            <Link href="/bot" className="px-4 py-2 rounded-xl border border-white/[0.06] bg-white/[0.03] text-[10px] text-slate-500 hover:text-[#00f0ff] hover:border-[#00f0ff]/20 transition-all duration-150 font-bold">
              Bot Dashboard &rarr;
            </Link>
            <Link href="/signals" className="px-4 py-2 rounded-xl border border-white/[0.06] bg-white/[0.03] text-[10px] text-slate-500 hover:text-[#00f0ff] hover:border-[#00f0ff]/20 transition-all duration-150 font-bold">
              Signal Feed &rarr;
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
