"use client";

import { useState } from "react";
import { BacktestResultCard, MOCK_BACKTEST_PROPS } from "@/components/trading/BacktestResultCard";
import {
  BarChart3,
  Play,
  Loader2,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

/* ── Types ── */
type Strategy = "dca" | "grid" | "signal" | "custom";
type RiskPercent = "1" | "2" | "5";

interface MockTrade {
  date: string;
  symbol: string;
  side: "LONG" | "SHORT";
  entry: number;
  exit: number;
  pnl: number;
  duration: string;
}

/* ── Mock Trades ── */
const MOCK_TRADES: MockTrade[] = [
  { date: "2024-12-15 08:30", symbol: "BTCUSDT", side: "LONG", entry: 67420, exit: 69100, pnl: 1680, duration: "4h 12m" },
  { date: "2024-12-14 14:00", symbol: "BTCUSDT", side: "SHORT", entry: 68900, exit: 67200, pnl: 1700, duration: "6h 45m" },
  { date: "2024-12-13 22:15", symbol: "BTCUSDT", side: "LONG", entry: 66800, exit: 67500, pnl: 700, duration: "2h 30m" },
  { date: "2024-12-12 10:45", symbol: "BTCUSDT", side: "SHORT", entry: 69200, exit: 69800, pnl: -600, duration: "1h 15m" },
  { date: "2024-12-11 16:00", symbol: "BTCUSDT", side: "LONG", entry: 65900, exit: 68200, pnl: 2300, duration: "8h 20m" },
  { date: "2024-12-10 09:30", symbol: "BTCUSDT", side: "SHORT", entry: 70100, exit: 68400, pnl: 1700, duration: "5h 50m" },
  { date: "2024-12-09 20:00", symbol: "BTCUSDT", side: "LONG", entry: 67000, exit: 66500, pnl: -500, duration: "3h 10m" },
  { date: "2024-12-08 11:15", symbol: "BTCUSDT", side: "LONG", entry: 66200, exit: 67900, pnl: 1700, duration: "7h 05m" },
  { date: "2024-12-07 07:45", symbol: "BTCUSDT", side: "SHORT", entry: 68800, exit: 69300, pnl: -500, duration: "2h 40m" },
  { date: "2024-12-06 15:30", symbol: "BTCUSDT", side: "LONG", entry: 65400, exit: 67100, pnl: 1700, duration: "9h 15m" },
];

/* ── Helpers ── */
const STRATEGY_LABELS: Record<Strategy, string> = {
  dca: "DCA Bot",
  grid: "Grid Bot",
  signal: "Signal Bot",
  custom: "Custom Strategy",
};

function formatPnl(n: number): string {
  const sign = n >= 0 ? "+" : "";
  return `${sign}$${n.toLocaleString()}`;
}

/* ── Main Component ── */
export default function BacktestPageClient() {
  const [strategy, setStrategy] = useState<Strategy>("dca");
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [startDate, setStartDate] = useState("2024-01-01");
  const [endDate, setEndDate] = useState("2024-12-31");
  const [capital, setCapital] = useState("10000");
  const [riskPercent, setRiskPercent] = useState<RiskPercent>("2");
  const [running, setRunning] = useState(false);
  const [hasResults, setHasResults] = useState(false);

  const handleRun = () => {
    setRunning(true);
    setHasResults(false);
    setTimeout(() => {
      setRunning(false);
      setHasResults(true);
    }, 2000);
  };

  // Compute summary from mock trades
  const winners = MOCK_TRADES.filter((t) => t.pnl > 0);
  const losers = MOCK_TRADES.filter((t) => t.pnl < 0);
  const avgWin = winners.length > 0 ? winners.reduce((s, t) => s + t.pnl, 0) / winners.length : 0;
  const avgLoss = losers.length > 0 ? losers.reduce((s, t) => s + Math.abs(t.pnl), 0) / losers.length : 0;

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
                Test strategies on historical data before risking capital
              </p>
            </div>
          </div>
        </div>

        {/* ── 2-Column Layout ── */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left Panel — Configuration (~35%) */}
          <div className="w-full lg:w-[35%] shrink-0">
            <div className="rounded-xl bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] p-5 space-y-5 sticky top-24">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Play className="w-4 h-4 text-[#00f0ff]" />
                Configuration
              </h2>

              {/* Strategy */}
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                  Strategy
                </label>
                <select
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value as Strategy)}
                  className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 transition-colors appearance-none cursor-pointer"
                >
                  {(Object.keys(STRATEGY_LABELS) as Strategy[]).map((k) => (
                    <option key={k} value={k} className="bg-slate-900 text-white">
                      {STRATEGY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Symbol */}
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                  Symbol
                </label>
                <input
                  type="text"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 transition-colors font-mono"
                  placeholder="BTCUSDT"
                />
              </div>

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 transition-colors [color-scheme:dark]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 transition-colors [color-scheme:dark]"
                  />
                </div>
              </div>

              {/* Initial Capital */}
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                  Initial Capital ($)
                </label>
                <input
                  type="number"
                  value={capital}
                  onChange={(e) => setCapital(e.target.value)}
                  className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white px-3 py-2.5 focus:outline-none focus:border-[#00f0ff]/40 transition-colors font-mono"
                  min="100"
                  step="100"
                />
              </div>

              {/* Risk Per Trade — Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                    Risk Per Trade
                  </label>
                  <span className="text-xs font-bold text-[#00f0ff] tabular-nums">{riskPercent}%</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={riskPercent}
                  onChange={(e) => setRiskPercent(e.target.value as RiskPercent)}
                  className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#00f0ff]"
                  style={{
                    background: `linear-gradient(to right, #00f0ff ${((Number(riskPercent) - 1) / 4) * 100}%, rgba(255,255,255,0.06) ${((Number(riskPercent) - 1) / 4) * 100}%)`,
                  }}
                />
                <div className="flex justify-between text-[9px] text-slate-500">
                  <span>1%</span><span>2%</span><span>3%</span><span>4%</span><span>5%</span>
                </div>
              </div>

              {/* Run Button */}
              <button
                type="button"
                onClick={handleRun}
                disabled={running}
                className="w-full flex items-center justify-center gap-2 py-3 text-sm font-semibold text-black bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00d4e8] hover:to-[#006fdf] rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {running ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Running Backtest...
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

          {/* Right Panel — Results (~65%) */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* Loading State */}
            {running && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-16 flex flex-col items-center justify-center gap-4">
                <Loader2 className="w-10 h-10 text-[#00f0ff] animate-spin" />
                <p className="text-sm text-slate-400">
                  Running {STRATEGY_LABELS[strategy]} on {symbol}...
                </p>
                <div className="w-48 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff] rounded-full animate-pulse" style={{ width: "60%" }} />
                </div>
              </div>
            )}

            {/* Placeholder — Before Run */}
            {!hasResults && !running && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-16 flex flex-col items-center justify-center gap-3">
                <BarChart3 className="w-12 h-12 text-slate-400" />
                <p className="text-slate-400 text-sm font-medium">
                  Configure and run a backtest to see results
                </p>
                <p className="text-slate-500 text-xs max-w-sm text-center">
                  Select a strategy, set your parameters, and click &quot;Run Backtest&quot; to analyze performance on historical data.
                </p>
              </div>
            )}

            {/* Results */}
            {hasResults && !running && (
              <>
                {/* BacktestResultCard */}
                <BacktestResultCard
                  {...MOCK_BACKTEST_PROPS}
                  strategyName={STRATEGY_LABELS[strategy]}
                  symbol={symbol}
                  period={`${startDate.replace(/-/g, "/")} \u2192 ${endDate.replace(/-/g, "/")}`}
                />

                {/* Key Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Sharpe Ratio", value: "2.14", color: "text-[#00f0ff]" },
                    { label: "Sortino Ratio", value: "3.21", color: "text-[#00ff88]" },
                    { label: "Max Drawdown", value: "-8.4%", color: "text-[#ff3366]" },
                    { label: "Profit Factor", value: "2.67", color: "text-[#ffaa00]" },
                  ].map((m) => (
                    <div key={m.label} className="rounded-xl bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] p-4 text-center">
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{m.label}</div>
                      <div className={`text-xl font-bold tabular-nums ${m.color}`}>{m.value}</div>
                    </div>
                  ))}
                </div>

                {/* Trade List Table */}
                <div className="rounded-xl bg-white/[0.03] backdrop-blur-sm border border-white/[0.06] overflow-hidden">
                  <div className="px-5 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white font-display">
                      Trade History
                    </h3>
                    <span className="text-[10px] text-slate-500 tabular-nums">{MOCK_TRADES.length} trades</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-white/[0.06]">
                          <th className="text-left px-4 py-2.5 font-medium">Date</th>
                          <th className="text-left px-4 py-2.5 font-medium">Symbol</th>
                          <th className="text-left px-4 py-2.5 font-medium">Side</th>
                          <th className="text-right px-4 py-2.5 font-medium">Entry</th>
                          <th className="text-right px-4 py-2.5 font-medium">Exit</th>
                          <th className="text-right px-4 py-2.5 font-medium">PnL</th>
                          <th className="text-right px-4 py-2.5 font-medium">Duration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {MOCK_TRADES.map((trade, idx) => (
                          <tr
                            key={idx}
                            className="border-b border-white/[0.04] hover:bg-white/[0.04] hover:shadow-[inset_0_0_0_1px_rgba(0,240,255,0.06)] transition-all duration-150"
                          >
                            <td className="px-4 py-2.5 text-slate-300 font-mono text-xs">
                              {trade.date}
                            </td>
                            <td className="px-4 py-2.5 text-white font-medium">
                              {trade.symbol.replace("USDT", "")}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-bold ${
                                  trade.side === "LONG"
                                    ? "text-[#00ff88]"
                                    : "text-[#ff3366]"
                                }`}
                              >
                                {trade.side === "LONG" ? (
                                  <TrendingUp className="w-3 h-3" />
                                ) : (
                                  <TrendingDown className="w-3 h-3" />
                                )}
                                {trade.side}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right text-slate-300 tabular-nums font-mono text-xs">
                              ${trade.entry.toLocaleString()}
                            </td>
                            <td className="px-4 py-2.5 text-right text-slate-300 tabular-nums font-mono text-xs">
                              ${trade.exit.toLocaleString()}
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right font-bold tabular-nums text-xs ${
                                trade.pnl >= 0
                                  ? "text-[#00ff88]"
                                  : "text-[#ff3366]"
                              }`}
                            >
                              {formatPnl(trade.pnl)}
                            </td>
                            <td className="px-4 py-2.5 text-right text-slate-400 text-xs">
                              {trade.duration}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Row */}
                  <div className="px-5 py-3 border-t border-white/[0.06] bg-white/[0.02]">
                    <div className="flex flex-wrap items-center gap-6 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Total Trades:</span>
                        <span className="text-white font-bold">{MOCK_TRADES.length}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Winners:</span>
                        <span className="text-[#00ff88] font-bold">{winners.length}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Losers:</span>
                        <span className="text-[#ff3366] font-bold">{losers.length}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Avg Win:</span>
                        <span className="text-[#00ff88] font-bold">
                          +${avgWin.toFixed(0)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Avg Loss:</span>
                        <span className="text-[#ff3366] font-bold">
                          -${avgLoss.toFixed(0)}
                        </span>
                      </div>
                    </div>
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
