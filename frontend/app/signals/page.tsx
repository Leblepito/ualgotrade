"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { SignalFeed } from "@/components/SignalFeed";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { FundingRateBanner } from "@/components/FundingRateBanner";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import type { TradingSignal } from "@/types/swarm";

/* ── Shared symbol & timeframe constants (synced with BotDashboard) ── */
const AVAILABLE_SYMBOLS = [
  "BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "AVAX", "DOT", "MATIC",
  "LINK", "UNI", "ATOM", "LTC", "FIL", "APT", "ARB", "OP", "SUI", "NEAR",
  "PEPE", "WIF", "FET", "RENDER", "INJ", "SEI", "TIA", "JUP", "STX", "IMX",
  "BONK", "FLOKI", "AAVE", "MKR", "GRT", "SAND", "MANA", "AXS", "GALA", "ENS",
  "CRV", "DYDX", "1INCH", "COMP", "SNX", "SUSHI", "YFI", "BAL", "ZRX", "ALGO",
];

const AVAILABLE_TIMEFRAMES = [
  { value: "1m", label: "1m" },
  { value: "5m", label: "5m" },
  { value: "15m", label: "15m" },
  { value: "30m", label: "30m" },
  { value: "1h", label: "1h" },
  { value: "4h", label: "4h" },
  { value: "1d", label: "1D" },
];

function toggleItem(arr: string[], item: string): string[] {
  return arr.includes(item) ? arr.filter((v) => v !== item) : [...arr, item];
}

const FILTERS = ["all", "approved", "rejected", "pending", "executed"] as const;
type FilterKey = (typeof FILTERS)[number];

export default function SignalsPage() {
  const { signals: wsSignals, rawSignals, wsStatus, delayMs, isRealtime, planCode } = useSwarmContext();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [restSignals, setRestSignals] = useState<TradingSignal[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([
    "BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "DOT", "MATIC",
    "LINK", "UNI", "ATOM", "LTC", "FIL", "APT", "ARB", "OP", "SUI", "NEAR",
  ]);
  const [selectedTimeframes, setSelectedTimeframes] = useState<string[]>(["4h", "1h", "15m"]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Bot status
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

  const isWsConnected = wsStatus === "connected";
  const signals = isWsConnected && wsSignals.length > 0 ? wsSignals : restSignals;

  // Binance stream for all selected + signal symbols
  const allSymbols = useMemo(() => {
    const fromSignals = signals.map((s) => s.symbol);
    const fromSelected = selectedSymbols.map((s) => s.endsWith("USDT") ? s : `${s}USDT`);
    return Array.from(new Set([...fromSelected, ...fromSignals]));
  }, [selectedSymbols, signals]);
  const { tickers, status: binanceStatus } = useBinanceStream(allSymbols);

  // REST fallback
  const fetchSignals = useCallback(async () => {
    try {
      const res = await fetch("/api/swarm?action=signals&limit=50");
      if (!res.ok) return;
      const data = await res.json();
      if (data.signals && Array.isArray(data.signals)) setRestSignals(data.signals);
    } catch { /* keep existing */ }
  }, []);

  useEffect(() => {
    fetchSignals();
    pollRef.current = setInterval(fetchSignals, isWsConnected ? 30_000 : 15_000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchSignals, isWsConnected]);

  // Scan
  const handleScan = async () => {
    if (selectedSymbols.length === 0 || selectedTimeframes.length === 0) return;
    setScanning(true);
    setScanResult(null);
    try {
      const res = await fetch("/api/swarm?action=scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbols: selectedSymbols.map((s) => s.endsWith("USDT") ? s : `${s}USDT`),
          timeframes: selectedTimeframes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setScanResult(`Scan complete — ${data.scanned || 0} symbols analyzed`);
        setTimeout(fetchSignals, 1500);
      } else {
        setScanResult(`Scan failed: ${data.error || "unknown error"}`);
      }
    } catch {
      setScanResult("AI Engine unreachable");
    } finally {
      setScanning(false);
    }
  };

  const [heatmapOpen, setHeatmapOpen] = useState(true);

  const filteredSignals = filter === "all" ? signals : signals.filter((s) => s.status === filter);
  const counts: Record<string, number> = {
    all: signals.length,
    approved: signals.filter((s) => s.status === "approved").length,
    rejected: signals.filter((s) => s.status === "rejected").length,
    pending: signals.filter((s) => s.status === "pending").length,
    executed: signals.filter((s) => s.status === "executed").length,
  };

  // Heatmap: strongest approved/pending signal per symbol, sorted by confidence desc
  const heatmapData = useMemo(() => {
    const bySymbol = new Map<string, typeof signals[number]>();
    for (const sig of signals) {
      if (sig.status === "rejected" || sig.status === "expired") continue;
      const existing = bySymbol.get(sig.symbol);
      if (!existing || sig.confidence > existing.confidence) {
        bySymbol.set(sig.symbol, sig);
      }
    }
    return Array.from(bySymbol.values()).sort((a, b) => b.confidence - a.confidence).slice(0, 30);
  }, [signals]);

  return (
    <div className="min-h-screen bot-grid-bg" style={{ background: "var(--u2-surface-base)", color: "var(--u2-text-primary)" }}>
      <Navbar />
      <div className="max-w-6xl mx-auto px-3 py-4 sm:px-6 sm:py-8">

        {/* ── Header ── */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6 animate-fade-in">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight">
              Signal <span className="text-[#00f0ff]">Terminal</span>
            </h1>
            <p className="text-xs mt-1 flex flex-wrap items-center gap-2 font-mono-nums" style={{ color: "var(--u2-text-muted)" }}>
              {signals.length} signals
              {!isRealtime && (
                <span className="text-[#ffaa00] text-[10px] bg-[#ffaa00]/10 px-2 py-0.5 rounded-sm border border-[#ffaa00]/20">
                  {delayMs >= 3600000 ? "1h delay" : `${Math.round(delayMs / 60000)}m delay`}
                  {" — "}
                  <a href="/pricing" className="underline hover:text-[#ffaa00]">Upgrade</a>
                </span>
              )}
              {isRealtime && rawSignals.length !== signals.length && (
                <span className="text-slate-600 text-[10px]">({rawSignals.length} total incl. pending)</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <WSStatusIndicator status={wsStatus} />
            <div className="flex items-center gap-1.5 px-2 py-1 rounded" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
              <span className={`h-1.5 w-1.5 rounded-full ${
                binanceStatus === "connected" ? "bg-[#00ff88] animate-live-dot"
                  : binanceStatus === "connecting" ? "bg-[#ffaa00] animate-pulse"
                  : "bg-slate-600"
              }`} />
              <span className="text-[10px] text-slate-500 font-medium font-mono-nums">
                {binanceStatus === "connected" ? "Binance Live" : binanceStatus === "connecting" ? "Connecting..." : "Offline"}
              </span>
            </div>
          </div>
        </div>

        {/* ── Signal Strength Heatmap ── */}
        {heatmapData.length > 0 && (
          <div className="mb-5 rounded-lg animate-stagger-in" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)", animationDelay: "0.05s" }}>
            <button
              type="button"
              onClick={() => setHeatmapOpen((o) => !o)}
              className="w-full flex items-center justify-between px-4 py-2.5 text-left"
            >
              <span className="text-[10px] font-semibold uppercase tracking-widest font-display" style={{ color: "var(--u2-text-muted)" }}>
                Signal Heatmap
                <span className="ml-2 font-mono-nums text-[#00f0ff]">{heatmapData.length}</span>
              </span>
              <span className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>{heatmapOpen ? "▲" : "▼"}</span>
            </button>
            {heatmapOpen && (
              <div className="px-3 pb-3 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-1.5 border-t border-[var(--u2-border-subtle)] pt-3">
                {heatmapData.map((sig) => {
                  const ticker = tickers[sig.symbol.endsWith("USDT") ? sig.symbol : `${sig.symbol}USDT`];
                  const confPct = Math.round(sig.confidence * 100);
                  const isLong = sig.direction === "LONG";
                  const isShort = sig.direction === "SHORT";
                  const dirColor = isLong ? "#00ff88" : isShort ? "#ff3366" : "#ffaa00";
                  const bgAlpha = isLong ? "rgba(0,255,136,0.05)" : isShort ? "rgba(255,51,102,0.05)" : "rgba(255,170,0,0.05)";
                  const borderColor = isLong ? "rgba(0,255,136,0.2)" : isShort ? "rgba(255,51,102,0.2)" : "rgba(255,170,0,0.2)";
                  return (
                    <div
                      key={sig.id}
                      className="rounded p-2 flex flex-col gap-1"
                      style={{ background: bgAlpha, border: `1px solid ${borderColor}` }}
                      title={`${sig.symbol} — ${sig.direction} ${confPct}% confidence (${sig.status})`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold font-mono-nums text-white truncate">
                          {sig.symbol.replace("USDT", "")}
                        </span>
                        <span className="text-[9px] font-bold font-display" style={{ color: dirColor }}>
                          {sig.direction === "NEUTRAL" ? "—" : sig.direction === "LONG" ? "L" : "S"}
                        </span>
                      </div>
                      {/* Confidence bar */}
                      <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${confPct}%`, background: dirColor, opacity: 0.7 }}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono-nums" style={{ color: dirColor }}>{confPct}%</span>
                        {ticker && (
                          <span className={`text-[8px] font-mono-nums ${ticker.priceChangePct24h >= 0 ? "text-[#00ff88]/60" : "text-[#ff3366]/60"}`}>
                            {ticker.priceChangePct24h >= 0 ? "+" : ""}{ticker.priceChangePct24h.toFixed(1)}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Live Ticker ── */}
        <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={allSymbols} />

        {/* ── Funding Rate ── */}
        <FundingRateBanner />

        {/* ── Scan Panel ── */}
        <div className="mb-6 rounded-lg p-4 animate-stagger-in" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)", animationDelay: "0.1s" }}>
          {/* Symbols */}
          <div className="mb-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest font-display" style={{ color: "var(--u2-text-muted)" }}>
                Scan Symbols ({selectedSymbols.length})
              </span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setSelectedSymbols([...AVAILABLE_SYMBOLS])}
                  className="text-[10px] text-[#00f0ff] hover:text-[#00d4e0] font-medium">Select All</button>
                <button type="button" onClick={() => setSelectedSymbols(["BTC", "ETH"])}
                  className="text-[10px] text-slate-600 hover:text-slate-400">Reset</button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_SYMBOLS.map((s) => {
                const active = selectedSymbols.includes(s);
                const ticker = tickers[`${s}USDT`];
                return (
                  <button key={s} type="button" onClick={() => setSelectedSymbols(toggleItem(selectedSymbols, s))}
                    className={`px-2.5 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${
                      active
                        ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                        : "hover:opacity-80"
                    }`}
                    style={!active ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" } : undefined}
                    title={ticker ? `$${ticker.price.toLocaleString()}` : s}
                  >
                    {s}
                    {ticker && (
                      <span className={`ml-1 text-[9px] font-normal ${
                        ticker.priceChangePct24h >= 0 ? "text-[#00ff88]/60" : "text-[#ff3366]/60"
                      }`}>
                        {ticker.priceChangePct24h >= 0 ? "+" : ""}{ticker.priceChangePct24h.toFixed(1)}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Timeframes */}
          <div className="mb-3">
            <label className="block text-[10px] uppercase tracking-widest mb-2 font-medium font-display" style={{ color: "var(--u2-text-muted)" }}>Timeframes</label>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_TIMEFRAMES.map((tf) => (
                <button key={tf.value} type="button" onClick={() => setSelectedTimeframes(toggleItem(selectedTimeframes, tf.value))}
                  className={`px-3 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${
                    selectedTimeframes.includes(tf.value)
                      ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                      : "hover:opacity-80"
                  }`}
                  style={!selectedTimeframes.includes(tf.value) ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" } : undefined}
                >{tf.label}</button>
              ))}
            </div>
          </div>

          {/* Scan Button */}
          <div className="flex items-center gap-3">
            <button onClick={handleScan} disabled={scanning || selectedSymbols.length === 0 || selectedTimeframes.length === 0}
              className="px-5 py-2 bg-[#00f0ff] hover:bg-[#00d4e0] disabled:bg-slate-800 disabled:text-slate-600 text-black font-bold rounded-lg transition-colors text-sm font-display">
              {scanning
                ? `Scanning ${selectedSymbols.length}x${selectedTimeframes.length}...`
                : `Scan (${selectedSymbols.length * selectedTimeframes.length} pairs)`}
            </button>
            {scanResult && (
              <span className={`text-[10px] font-mono-nums ${
                scanResult.includes("failed") || scanResult.includes("unreachable") ? "text-[#ff3366]" : "text-[#00ff88]"
              }`}>{scanResult}</span>
            )}
          </div>
        </div>

        {/* ── Bot Status Banner ── */}
        {botStatus && (
          <div className={`mb-4 rounded-lg border p-3 animate-stagger-in ${
            botStatus.is_running
              ? "border-[#00ff88]/20 bg-[#00ff88]/[0.03]"
              : ""
          }`} style={!botStatus.is_running ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)", animationDelay: "0.15s" } : { animationDelay: "0.15s" }}>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${botStatus.is_running ? "bg-[#00ff88] animate-live-dot" : "bg-slate-600"}`} />
                <span className={`font-bold font-display ${botStatus.is_running ? "text-[#00ff88]" : "text-slate-600"}`}>
                  Bot {botStatus.is_running ? "RUNNING" : "STOPPED"}
                </span>
              </div>
              {botStatus.is_running && (
                <>
                  <span className="text-slate-700">|</span>
                  <span className="text-slate-400 font-mono-nums">Active: <b className="text-white">{botStatus.active_trades}</b></span>
                  {(botStatus.pending_count ?? 0) > 0 && (
                    <span className="text-[#ffaa00] font-mono-nums">Pending: <b>{botStatus.pending_count}</b></span>
                  )}
                  <span className="text-slate-400 font-mono-nums">Today: <b className="text-white">{botStatus.daily_trades}</b></span>
                  <span className={`font-bold font-mono-nums ${botStatus.total_pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                    PnL: ${botStatus.total_pnl.toFixed(2)}
                  </span>
                  <span className="text-slate-500 font-mono-nums">WR: {botStatus.win_rate?.toFixed(0) ?? 0}%</span>
                </>
              )}
              <a href="/bot" className="ml-auto text-[#00f0ff] hover:text-[#00d4e0] font-bold text-[10px] font-display uppercase tracking-wider">
                {botStatus.is_running ? "Dashboard" : "Start Bot"} &rarr;
              </a>
            </div>
            {botStatus.pending_orders && botStatus.pending_orders.length > 0 && (
              <div className="mt-2 pt-2 border-t border-white/[0.04] space-y-1">
                {botStatus.pending_orders.map((p) => (
                  <div key={p.order_id} className="flex items-center gap-2 text-[10px] font-mono-nums">
                    <span className="text-[#ffaa00]/60">PENDING</span>
                    <span className={`font-bold ${p.direction === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>{p.direction}</span>
                    <span className="text-white">{p.symbol}</span>
                    <span className="text-slate-600">@ ${p.entry_price.toLocaleString()}</span>
                    <span className="text-slate-700">{p.setup_type.replace(/_/g, " ")}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Filter Tabs ── */}
        <div className="flex flex-wrap gap-1.5 mb-4 animate-stagger-in" style={{ animationDelay: "0.2s" }}>
          {FILTERS.map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded border transition-all flex items-center gap-1.5 font-display ${
                filter === f
                  ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                  : "hover:opacity-80"
              }`}
              style={filter !== f ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" } : undefined}
            >
              {f}
              {counts[f] > 0 && (
                <span className={`text-[9px] px-1.5 py-0.5 rounded-sm font-mono-nums ${
                  filter === f ? "bg-[#00f0ff]/20 text-[#00f0ff]" : ""
                }`}
                style={filter !== f ? { background: "var(--u2-surface-overlay)", color: "var(--u2-text-muted)" } : undefined}>
                  {counts[f]}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── Data Source Indicator ── */}
        {isWsConnected ? (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#00ff88]/20 bg-[#00ff88]/[0.03] px-3 py-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
            <span className="text-[10px] text-[#00ff88] font-bold font-display uppercase tracking-wider">
              Live — signals update automatically
            </span>
          </div>
        ) : restSignals.length > 0 ? (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#ffaa00]/20 bg-[#ffaa00]/[0.03] px-3 py-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ffaa00]" />
            <span className="text-[10px] text-[#ffaa00] font-bold font-display uppercase tracking-wider">
              Polling — updates every 15s
            </span>
          </div>
        ) : null}

        {/* ── Signal Feed ── */}
        <SignalFeed signals={filteredSignals} livePrices={tickers} />

        {/* ── Upgrade CTA ── */}
        {!isRealtime && signals.length > 0 && (
          <div className="mt-8 rounded-lg border border-[#00f0ff]/20 bg-[#00f0ff]/[0.03] p-5 text-center animate-stagger-in">
            <p className="text-xs mb-3 font-display" style={{ color: "var(--u2-text-muted)" }}>
              {planCode === "pro"
                ? "Pro plan: signals delayed 5 minutes."
                : "Free plan: signals delayed 1 hour."}
              {" "}Upgrade to Premium for real-time signals.
            </p>
            <a href="/pricing"
              className="inline-flex items-center gap-2 rounded-lg bg-[#00f0ff] hover:bg-[#00d4e0] px-6 py-2.5 text-sm font-bold text-black transition-all font-display">
              Upgrade for Real-Time
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
