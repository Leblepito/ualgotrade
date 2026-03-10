"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { SignalFeed } from "@/components/SignalFeed";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { FundingRateBanner } from "@/components/FundingRateBanner";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { Button } from "@/components/ui/Button";
import type { TradingSignal } from "@/types/swarm";

const SCAN_SYMBOLS = [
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

export default function SignalsPage() {
  const { signals: wsSignals, rawSignals, wsStatus, delayMs, isRealtime, planCode } = useSwarmContext();
  const [filter, setFilter] = useState<string>("all");
  const [restSignals, setRestSignals] = useState<TradingSignal[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>(["BTCUSDT", "ETHUSDT"]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Bot status (from /bot API)
  const [botStatus, setBotStatus] = useState<{
    is_running: boolean;
    active_trades: number;
    pending_count: number;
    total_pnl: number;
    win_rate: number;
    signals_generated: number;
    daily_trades: number;
    pending_orders?: { order_id: number; symbol: string; direction: string; entry_price: number; setup_type: string }[];
  } | null>(null);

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

  // Use WebSocket signals when connected, otherwise fall back to REST
  const isWsConnected = wsStatus === "connected";
  const signals = isWsConnected && wsSignals.length > 0 ? wsSignals : restSignals;

  // Collect all unique symbols from signals + selected symbols for Binance stream
  const allSymbols = useMemo(() => {
    const fromSignals = signals.map((s) => s.symbol);
    const combined = new Set([...selectedSymbols, ...fromSignals]);
    return Array.from(combined);
  }, [selectedSymbols, signals]);

  // Connect to Binance WebSocket for live prices
  const { tickers, status: binanceStatus } = useBinanceStream(allSymbols);

  // REST fallback: fetch signals from the AI Engine via Next.js API proxy
  const fetchSignals = useCallback(async () => {
    try {
      const res = await fetch("/api/swarm?action=signals&limit=50");
      if (!res.ok) return;
      const data = await res.json();
      if (data.signals && Array.isArray(data.signals)) {
        setRestSignals(data.signals);
      }
    } catch {
      // AI Engine not reachable — keep existing signals
    }
  }, []);

  // Always poll REST (primary data source since WS often unavailable in prod)
  useEffect(() => {
    fetchSignals();
    pollRef.current = setInterval(fetchSignals, isWsConnected ? 30_000 : 15_000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchSignals, isWsConnected]);

  // Toggle a symbol in the selection
  const toggleSymbol = (symbolId: string) => {
    setSelectedSymbols((prev) => {
      if (prev.includes(symbolId)) {
        if (prev.length === 1) return prev; // Keep at least one
        return prev.filter((s) => s !== symbolId);
      }
      return [...prev, symbolId];
    });
  };

  const selectAll = () => setSelectedSymbols(SCAN_SYMBOLS.map((s) => s.id));
  const deselectAll = () => setSelectedSymbols(["BTCUSDT"]);

  // Trigger a manual scan via the AI Engine
  const handleScan = async () => {
    if (selectedSymbols.length === 0) return;
    setScanning(true);
    setScanResult(null);
    try {
      const res = await fetch("/api/swarm?action=scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbols: selectedSymbols }),
      });
      const data = await res.json();
      if (res.ok) {
        setScanResult(`Scan complete — ${data.scanned || 0} symbols analyzed`);
        setTimeout(fetchSignals, 1500);
      } else {
        setScanResult(`Scan failed: ${data.error || "unknown error"}`);
      }
    } catch {
      setScanResult("AI Engine unreachable — make sure it is running");
    } finally {
      setScanning(false);
    }
  };

  const filteredSignals = filter === "all"
    ? signals
    : signals.filter((s) => s.status === filter);

  // Count per filter
  const counts: Record<string, number> = {
    all: signals.length,
    approved: signals.filter((s) => s.status === "approved").length,
    rejected: signals.filter((s) => s.status === "rejected").length,
    pending: signals.filter((s) => s.status === "pending").length,
    executed: signals.filter((s) => s.status === "executed").length,
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <div className="max-w-5xl mx-auto px-3 py-4 sm:px-4 sm:py-8">

        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Signal History</h1>
            <p className="text-sm text-slate-400 mt-1 flex flex-wrap items-center gap-2">
              {signals.length} signals
              {!isRealtime && (
                <span className="text-amber-400 text-xs bg-amber-400/10 px-2 py-0.5 rounded-full">
                  {delayMs >= 3600000 ? "1h delay" : `${Math.round(delayMs / 60000)}m delay`}
                  {" — "}
                  <a href="/pricing" className="underline hover:text-amber-300">
                    Get real-time
                  </a>
                </span>
              )}
              {isRealtime && rawSignals.length !== signals.length && (
                <span className="text-slate-500 text-xs">
                  ({rawSignals.length} total including pending)
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <WSStatusIndicator status={wsStatus} />
            {/* Binance connection indicator */}
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-white/5 bg-white/[0.02]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  binanceStatus === "connected"
                    ? "bg-emerald-400 animate-pulse"
                    : binanceStatus === "connecting"
                      ? "bg-amber-400 animate-pulse"
                      : "bg-slate-500"
                }`}
              />
              <span className="text-[10px] text-slate-400 font-medium">
                {binanceStatus === "connected" ? "Binance Live" : binanceStatus === "connecting" ? "Connecting..." : "Binance Offline"}
              </span>
            </div>
          </div>
        </div>

        {/* Live Ticker Bar */}
        <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={allSymbols} />

        {/* Funding Rate Banner */}
        <FundingRateBanner />

        {/* Coin multi-select + Scan */}
        <div className="mb-6 rounded-xl border border-white/5 bg-white/[0.02] p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">
              Scan Symbols ({selectedSymbols.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectedSymbols.length === SCAN_SYMBOLS.length ? deselectAll : selectAll}
                className="text-[10px] text-cyan-400 hover:text-cyan-300 font-medium transition-colors"
              >
                {selectedSymbols.length === SCAN_SYMBOLS.length ? "Deselect All" : "Select All"}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {SCAN_SYMBOLS.map((s) => {
              const active = selectedSymbols.includes(s.id);
              const ticker = tickers[s.id];
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSymbol(s.id)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                    active
                      ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
                      : "bg-white/[0.02] border-white/5 text-slate-500 hover:text-slate-300 hover:border-white/10"
                  }`}
                  title={`${s.name}${ticker ? ` — $${ticker.price.toLocaleString()}` : ""}`}
                >
                  {s.label}
                  {ticker && (
                    <span className={`ml-1 text-[10px] font-normal ${
                      ticker.priceChangePct24h >= 0 ? "text-emerald-400/70" : "text-rose-400/70"
                    }`}>
                      {ticker.priceChangePct24h >= 0 ? "+" : ""}{ticker.priceChangePct24h.toFixed(1)}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <Button
            variant="primary"
            size="sm"
            loading={scanning}
            onClick={handleScan}
            className="w-full sm:w-auto"
          >
            Scan {selectedSymbols.length} Symbol{selectedSymbols.length !== 1 ? "s" : ""}
          </Button>
        </div>

        {/* Scan result message */}
        {scanResult && (
          <div className={`mb-4 rounded-xl border px-4 py-2 text-xs font-medium ${
            scanResult.includes("failed") || scanResult.includes("unreachable")
              ? "border-red-500/20 bg-red-500/5 text-red-300"
              : "border-emerald-500/20 bg-emerald-500/5 text-emerald-300"
          }`}>
            {scanResult}
          </div>
        )}

        {/* Bot status banner */}
        {botStatus && (
          <div className={`mb-4 rounded-xl border p-3 ${botStatus.is_running ? "border-emerald-500/20 bg-emerald-500/5" : "border-white/10 bg-white/[0.02]"}`}>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${botStatus.is_running ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}`} />
                <span className={`font-semibold ${botStatus.is_running ? "text-emerald-400" : "text-slate-500"}`}>
                  Bot {botStatus.is_running ? "Running" : "Stopped"}
                </span>
              </div>
              {botStatus.is_running && (
                <>
                  <span className="text-slate-500">|</span>
                  <span className="text-slate-300">Active: <b>{botStatus.active_trades}</b></span>
                  {botStatus.pending_count > 0 && <span className="text-amber-400">Pending: <b>{botStatus.pending_count}</b></span>}
                  <span className="text-slate-300">Today: <b>{botStatus.daily_trades}</b> trades</span>
                  <span className={`font-bold ${botStatus.total_pnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                    P&L: ${botStatus.total_pnl.toFixed(2)}
                  </span>
                  <span className="text-slate-400">Win: {botStatus.win_rate?.toFixed(0) ?? 0}%</span>
                </>
              )}
              <a href="/bot" className="ml-auto text-cyan-400 hover:text-cyan-300 font-medium">
                {botStatus.is_running ? "Bot Dashboard →" : "Start Bot →"}
              </a>
            </div>
            {/* Show pending orders */}
            {botStatus.pending_orders && botStatus.pending_orders.length > 0 && (
              <div className="mt-2 pt-2 border-t border-white/5 space-y-1">
                {botStatus.pending_orders.map((p) => (
                  <div key={p.order_id} className="flex items-center gap-2 text-[11px]">
                    <span className="text-amber-400/80">⏳</span>
                    <span className={`font-bold ${p.direction === "LONG" ? "text-emerald-400" : "text-red-400"}`}>{p.direction}</span>
                    <span className="text-white">{p.symbol}</span>
                    <span className="text-slate-500">@ ${p.entry_price.toLocaleString()}</span>
                    <span className="text-slate-600">{p.setup_type.replace(/_/g, " ")}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Filter buttons */}
        <div className="flex flex-wrap gap-2 mb-4">
          {(["all", "approved", "rejected", "pending", "executed"] as const).map((f) => (
            <button
              type="button"
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 ${
                filter === f
                  ? "bg-cyan-600 text-white"
                  : "bg-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              {counts[f] > 0 && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  filter === f ? "bg-white/20" : "bg-white/5"
                }`}>
                  {counts[f]}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Data source indicator */}
        {isWsConnected ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-300 font-medium">
              Live — signals update automatically
            </span>
          </div>
        ) : restSignals.length > 0 ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="text-xs text-amber-300 font-medium">
              Polling — signals update every 15 seconds
            </span>
          </div>
        ) : null}

        <SignalFeed signals={filteredSignals} livePrices={tickers} />

        {/* Upgrade CTA */}
        {!isRealtime && signals.length > 0 && (
          <div className="mt-8 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5 text-center">
            <p className="text-sm text-slate-300 mb-3">
              {planCode === "pro"
                ? "Pro plan: signals delayed 5 minutes."
                : "Free plan: signals delayed 1 hour."}
              {" "}Upgrade to Premium to see signals the moment they are generated.
            </p>
            <a
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500 transition-all"
            >
              Upgrade for Real-Time Signals
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
