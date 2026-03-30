"use client";

import { useState, useMemo, useId } from "react";
import {
  BarChart3,
  Play,
  Loader2,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  XCircle,
} from "lucide-react";

/* ═══════════════════════════════════════════════════════
   Types — matches AI Engine /strategies/indicator-backtest response
   ═══════════════════════════════════════════════════════ */

interface BacktestTrade {
  date: string;
  symbol: string;
  side: "LONG" | "SHORT";
  entry: number;
  exit: number;
  pnl: number;
  duration: string;
  indicators?: string[];
}

interface BacktestResults {
  data_source: string;
  symbol: string;
  timeframe: string;
  period: string;
  initial_capital: number;
  final_capital: number;
  total_return: number;
  total_return_pct: number;
  total_trades: number;
  win_rate: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  max_drawdown: number;
  profit_factor: number;
  avg_win: number;
  avg_loss: number;
  avg_win_loss_ratio: number;
  equity_curve: number[];
  trades: BacktestTrade[];
  indicator_stats?: Record<string, { win_rate: number; total: number }>;
}

/* ═══════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════ */

const POPULAR_SYMBOLS = [
  "BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT",
  "ADAUSDT", "AVAXUSDT", "DOTUSDT", "LINKUSDT", "ATOMUSDT", "LTCUSDT",
  "ARBUSDT", "OPUSDT", "SUIUSDT", "NEARUSDT", "PEPEUSDT", "APTUSDT",
];

const TIMEFRAMES = [
  { value: "15m", label: "15m" },
  { value: "1h", label: "1H" },
  { value: "4h", label: "4H" },
  { value: "1d", label: "1D" },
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

/* ── Mini Equity Curve SVG ─────────────────────────── */
function EquityCurve({ data, width = 600, height = 120 }: { data: number[]; width?: number; height?: number }) {
  const gradId = useId();
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - ((v - min) / range) * (height - 10) - 5}`);
  const isUp = data[data.length - 1] >= data[0];
  const color = isUp ? "#00ff88" : "#ff3366";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`M0,${height} L${pts.join(" L")} L${width},${height} Z`} fill={`url(#${gradId})`} />
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════════ */

export default function BacktestPageClient() {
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
  const [entryMode, setEntryMode] = useState<"market" | "limit">("market");

  // Result state
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<BacktestResults | null>(null);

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
      setError("Select at least one indicator");
      return;
    }
    setRunning(true);
    setResults(null);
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

  // Trade summary from real results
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
              <h1 className="text-2xl font-bold text-white font-display">Backtest Engine</h1>
              <p className="text-sm text-slate-400">
                Real Binance data — no mock, no simulation artifacts
              </p>
            </div>
          </div>
        </div>

        {/* ── 2-Column Layout ── */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left Panel — Configuration */}
          <div className="w-full lg:w-[38%] shrink-0 space-y-4">
            <div className="rounded-xl bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] p-5 space-y-5 sticky top-24">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Play className="w-4 h-4 text-[#00f0ff]" />
                Configuration
              </h2>

              {/* Symbol — dropdown + free input */}
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Symbol</label>
                <div className="relative">
                  <input
                    type="text"
                    list="symbol-list"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                    className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 transition-colors font-mono"
                    placeholder="BTCUSDT"
                  />
                  <datalist id="symbol-list">
                    {POPULAR_SYMBOLS.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </div>
              </div>

              {/* Timeframe */}
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Timeframe</label>
                <div className="flex gap-1.5">
                  {TIMEFRAMES.map((tf) => (
                    <button
                      key={tf.value}
                      type="button"
                      onClick={() => setTimeframe(tf.value)}
                      className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold transition-all border ${
                        timeframe === tf.value
                          ? "bg-[#00f0ff]/15 border-[#00f0ff]/30 text-[#00f0ff]"
                          : "bg-white/[0.03] border-white/[0.06] text-slate-400 hover:text-white"
                      }`}
                    >
                      {tf.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Start</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 [color-scheme:dark]" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">End</label>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 [color-scheme:dark]" />
                </div>
              </div>

              {/* Capital + Risk */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Capital ($)</label>
                  <input type="number" value={capital} onChange={(e) => setCapital(e.target.value)} min="100" step="100" className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Risk</label>
                    <span className="text-xs font-bold text-[#00f0ff] tabular-nums">{riskPercent}%</span>
                  </div>
                  <input type="range" min={1} max={5} step={0.5} value={riskPercent} onChange={(e) => setRiskPercent(Number(e.target.value))} className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#00f0ff]" style={{ background: `linear-gradient(to right, #00f0ff ${((riskPercent - 1) / 4) * 100}%, rgba(255,255,255,0.06) ${((riskPercent - 1) / 4) * 100}%)` }} />
                </div>
              </div>

              {/* ── Indicators ── */}
              <div className="space-y-2">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Indicators</label>
                <div className="space-y-1.5">
                  {INDICATORS.map((ind) => (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => toggleIndicator(ind.id)}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                        selectedIndicators.includes(ind.id)
                          ? "border-white/[0.12] bg-white/[0.06] text-white"
                          : "border-white/[0.04] bg-white/[0.02] text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: selectedIndicators.includes(ind.id) ? ind.color : "rgba(255,255,255,0.1)" }} />
                      {ind.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Confluence */}
              <div className="flex items-center gap-3">
                <div className="flex-1 space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Mode</label>
                  <div className="flex gap-1">
                    {(["AND", "OR"] as const).map((m) => (
                      <button key={m} type="button" onClick={() => setConfluenceMode(m)} className={`flex-1 px-2 py-1.5 rounded text-[10px] font-bold transition-all ${confluenceMode === m ? "bg-[#00f0ff]/15 text-[#00f0ff]" : "bg-white/[0.03] text-slate-500"}`}>
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Min</label>
                    <span className="text-[10px] font-bold text-[#00f0ff]">{minConfluence}</span>
                  </div>
                  <input type="range" min={1} max={5} step={1} value={minConfluence} onChange={(e) => setMinConfluence(Number(e.target.value))} className="w-full h-1 rounded-full appearance-none cursor-pointer accent-[#00f0ff]" style={{ background: `linear-gradient(to right, #00f0ff ${((minConfluence - 1) / 4) * 100}%, rgba(255,255,255,0.06) ${((minConfluence - 1) / 4) * 100}%)` }} />
                </div>
              </div>

              {/* SL/TP */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">SL / TP (ATR×)</label>
                  <span className="text-[10px] font-bold text-[#ffaa00]">R:R 1:{rrRatio}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] text-[#ff3366]">SL</span>
                      <span className="text-[10px] font-bold text-[#ff3366] tabular-nums">{slMultiplier.toFixed(1)}×</span>
                    </div>
                    <input type="range" min={1.0} max={3.0} step={0.1} value={slMultiplier} onChange={(e) => setSlMultiplier(Number(e.target.value))} className="w-full h-1 rounded-full appearance-none cursor-pointer accent-[#ff3366]" style={{ background: `linear-gradient(to right, #ff3366 ${((slMultiplier - 1) / 2) * 100}%, rgba(255,255,255,0.06) ${((slMultiplier - 1) / 2) * 100}%)` }} />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] text-[#00ff88]">TP</span>
                      <span className="text-[10px] font-bold text-[#00ff88] tabular-nums">{tpMultiplier.toFixed(1)}×</span>
                    </div>
                    <input type="range" min={1.5} max={5.0} step={0.1} value={tpMultiplier} onChange={(e) => setTpMultiplier(Number(e.target.value))} className="w-full h-1 rounded-full appearance-none cursor-pointer accent-[#00ff88]" style={{ background: `linear-gradient(to right, #00ff88 ${((tpMultiplier - 1.5) / 3.5) * 100}%, rgba(255,255,255,0.06) ${((tpMultiplier - 1.5) / 3.5) * 100}%)` }} />
                  </div>
                </div>
              </div>

              {/* Run Button */}
              <button
                type="button"
                onClick={handleRun}
                disabled={running || selectedIndicators.length === 0}
                className="w-full flex items-center justify-center gap-2 py-3 text-sm font-semibold text-black bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00d4e8] hover:to-[#006fdf] rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed animate-cta-glow"
              >
                {running ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Fetching Binance data...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Run Backtest
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Panel — Results */}
          <div className="flex-1 min-w-0 space-y-4">
            {/* Error */}
            {error && (
              <div className="rounded-xl border border-[#ff3366]/20 bg-[#ff3366]/5 p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#ff3366] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-[#ff3366] font-medium">Backtest Failed</p>
                  <p className="text-xs text-slate-400 mt-1">{error}</p>
                </div>
              </div>
            )}

            {/* Loading */}
            {running && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-16 flex flex-col items-center justify-center gap-4">
                <Loader2 className="w-10 h-10 text-[#00f0ff] animate-spin" />
                <p className="text-sm text-slate-400">Fetching real data from Binance for {symbol}...</p>
                <p className="text-[10px] text-slate-500">{selectedIndicators.join(", ").toUpperCase()} • {timeframe} • {startDate} → {endDate}</p>
                <div className="w-48 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff] rounded-full animate-pulse" style={{ width: "60%" }} />
                </div>
              </div>
            )}

            {/* Placeholder */}
            {!results && !running && !error && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-16 flex flex-col items-center justify-center gap-3">
                <BarChart3 className="w-12 h-12 text-slate-400" />
                <p className="text-slate-400 text-sm font-medium">Configure and run a backtest</p>
                <p className="text-slate-500 text-xs max-w-sm text-center">
                  Select indicators, set parameters, and click &quot;Run Backtest&quot; to analyze on real Binance historical data.
                </p>
              </div>
            )}

            {/* ── RESULTS ── */}
            {results && !running && (
              <>
                {/* Data Source Badge */}
                <div className="flex items-center gap-2">
                  {results.data_source === "binance_real" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20">
                      <CheckCircle className="w-3 h-3" /> Binance Real Data
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ffaa00]/10 text-[#ffaa00] border border-[#ffaa00]/20">
                      <AlertTriangle className="w-3 h-3" /> {results.data_source}
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500">{results.symbol} • {results.timeframe} • {results.period}</span>
                </div>

                {/* Equity Curve */}
                {results.equity_curve && results.equity_curve.length > 1 && (
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider">Equity Curve</span>
                      <span className={`text-sm font-bold tabular-nums ${results.total_return >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                        {formatPct(results.total_return_pct)}
                      </span>
                    </div>
                    <EquityCurve data={results.equity_curve} height={100} />
                    <div className="flex items-center justify-between mt-2 text-[10px] text-slate-500">
                      <span>${results.initial_capital.toLocaleString()}</span>
                      <span className={results.final_capital >= results.initial_capital ? "text-[#00ff88]" : "text-[#ff3366]"}>
                        ${results.final_capital.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                )}

                {/* Key Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Sharpe", value: results.sharpe_ratio?.toFixed(2) ?? "—", color: "text-[#00f0ff]" },
                    { label: "Sortino", value: results.sortino_ratio?.toFixed(2) ?? "—", color: "text-[#00ff88]" },
                    { label: "Max DD", value: results.max_drawdown != null ? `${results.max_drawdown.toFixed(1)}%` : "—", color: "text-[#ff3366]" },
                    { label: "Profit Factor", value: results.profit_factor?.toFixed(2) ?? "—", color: "text-[#ffaa00]" },
                  ].map((m) => (
                    <div key={m.label} className="rounded-xl bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] p-4 text-center">
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{m.label}</div>
                      <div className={`text-xl font-bold tabular-nums ${m.color}`}>{m.value}</div>
                    </div>
                  ))}
                </div>

                {/* Win Rate + R:R */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                    <div className="text-[10px] text-slate-500 uppercase mb-1">Win Rate</div>
                    <div className="text-lg font-bold text-white tabular-nums">{results.win_rate?.toFixed(1) ?? "—"}%</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                    <div className="text-[10px] text-slate-500 uppercase mb-1">Avg W/L</div>
                    <div className="text-lg font-bold text-white tabular-nums">{results.avg_win_loss_ratio?.toFixed(2) ?? "—"}</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                    <div className="text-[10px] text-slate-500 uppercase mb-1">Total Return</div>
                    <div className={`text-lg font-bold tabular-nums ${results.total_return >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {formatPnl(results.total_return)}
                    </div>
                  </div>
                </div>

                {/* Indicator Stats */}
                {results.indicator_stats && Object.keys(results.indicator_stats).length > 0 && (
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
                    <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-3">Indicator Performance</div>
                    <div className="flex flex-wrap gap-3">
                      {Object.entries(results.indicator_stats).map(([name, stats]) => (
                        <div key={name} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                          <span className="text-xs font-bold text-white uppercase">{name}</span>
                          <span className={`text-xs font-bold tabular-nums ${stats.win_rate >= 60 ? "text-[#00ff88]" : stats.win_rate >= 40 ? "text-[#ffaa00]" : "text-[#ff3366]"}`}>
                            {stats.win_rate.toFixed(1)}%
                          </span>
                          <span className="text-[10px] text-slate-500">({stats.total} trades)</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Trade Table */}
                {results.trades && results.trades.length > 0 && (
                  <div className="rounded-xl bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] overflow-hidden">
                    <div className="px-5 py-3 border-b border-white/[0.06] flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-white font-display">Trade History</h3>
                      <span className="text-[10px] text-slate-500 tabular-nums">{results.trades.length} trades</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-white/[0.06]">
                            <th className="text-left px-4 py-2.5 font-medium">Date</th>
                            <th className="text-left px-4 py-2.5 font-medium">Side</th>
                            <th className="text-right px-4 py-2.5 font-medium">Entry</th>
                            <th className="text-right px-4 py-2.5 font-medium">Exit</th>
                            <th className="text-right px-4 py-2.5 font-medium">PnL</th>
                            <th className="text-right px-4 py-2.5 font-medium">Duration</th>
                          </tr>
                        </thead>
                        <tbody>
                          {results.trades.map((trade, idx) => (
                            <tr key={idx} className="border-b border-white/[0.04] hover:bg-white/[0.04] hover:shadow-[inset_0_0_0_1px_rgba(0,240,255,0.06)] transition-all duration-150">
                              <td className="px-4 py-2.5 text-slate-300 font-mono text-xs">{trade.date}</td>
                              <td className="px-4 py-2.5">
                                <span className={`inline-flex items-center gap-1 text-xs font-bold ${trade.side === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                                  {trade.side === "LONG" ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                  {trade.side}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right text-slate-300 tabular-nums font-mono text-xs">${trade.entry.toLocaleString()}</td>
                              <td className="px-4 py-2.5 text-right text-slate-300 tabular-nums font-mono text-xs">${trade.exit.toLocaleString()}</td>
                              <td className={`px-4 py-2.5 text-right font-bold tabular-nums text-xs ${trade.pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                                {formatPnl(trade.pnl)}
                              </td>
                              <td className="px-4 py-2.5 text-right text-slate-400 text-xs">{trade.duration}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {/* Summary */}
                    {summary && (
                      <div className="px-5 py-3 border-t border-white/[0.06] bg-white/[0.02]">
                        <div className="flex flex-wrap items-center gap-6 text-xs">
                          <span className="text-slate-500">Total: <span className="text-white font-bold">{summary.total}</span></span>
                          <span className="text-slate-500">Win: <span className="text-[#00ff88] font-bold">{summary.winners}</span></span>
                          <span className="text-slate-500">Loss: <span className="text-[#ff3366] font-bold">{summary.losers}</span></span>
                          <span className="text-slate-500">Avg Win: <span className="text-[#00ff88] font-bold">+${summary.avgWin.toFixed(0)}</span></span>
                          <span className="text-slate-500">Avg Loss: <span className="text-[#ff3366] font-bold">-${summary.avgLoss.toFixed(0)}</span></span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
