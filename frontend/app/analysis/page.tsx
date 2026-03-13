"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { SignalFeed } from "@/components/SignalFeed";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { Footer } from "@/components/Footer";
import type { TradingSignal } from "@/types/swarm";

/* ------------------------------------------------------------------ */
/*  Constants                                                           */
/* ------------------------------------------------------------------ */

const SYMBOLS = [
  { id: "BTCUSDT", label: "BTC", name: "Bitcoin" },
  { id: "ETHUSDT", label: "ETH", name: "Ethereum" },
  { id: "SOLUSDT", label: "SOL", name: "Solana" },
  { id: "BNBUSDT", label: "BNB", name: "BNB" },
  { id: "XRPUSDT", label: "XRP", name: "Ripple" },
  { id: "DOGEUSDT", label: "DOGE", name: "Dogecoin" },
  { id: "AVAXUSDT", label: "AVAX", name: "Avalanche" },
  { id: "ADAUSDT", label: "ADA", name: "Cardano" },
  { id: "DOTUSDT", label: "DOT", name: "Polkadot" },
  { id: "LINKUSDT", label: "LINK", name: "Chainlink" },
  { id: "MATICUSDT", label: "MATIC", name: "Polygon" },
  { id: "UNIUSDT", label: "UNI", name: "Uniswap" },
  { id: "ATOMUSDT", label: "ATOM", name: "Cosmos" },
  { id: "LTCUSDT", label: "LTC", name: "Litecoin" },
  { id: "FILUSDT", label: "FIL", name: "Filecoin" },
  { id: "APTUSDT", label: "APT", name: "Aptos" },
  { id: "ARBUSDT", label: "ARB", name: "Arbitrum" },
  { id: "OPUSDT", label: "OP", name: "Optimism" },
  { id: "SUIUSDT", label: "SUI", name: "Sui" },
  { id: "NEARUSDT", label: "NEAR", name: "Near" },
];

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export default function AnalysisPage() {
  const { signals: wsSignals, wsStatus, delayMs } = useSwarmContext();
  const allSymbolIds = useMemo(() => SYMBOLS.map((s) => s.id), []);
  const { tickers, status: binanceStatus } = useBinanceStream(allSymbolIds);

  const [selectedSymbol, setSelectedSymbol] = useState("BTCUSDT");
  const [selectedTf, setSelectedTf] = useState("1h");
  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState<ScanSetup[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [tab, setTab] = useState<"scan" | "signals" | "positions">("scan");

  // Fetch bot status
  useEffect(() => {
    const fetchBot = async () => {
      try {
        const res = await fetch("/api/bot?action=status");
        if (res.ok) setBotStatus(await res.json());
      } catch { /* ignore */ }
    };
    fetchBot();
    const iv = setInterval(fetchBot, 15_000);
    return () => clearInterval(iv);
  }, []);

  // EW+SMC Scan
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
    } catch {
      setScanError("Scan failed — check if bot is running");
    } finally {
      setScanning(false);
    }
  }, [selectedSymbol, selectedTf]);

  // Filter signals for selected symbol
  const symbolSignals = useMemo(() => {
    return (wsSignals || []).filter(
      (s: TradingSignal) => s.symbol === selectedSymbol || selectedSymbol === "ALL"
    );
  }, [wsSignals, selectedSymbol]);

  // Active positions
  const activePositions = useMemo(() => {
    return botStatus?.wallet?.positions || [];
  }, [botStatus]);

  const selectedPosition = useMemo(() => {
    return activePositions.find((p) => p.symbol === selectedSymbol);
  }, [activePositions, selectedSymbol]);

  const ticker = tickers[selectedSymbol];

  return (
    <div className="flex flex-col min-h-screen bg-black">
      <Navbar />

      <main className="flex-grow">
        {/* Live Ticker */}
        <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={allSymbolIds} />

        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Market Analysis
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                EW + SMC real-time scan &middot; Orchestrator signals &middot; Live positions
              </p>
            </div>
            <div className="flex items-center gap-3">
              <WSStatusIndicator status={wsStatus} />
              {botStatus && (
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-semibold border ${
                  botStatus.is_running
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-slate-500/10 border-slate-500/30 text-slate-400"
                }`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${botStatus.is_running ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}`} />
                  Bot {botStatus.is_running ? "LIVE" : "OFF"}
                  {botStatus.is_running && (
                    <span className="text-slate-400 ml-1">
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
              {SYMBOLS.map((sym) => {
                const t = tickers[sym.id];
                const pos = activePositions.find((p) => p.symbol === sym.id);
                const isActive = sym.id === selectedSymbol;
                return (
                  <button
                    key={sym.id}
                    onClick={() => setSelectedSymbol(sym.id)}
                    className={`flex flex-col items-center px-3 py-2 rounded-xl text-xs font-medium transition-all border ${
                      isActive
                        ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300 shadow-lg shadow-cyan-500/5"
                        : "bg-white/[0.02] border-white/5 text-slate-500 hover:text-slate-300 hover:border-white/10"
                    }`}
                  >
                    <span className="font-bold">{sym.label}</span>
                    {t && (
                      <span className={`text-[9px] mt-0.5 ${t.priceChangePct24h >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        ${t.price < 1 ? t.price.toFixed(4) : t.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </span>
                    )}
                    {pos && (
                      <span className={`text-[8px] mt-0.5 px-1 rounded ${pos.side === "LONG" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>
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
            <div className={`mb-4 rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
              selectedPosition.unrealized_pnl >= 0
                ? "border-emerald-500/20 bg-emerald-500/5"
                : "border-rose-500/20 bg-rose-500/5"
            }`}>
              <div className="flex items-center gap-4">
                <span className={`text-sm font-bold ${selectedPosition.side === "LONG" ? "text-emerald-400" : "text-rose-400"}`}>
                  {selectedPosition.side} {selectedPosition.symbol.replace("USDT", "")}
                </span>
                <div className="text-xs text-slate-300">
                  Entry: <span className="text-white font-mono">${selectedPosition.entry_price.toLocaleString()}</span>
                  <span className="mx-2 text-slate-600">|</span>
                  {selectedPosition.leverage}x
                  <span className="mx-2 text-slate-600">|</span>
                  Qty: {selectedPosition.position_amt}
                </div>
              </div>
              <div className={`text-sm font-bold font-mono ${selectedPosition.unrealized_pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {selectedPosition.unrealized_pnl >= 0 ? "+" : ""}{selectedPosition.unrealized_pnl.toFixed(2)} USDT
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-1 mb-5 bg-white/[0.02] rounded-xl p-1 border border-white/5 w-fit">
            {(["scan", "signals", "positions"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  tab === t
                    ? "bg-cyan-500/20 text-cyan-300 shadow"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {t === "scan" && "🔍 EW+SMC Scan"}
                {t === "signals" && `📡 Signals (${(wsSignals || []).length})`}
                {t === "positions" && `💼 Positions (${activePositions.length})`}
              </button>
            ))}
          </div>

          {/* ── Tab: Scan ──────────────────────────────────── */}
          {tab === "scan" && (
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-5">
                <div className="flex gap-1">
                  {["15m", "1h", "4h"].map((tf) => (
                    <button
                      key={tf}
                      onClick={() => setSelectedTf(tf)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                        selectedTf === tf
                          ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                          : "bg-white/[0.02] border-white/5 text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
                <button
                  onClick={handleScan}
                  disabled={scanning}
                  className="px-5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 text-xs font-bold text-white transition-all hover:shadow-lg hover:shadow-cyan-500/20 disabled:opacity-50"
                >
                  {scanning ? "Scanning..." : `Scan ${selectedSymbol.replace("USDT", "")} ${selectedTf}`}
                </button>
                {ticker && (
                  <div className="text-xs text-slate-400 ml-auto">
                    Live: <span className="text-white font-mono font-bold">${ticker.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                    <span className={`ml-2 ${ticker.priceChangePct24h >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {ticker.priceChangePct24h >= 0 ? "+" : ""}{ticker.priceChangePct24h.toFixed(2)}%
                    </span>
                  </div>
                )}
              </div>

              {scanError && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center">
                  <p className="text-sm text-slate-400">{scanError}</p>
                  <p className="text-xs text-slate-500 mt-2">Try different timeframe or symbol</p>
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
                        className={`rounded-xl border p-4 ${
                          isLong ? "border-emerald-500/20 bg-emerald-500/5" : "border-rose-500/20 bg-rose-500/5"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <span className={`text-lg font-bold ${isLong ? "text-emerald-400" : "text-rose-400"}`}>
                              {isLong ? "🟢" : "🔴"} {setup.direction}
                            </span>
                            <span className="text-xs text-slate-400 bg-white/5 px-2 py-0.5 rounded">
                              {setup.setup_type.replace(/_/g, " ")}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-300">
                              Conf: <span className="text-white font-bold">{(setup.confidence * 100).toFixed(0)}%</span>
                            </span>
                            <span className="text-xs text-slate-300">
                              R:R: <span className="text-amber-300 font-bold">{setup.risk_reward?.toFixed(1) || "—"}x</span>
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                          <div className="bg-white/5 rounded-lg px-3 py-2">
                            <div className="text-[10px] text-slate-500">Entry</div>
                            <div className="text-sm text-white font-mono">${setup.entry_price.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                          </div>
                          <div className="bg-rose-500/10 rounded-lg px-3 py-2">
                            <div className="text-[10px] text-rose-400">Stop Loss ({slPct.toFixed(1)}%)</div>
                            <div className="text-sm text-rose-300 font-mono">${setup.stop_loss.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                          </div>
                          <div className="bg-emerald-500/10 rounded-lg px-3 py-2">
                            <div className="text-[10px] text-emerald-400">TP1 ({tp1Pct.toFixed(1)}%)</div>
                            <div className="text-sm text-emerald-300 font-mono">${setup.take_profit_1.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                          </div>
                          {setup.take_profit_2 && setup.take_profit_2 > 0 && (
                            <div className="bg-emerald-500/10 rounded-lg px-3 py-2">
                              <div className="text-[10px] text-emerald-400">TP2</div>
                              <div className="text-sm text-emerald-300 font-mono">${setup.take_profit_2.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                            </div>
                          )}
                        </div>

                        {setup.confluence_count && setup.confluence_count > 0 && (
                          <div className="mb-2">
                            <span className="text-[10px] text-purple-400 mr-2">Confluence: {setup.confluence_count}</span>
                            {setup.confirming_indicators?.map((ind, j) => (
                              <span key={j} className="text-[9px] bg-purple-500/15 text-purple-300 px-1.5 py-0.5 rounded mr-1">
                                {ind}
                              </span>
                            ))}
                          </div>
                        )}

                        {setup.reasoning && setup.reasoning.length > 0 && (
                          <div className="text-[10px] text-slate-500 leading-relaxed">
                            {setup.reasoning.slice(0, 3).join(" · ")}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!scanning && scanResults.length === 0 && !scanError && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
                  <div className="text-4xl mb-4">🔍</div>
                  <h3 className="text-lg font-bold text-white mb-2">Run EW+SMC Analysis</h3>
                  <p className="text-sm text-slate-400 max-w-md mx-auto">
                    Select a coin and timeframe, then click Scan to find Elliott Wave + Smart Money setups
                    with entry, SL, and TP levels.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Tab: Signals ───────────────────────────────── */}
          {tab === "signals" && (
            <div>
              <SignalFeed signals={symbolSignals} livePrices={tickers} />
              {symbolSignals.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center mt-4">
                  <p className="text-sm text-slate-400">No signals for {selectedSymbol.replace("USDT", "")} yet</p>
                  <p className="text-xs text-slate-500 mt-1">Orchestrator generates signals every scan cycle</p>
                </div>
              )}
            </div>
          )}

          {/* ── Tab: Positions ─────────────────────────────── */}
          {tab === "positions" && (
            <div>
              {activePositions.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center">
                  <div className="text-3xl mb-3">💼</div>
                  <p className="text-sm text-slate-400">No open positions</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {botStatus?.is_running ? "Bot is running — waiting for signals" : "Start the bot to begin trading"}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {activePositions.map((pos) => {
                    const t = tickers[pos.symbol];
                    const pnlPct = pos.entry_price > 0 ? (pos.unrealized_pnl / (pos.entry_price * pos.position_amt / pos.leverage)) * 100 : 0;
                    const isProfit = pos.unrealized_pnl >= 0;
                    return (
                      <div
                        key={pos.symbol}
                        onClick={() => setSelectedSymbol(pos.symbol)}
                        className={`rounded-xl border p-4 cursor-pointer transition-all hover:shadow-lg ${
                          pos.symbol === selectedSymbol ? "border-cyan-500/30 bg-cyan-500/5" : "border-white/10 bg-white/[0.02]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                              pos.side === "LONG" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
                            }`}>
                              {pos.side}
                            </span>
                            <span className="text-sm font-bold text-white">{pos.symbol.replace("USDT", "")}</span>
                            <span className="text-xs text-slate-400">{pos.leverage}x</span>
                          </div>
                          <div className="text-right">
                            <div className={`text-sm font-bold font-mono ${isProfit ? "text-emerald-400" : "text-rose-400"}`}>
                              {isProfit ? "+" : ""}{pos.unrealized_pnl.toFixed(2)} USDT
                            </div>
                            <div className={`text-[10px] ${isProfit ? "text-emerald-500" : "text-rose-500"}`}>
                              {isProfit ? "+" : ""}{pnlPct.toFixed(2)}%
                            </div>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center gap-4 text-[10px] text-slate-500">
                          <span>Entry: <span className="text-slate-300 font-mono">${pos.entry_price.toLocaleString()}</span></span>
                          {t && <span>Mark: <span className="text-slate-300 font-mono">${t.price.toLocaleString()}</span></span>}
                          <span>Qty: <span className="text-slate-300">{pos.position_amt}</span></span>
                        </div>
                      </div>
                    );
                  })}

                  {botStatus?.wallet && (
                    <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
                      <div className="grid grid-cols-3 gap-4 text-center">
                        <div>
                          <div className="text-[10px] text-slate-500">Portfolio</div>
                          <div className="text-sm font-bold text-white">${botStatus.wallet.total_wallet_balance.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Available</div>
                          <div className="text-sm font-bold text-white">${botStatus.wallet.available_balance.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Total PnL</div>
                          <div className={`text-sm font-bold ${
                            activePositions.reduce((s, p) => s + p.unrealized_pnl, 0) >= 0 ? "text-emerald-400" : "text-rose-400"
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
          )}

          {/* Quick Links */}
          <div className="mt-8 flex gap-3">
            <Link
              href="/bot"
              className="px-4 py-2 rounded-xl border border-white/10 bg-white/5 text-xs text-slate-400 hover:text-white hover:border-cyan-500/30 transition-all"
            >
              ⚙️ Bot Dashboard →
            </Link>
            <Link
              href="/signals"
              className="px-4 py-2 rounded-xl border border-white/10 bg-white/5 text-xs text-slate-400 hover:text-white hover:border-cyan-500/30 transition-all"
            >
              📡 Signal Feed →
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
