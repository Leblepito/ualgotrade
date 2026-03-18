"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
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
import { FinancialChart, type EnabledIndicators } from "@/components/FinancialChart";

/* ── Shared symbol list (synced with BotDashboard + Signals) ── */
const AVAILABLE_SYMBOLS = [
  "BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "AVAX", "DOT", "MATIC",
  "LINK", "UNI", "ATOM", "LTC", "FIL", "APT", "ARB", "OP", "SUI", "NEAR",
  "PEPE", "WIF", "FET", "RENDER", "INJ", "SEI", "TIA", "JUP", "STX", "IMX",
  "BONK", "FLOKI", "AAVE", "MKR", "GRT", "SAND", "MANA", "AXS", "GALA", "ENS",
  "CRV", "DYDX", "1INCH", "COMP", "SNX", "SUSHI", "YFI", "BAL", "ZRX", "ALGO",
];

const TIMEFRAMES = ["15m", "1h", "4h"];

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
}

interface BotStatus {
  is_running: boolean;
  active_trades: number;
  daily_trades: number;
  portfolio_usdt: number;
  wallet?: {
    total_wallet_balance: number;
    available_balance: number;
    position_count: number;
    positions: Array<{
      symbol: string;
      side: string;
      position_amt: number;
      entry_price: number;
      unrealized_pnl: number;
      leverage: number;
      mark_price: number;
    }>;
  };
}

export default function AnalysisPage() {
  const { signals: wsSignals, wsStatus } = useSwarmContext();
  const allSymbolIds = useMemo(() => AVAILABLE_SYMBOLS.map((s) => `${s}USDT`), []);
  const { tickers, status: binanceStatus } = useBinanceStream(allSymbolIds);

  const [selectedSymbol, setSelectedSymbol] = useState("BTCUSDT");
  const [selectedTf, setSelectedTf] = useState("1h");
  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState<ScanSetup[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [tab, setTab] = useState<"scan" | "signals" | "positions" | "chart">("scan");

  // SMC overlay toggles
  const [showOrderBlocks, setShowOrderBlocks] = useState(true);
  const [showFVG, setShowFVG] = useState(true);
  const [showBreakerBlocks, setShowBreakerBlocks] = useState(false);

  useEffect(() => {
    const fetchBot = async () => {
      try {
        const res = await fetch("/api/bot?action=status");
        if (res.ok) setBotStatus(await res.json());
      } catch (err) { console.error("Failed to fetch bot status:", err); }
    };
    fetchBot();
    const iv = setInterval(fetchBot, 15_000);
    return () => clearInterval(iv);
  }, []);

  const handleScan = useCallback(async () => {
    setScanning(true);
    setScanResults([]);
    setScanError(null);
    try {
      const res = await fetch(`/api/bot?action=scan&symbol=${selectedSymbol}&timeframe=${selectedTf}`);
      const data = await res.json();
      if (data.setups && data.setups.length > 0) {
        setScanResults(data.setups);
      } else {
        setScanError(`No setups found for ${selectedSymbol} ${selectedTf}`);
      }
    } catch (err) {
      console.error("Scan failed:", err);
      setScanError("Scan failed — check if bot is running");
    } finally {
      setScanning(false);
    }
  }, [selectedSymbol, selectedTf]);

  const symbolSignals = useMemo(() => {
    return (wsSignals || []).filter(
      (s: TradingSignal) => s.symbol === selectedSymbol || selectedSymbol === "ALL"
    );
  }, [wsSignals, selectedSymbol]);

  const activePositions = useMemo(() => {
    return botStatus?.wallet?.positions || [];
  }, [botStatus]);

  const selectedPosition = useMemo(() => {
    return activePositions.find((p) => p.symbol === selectedSymbol);
  }, [activePositions, selectedSymbol]);

  const ticker = tickers[selectedSymbol];

  const chartIndicators: EnabledIndicators = useMemo(() => ({
    "market-structure": showOrderBlocks || showBreakerBlocks,
    "support-resistance": true,
  }), [showOrderBlocks, showBreakerBlocks]);

  return (
    <div className="flex flex-col min-h-screen bot-grid-bg" style={{ backgroundColor: "var(--u2-surface-base)" }}>
      <Navbar />

      <main className="flex-grow">
        <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={allSymbolIds} />

        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 animate-fade-in">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--u2-text-primary)] tracking-tight font-display">
                Market <span className="text-[#00f0ff]">Analysis</span>
              </h1>
              <p className="mt-1 text-[10px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display">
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
                return (
                  <button
                    key={sym}
                    onClick={() => setSelectedSymbol(symId)}
                    className={`flex flex-col items-center px-2.5 py-1.5 rounded text-[10px] font-bold font-mono-nums transition-all border ${
                      isActive
                        ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                        : "bg-[var(--u2-surface-overlay)] border-[var(--u2-surface-hover)] text-[var(--u2-text-muted)] hover:text-[var(--u2-text-secondary)] hover:border-white/10"
                    }`}
                  >
                    <span>{sym}</span>
                    {t && (
                      <span className={`text-[9px] mt-0.5 ${t.priceChangePct24h >= 0 ? "text-[#00ff88]/70" : "text-[#ff3366]/70"}`}>
                        ${t.price < 1 ? t.price.toFixed(4) : t.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </span>
                    )}
                    {pos && (
                      <span className={`text-[8px] mt-0.5 px-1 rounded-sm ${pos.side === "LONG" ? "bg-[#00ff88]/20 text-[#00ff88]" : "bg-[#ff3366]/20 text-[#ff3366]"}`}>
                        {pos.side}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Position Banner */}
          {selectedPosition && (
            <div className={`mb-4 rounded-lg border px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
              selectedPosition.unrealized_pnl >= 0
                ? "border-[#00ff88]/20 bg-[#00ff88]/[0.03]"
                : "border-[#ff3366]/20 bg-[#ff3366]/[0.03]"
            }`}>
              <div className="flex items-center gap-4">
                <span className={`text-sm font-bold font-display ${selectedPosition.side === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                  {selectedPosition.side} {selectedPosition.symbol.replace("USDT", "")}
                </span>
                <div className="text-[10px] text-[var(--u2-text-muted)] font-mono-nums">
                  Entry: <span className="text-[var(--u2-text-primary)]">${selectedPosition.entry_price.toLocaleString()}</span>
                  <span className="mx-2 text-slate-700">|</span>
                  {selectedPosition.leverage}x
                  <span className="mx-2 text-slate-700">|</span>
                  Qty: {selectedPosition.position_amt}
                </div>
              </div>
              <div className={`text-sm font-bold font-mono-nums ${selectedPosition.unrealized_pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                {selectedPosition.unrealized_pnl >= 0 ? "+" : ""}{selectedPosition.unrealized_pnl.toFixed(2)} USDT
              </div>
            </div>
          )}

          {/* Tabs */}
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mb-5">
            <TabsList variant="line" className="mb-5">
              <TabsTrigger value="scan">EW+SMC Scan</TabsTrigger>
              <TabsTrigger value="chart">Chart</TabsTrigger>
              <TabsTrigger value="signals">Signals ({(wsSignals || []).length})</TabsTrigger>
              <TabsTrigger value="positions">Positions ({activePositions.length})</TabsTrigger>
            </TabsList>

          {/* ── Tab: Scan ── */}
          <TabsContent value="scan">
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-5">
                <Tabs value={selectedTf} onValueChange={setSelectedTf}>
                  <TabsList variant="line">
                    {TIMEFRAMES.map((tf) => (
                      <TabsTrigger key={tf} value={tf}>{tf}</TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
                <button
                  onClick={handleScan}
                  disabled={scanning}
                  className="px-5 py-1.5 rounded-lg bg-[#00f0ff] hover:bg-[#00d4e0] text-black text-xs font-bold font-display transition-all disabled:bg-slate-800 disabled:text-[var(--u2-text-muted)]"
                >
                  {scanning ? "Scanning..." : `Scan ${selectedSymbol.replace("USDT", "")} ${selectedTf}`}
                </button>
                {ticker && (
                  <div className="text-[10px] text-[var(--u2-text-muted)] ml-auto font-mono-nums">
                    Live: <span className="text-[#00f0ff] font-bold">${ticker.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                    <span className={`ml-2 ${ticker.priceChangePct24h >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {ticker.priceChangePct24h >= 0 ? "+" : ""}{ticker.priceChangePct24h.toFixed(2)}%
                    </span>
                  </div>
                )}
              </div>

              {/* SMC Overlay Controls */}
              <div className="flex flex-wrap items-center gap-4 mb-5 rounded-lg border px-4 py-2.5" style={{ borderColor: 'var(--u2-border-subtle)', background: 'var(--u2-surface-raised)' }}>
                <span className="text-[10px] font-bold uppercase tracking-widest font-display" style={{ color: 'var(--u2-text-muted)' }}>SMC Overlays</span>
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

              {scanError && (
                <div className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-8 text-center">
                  <p className="text-xs text-[var(--u2-text-muted)]">{scanError}</p>
                  <p className="text-[10px] text-[var(--u2-text-muted)] mt-2">Try different timeframe or symbol</p>
                </div>
              )}

              {scanResults.length > 0 && (
                <div className="space-y-3">
                  {scanResults.map((setup, i) => {
                    const isLong = setup.direction === "LONG";
                    const slPct = Math.abs(setup.stop_loss - setup.entry_price) / setup.entry_price * 100;
                    const tp1Pct = Math.abs(setup.take_profit_1 - setup.entry_price) / setup.entry_price * 100;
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
                              Conf: <span className="text-[#00f0ff] font-bold">{(setup.confidence * 100).toFixed(0)}%</span>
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

              {!scanning && scanResults.length === 0 && !scanError && (
                <div className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-12 text-center">
                  <div className="text-4xl mb-4">🔍</div>
                  <h3 className="text-sm font-bold text-[var(--u2-text-primary)] mb-2 font-display">Run EW+SMC Analysis</h3>
                  <p className="text-[10px] text-[var(--u2-text-muted)] max-w-md mx-auto">
                    Select a coin and timeframe, then click Scan to find Elliott Wave + Smart Money setups.
                  </p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* ── Tab: Chart ── */}
          <TabsContent value="chart">
            <div>
              {/* SMC Overlay Controls */}
              <div className="flex flex-wrap items-center gap-4 mb-4 rounded-lg border px-4 py-2.5" style={{ borderColor: 'var(--u2-border-subtle)', background: 'var(--u2-surface-raised)' }}>
                <span className="text-[10px] font-bold uppercase tracking-widest font-display" style={{ color: 'var(--u2-text-muted)' }}>SMC Overlays</span>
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

              <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--u2-border-subtle)', height: '500px' }}>
                <FinancialChart
                  symbol={selectedSymbol}
                  interval={selectedTf}
                  enabledIndicators={chartIndicators}
                />
              </div>
            </div>
          </TabsContent>

          {/* ── Tab: Signals ── */}
          <TabsContent value="signals">
            <div>
              <SignalFeed signals={symbolSignals} livePrices={tickers} />
              {symbolSignals.length === 0 && (
                <div className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-8 text-center mt-4">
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
                <div className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-8 text-center">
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
                    const pnlPct = pos.entry_price > 0 ? (pos.unrealized_pnl / (pos.entry_price * pos.position_amt / pos.leverage)) * 100 : 0;
                    const isProfit = pos.unrealized_pnl >= 0;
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
                              {isProfit ? "+" : ""}{pos.unrealized_pnl.toFixed(2)} USDT
                            </div>
                            <div className={`text-[9px] font-mono-nums ${isProfit ? "text-[#00ff88]/70" : "text-[#ff3366]/70"}`}>
                              {isProfit ? "+" : ""}{pnlPct.toFixed(2)}%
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
                          <div className="text-sm font-bold text-[var(--u2-text-primary)] font-mono-nums">${botStatus.wallet.total_wallet_balance.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display">Available</div>
                          <div className="text-sm font-bold text-[var(--u2-text-primary)] font-mono-nums">${botStatus.wallet.available_balance.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-[var(--u2-text-muted)] uppercase tracking-widest font-display">Total PnL</div>
                          <div className={`text-sm font-bold font-mono-nums ${
                            activePositions.reduce((s, p) => s + p.unrealized_pnl, 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"
                          }`}>
                            {activePositions.reduce((s, p) => s + p.unrealized_pnl, 0) >= 0 ? "+" : ""}
                            {activePositions.reduce((s, p) => s + p.unrealized_pnl, 0).toFixed(2)}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </TabsContent>
          </Tabs>

          {/* Quick Links */}
          <div className="mt-8 flex gap-3">
            <Link href="/bot" className="px-4 py-2 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] text-[10px] text-[var(--u2-text-muted)] hover:text-[#00f0ff] hover:border-[#00f0ff]/20 transition-all font-display font-bold">
              Bot Dashboard &rarr;
            </Link>
            <Link href="/signals" className="px-4 py-2 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] text-[10px] text-[var(--u2-text-muted)] hover:text-[#00f0ff] hover:border-[#00f0ff]/20 transition-all font-display font-bold">
              Signal Feed &rarr;
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
