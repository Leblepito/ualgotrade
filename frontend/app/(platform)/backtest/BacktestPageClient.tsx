"use client";

import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { MiniLineChart } from "@/components/shared/MiniLineChart";
import {
  BarChart3,
  Play,
  Loader2,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";

const TradeReplay = dynamic(() => import("@/components/backtest/TradeReplay").then(m => m.TradeReplay), {
  ssr: false,
  loading: () => <div className="h-[500px] rounded-xl bg-white/[0.02] border border-white/[0.06] animate-pulse flex items-center justify-center text-slate-500 font-display">Initializing Replay Engine...</div>
});

/* ═══════════════════════════════════════════════════════
   Types — imported from shared types/backtest.ts
   ═══════════════════════════════════════════════════════ */

import type { AIEngineBacktestResult, AIEngineBacktestTrade } from "@/types/backtest";
import { useI18n } from "@/lib/i18n/useI18n";

/** Local alias for backward compat within this file */
type BacktestResults = AIEngineBacktestResult & {
  /** Compat: some older responses use final_capital instead of final_equity */
  final_capital?: number;
  total_return_pct?: number;
  avg_win?: number;
  avg_loss?: number;
  trades?: AIEngineBacktestTrade[];
};

/* ═══════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════ */

const POPULAR_SYMBOLS = [
  "BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT",
  "ADAUSDT", "AVAXUSDT", "DOTUSDT", "LINKUSDT", "ATOMUSDT", "LTCUSDT",
  "ARBUSDT", "OPUSDT", "SUIUSDT", "NEARUSDT", "PEPEUSDT", "APTUSDT",
];

const TIMEFRAMES = [
  { value: "5m",  label: "5m"  },
  { value: "15m", label: "15m" },
  { value: "30m", label: "30m" },
  { value: "1h",  label: "1H"  },
  { value: "2h",  label: "2H"  },
  { value: "4h",  label: "4H"  },
  { value: "6h",  label: "6H"  },
  { value: "8h",  label: "8H"  },
  { value: "12h", label: "12H" },
  { value: "1d",  label: "1D"  },
  { value: "1w",  label: "1W"  },
];

const INDICATORS = [
  { id: "rsi", label: "RSI", color: "#a855f7" },
  { id: "macd", label: "MACD", color: "#00f0ff" },
  { id: "bollinger", label: "Bollinger Bands", color: "#ffaa00" },
  { id: "smc", label: "Smart Money (SMC)", color: "#00ff88" },
  { id: "elliott_wave", label: "Elliott Wave", color: "#ff3366" },
];

/* ═══════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════ */

function formatPnl(n: number): string {
  const sign = n >= 0 ? "+" : "";
  return `${sign}$${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatPct(n: number): string {
  const sign = n >= 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

/* ═══════════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════════ */

export default function BacktestPageClient() {
  const { t } = useI18n();
  // Config state
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [timeframe, setTimeframe] = useState("4h");
  const [startDate, setStartDate] = useState("2025-01-01");
  const [endDate, setEndDate] = useState("2025-12-31");
  const [capital, setCapital] = useState("10000");
  const [riskPercent, setRiskPercent] = useState(2);
  const [selectedIndicators, setSelectedIndicators] = useState<string[]>(["rsi", "macd"]);
  const [confluenceMode, setConfluenceMode] = useState<"AND" | "OR">("AND");
  const [minConfluence, setMinConfluence] = useState(2);
  const [slMultiplier, setSlMultiplier] = useState(1.5);
  const [tpMultiplier, setTpMultiplier] = useState(2.0);
  const [entryMode, _setEntryMode] = useState<"market" | "limit">("market");

  // Result state
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<BacktestResults | null>(null);
  const [showReplay, setShowReplay] = useState(false);

  // Derived
  const rrRatio = (tpMultiplier / slMultiplier).toFixed(1);

  const toggleIndicator = (id: string) => {
    setSelectedIndicators((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  /* ── Real API call ── */
  const handleRun = async () => {
    if (selectedIndicators.length === 0) {
      setError(t("backtest.selectIndicator"));
      return;
    }
    setRunning(true);
    setResults(null);
    setShowReplay(false);
    setError(null);
    try {
      const res = await fetch("/api/strategies?action=indicator-backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol,
          timeframe,
          start_date: startDate,
          end_date: endDate,
          initial_capital: Number(capital),
          risk_per_trade_pct: riskPercent,
          indicators: selectedIndicators,
          confluence_mode: confluenceMode.toLowerCase(),
          min_confluence: minConfluence,
          entry_mode: entryMode,
          sl_atr_multiplier: slMultiplier,
          tp_atr_multiplier: tpMultiplier,
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || errBody.detail || `Backtest failed: ${res.status}`);
      }
      const data: BacktestResults = await res.json();
      setResults(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setRunning(false);
    }
  };

  // Trade summary
  const summary = useMemo(() => {
    if (!results?.trades) return null;
    const trades = results.trades;
    const winners = trades.filter((t) => t.pnl > 0);
    const losers = trades.filter((t) => t.pnl <= 0);
    return {
      total: trades.length,
      winners: winners.length,
      losers: losers.length,
      avgWin: winners.length > 0 ? winners.reduce((s, t) => s + t.pnl, 0) / winners.length : 0,
      avgLoss: losers.length > 0 ? losers.reduce((s, t) => s + Math.abs(t.pnl), 0) / losers.length : 0,
    };
  }, [results]);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* ── Header ── */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/20 flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-[#00f0ff]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white font-display">{t("backtest.title")}</h1>
              <p className="text-sm text-slate-400">{t("backtest.realDataSubtitle")}</p>
            </div>
          </div>
        </div>

        {/* ── 2-Column Layout ── */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left Panel */}
          <div className="w-full lg:w-[38%] shrink-0 space-y-4">
            <div className="rounded-xl bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] p-5 space-y-5 sticky top-24">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Play className="w-4 h-4 text-[#00f0ff]" />
                {t("backtest.configuration")}
              </h2>

              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{t("backtest.symbol")}</label>
                <input
                  type="text"
                  list="symbol-list"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-white px-3 py-2.5 focus:border-[#00f0ff]/40 outline-none transition-colors"
                />
                <datalist id="symbol-list">
                  {POPULAR_SYMBOLS.map((s) => <option key={s} value={s} />)}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{t("backtest.timeframe")}</label>
                <div className="flex flex-wrap gap-1.5">
                  {TIMEFRAMES.map((tf) => (
                    <button
                      key={tf.value}
                      onClick={() => setTimeframe(tf.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                        timeframe === tf.value ? "bg-[#00f0ff]/15 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.03] border-white/5 text-slate-400"
                      }`}
                    >
                      {tf.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{t("backtest.start")}</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-lg bg-white/[0.04] border border-white/5 px-3 py-2 text-sm [color-scheme:dark]" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{t("backtest.end")}</label>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full rounded-lg bg-white/[0.04] border border-white/5 px-3 py-2 text-sm [color-scheme:dark]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{t("backtest.capital")}</label>
                  <input type="number" value={capital} onChange={(e) => setCapital(e.target.value)} className="w-full rounded-lg bg-white/[0.04] border border-white/5 px-3 py-2 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] uppercase font-medium text-slate-500">
                    <span>{t("backtest.risk")}</span>
                    <span className="text-[#00f0ff]">{riskPercent}%</span>
                  </div>
                  <input type="range" min={1} max={5} step={0.5} value={riskPercent} onChange={(e) => setRiskPercent(Number(e.target.value))} className="w-full accent-[#00f0ff]" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{t("backtest.indicators")}</label>
                <div className="grid grid-cols-1 gap-1.5">
                  {INDICATORS.map((ind) => (
                    <button
                      key={ind.id}
                      onClick={() => toggleIndicator(ind.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-all ${
                        selectedIndicators.includes(ind.id) ? "border-white/10 bg-white/5 text-white" : "border-white/5 text-slate-500"
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: selectedIndicators.includes(ind.id) ? ind.color : "gray" }} />
                      {ind.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleRun}
                disabled={running}
                className="w-full py-3 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black font-bold rounded-xl disabled:opacity-50"
              >
                {running ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : t("backtest.runBacktest")}
              </button>
            </div>
          </div>

          {/* Right Panel */}
          <div className="flex-1 min-w-0 space-y-4">
            {error && (
              <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/5 text-red-400 text-sm">
                <AlertTriangle className="w-4 h-4 inline mr-2" /> {error}
              </div>
            )}

            {running && (
              <div className="p-16 text-center space-y-4 rounded-xl bg-white/[0.02] border border-white/5">
                <Loader2 className="w-10 h-10 animate-spin text-[#00f0ff] mx-auto" />
                <p className="text-slate-400">Fetching {symbol} real data from Binance...</p>
              </div>
            )}

            {results && !running && (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setShowReplay(!showReplay)}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-all ${
                        showReplay ? "bg-red-500/10 text-red-400 border border-red-500/20" : "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20"
                      }`}
                    >
                      <Play className="w-4 h-4" />
                      {showReplay ? "Close Replay" : "Trade Replay"}
                    </button>
                    <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">{results.trades?.length || 0} Trades</span>
                  </div>
                </div>

                {showReplay && (
                  <div className="mb-8">
                    <TradeReplay 
                      trades={results.trades || []}
                      equityCurve={results.equity_curve || []}
                      symbol={results.symbol}
                      timeframe={results.timeframe}
                      initialCapital={results.initial_capital}
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: "Return", value: formatPct(results.total_return_pct ?? 0), color: "text-[#00ff88]" },
                    { label: "Profit Factor", value: results.profit_factor?.toFixed(2), color: "text-[#ffaa00]" },
                    { label: "Win Rate", value: `${results.win_rate?.toFixed(1)}%`, color: "text-white" },
                    { label: "Max DD", value: `${results.max_drawdown?.toFixed(1)}%`, color: "text-red-400" },
                  ].map(m => (
                    <div key={m.label} className="p-4 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                      <p className="text-[10px] text-slate-500 uppercase mb-1">{m.label}</p>
                      <p className={`text-xl font-bold ${m.color}`}>{m.value}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-white/[0.03] border border-white/5 overflow-hidden">
                  <div className="px-5 py-3 border-b border-white/5 bg-white/[0.02]">
                    <h3 className="text-sm font-bold uppercase tracking-widest">Trade History</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="text-slate-500 border-b border-white/5">
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3">Side</th>
                          <th className="px-4 py-3">Entry</th>
                          <th className="px-4 py-3">Exit</th>
                          <th className="px-4 py-3 text-right">PnL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.trades?.map((t, i) => (
                          <tr key={i} className="border-b border-white/[0.02] hover:bg-white/[0.02]">
                            <td className="px-4 py-2.5 text-slate-400">{t.date}</td>
                            <td className={`px-4 py-2.5 font-bold ${t.side.includes("LONG") ? "text-[#00ff88]" : "text-red-400"}`}>{t.side}</td>
                            <td className="px-4 py-2.5">${t.entry.toLocaleString()}</td>
                            <td className="px-4 py-2.5">${t.exit.toLocaleString()}</td>
                            <td className={`px-4 py-2.5 text-right font-bold ${t.pnl >= 0 ? "text-[#00ff88]" : "text-red-400"}`}>{formatPnl(t.pnl)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
