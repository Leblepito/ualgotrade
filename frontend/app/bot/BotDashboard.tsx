"use client";

import { useState, useEffect, useCallback } from "react";
import { Navbar } from "@/components/Navbar";
import { useUser } from "@/hooks/useUser";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

interface BotStatus {
  is_running: boolean;
  mode: string;
  portfolio_usdt: number;
  total_pnl: number;
  total_pnl_pct: number;
  active_trades: number;
  closed_trades: number;
  daily_trades: number;
  daily_pnl: number;
  monthly_pnl: number;
  monthly_target_reached: boolean;
  win_count: number;
  loss_count: number;
  win_rate: number;
  profit_factor: number;
  avg_win: number;
  avg_loss: number;
  signals_generated: number;
  kill_switch_triggered: boolean;
  current_drawdown_pct: number;
  symbols: string[];
  timeframes: string[];
  setup_breakdown: Record<
    string,
    { count: number; wins: number; pnl: number; win_rate: number }
  >;
}

interface Trade {
  trade_id: string;
  symbol: string;
  direction: string;
  setup_type: string;
  entry_price: number;
  exit_price: number;
  stop_loss: number;
  take_profit_1: number;
  pnl_usdt: number;
  pnl_pct: number;
  confidence: number;
  score: number;
  status: string;
  entry_time: number;
  exit_time: number;
}

interface ScanResult {
  symbol: string;
  timeframe: string;
  setups: SetupResult[];
  setup_count: number;
  monthly_estimate: {
    estimated_monthly_return_pct: number;
    meets_target: boolean;
    avg_risk_reward: number;
    avg_confidence: number;
  };
}

interface SetupResult {
  setup_type: string;
  direction: string;
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  take_profit_2: number;
  take_profit_3: number;
  confidence: number;
  risk_reward: number;
  score: number;
  reasoning: string[];
}

/* ------------------------------------------------------------------ */
/*  API helpers                                                         */
/* ------------------------------------------------------------------ */

async function fetchBotStatus(): Promise<BotStatus | null> {
  try {
    const res = await fetch("/api/bot?action=status");
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchTrades(): Promise<Trade[]> {
  try {
    const res = await fetch("/api/bot?action=trades");
    if (!res.ok) return [];
    const data = await res.json();
    return data.trades || [];
  } catch {
    return [];
  }
}

async function startBot(config: {
  portfolio_usdt: number;
  mode: string;
  symbols: string[];
  timeframes: string[];
}): Promise<boolean> {
  try {
    const res = await fetch("/api/bot?action=start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function stopBot(): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch("/api/bot?action=stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function scanSetups(
  symbol: string,
  timeframe: string,
): Promise<ScanResult | null> {
  try {
    const res = await fetch(
      `/api/bot?action=scan&symbol=${symbol}&timeframe=${timeframe}`,
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                      */
/* ------------------------------------------------------------------ */

function StatCard({
  label,
  value,
  sub,
  color = "slate",
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  const borderMap: Record<string, string> = {
    emerald: "border-emerald-500/20",
    red: "border-red-500/20",
    cyan: "border-cyan-500/20",
    amber: "border-amber-500/20",
    slate: "border-white/10",
  };
  const textMap: Record<string, string> = {
    emerald: "text-emerald-400",
    red: "text-red-400",
    cyan: "text-cyan-400",
    amber: "text-amber-400",
    slate: "text-white",
  };

  return (
    <div
      className={`bg-slate-800/50 rounded-xl border ${borderMap[color] || borderMap.slate} p-4`}
    >
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p className={`text-xl font-bold ${textMap[color] || textMap.slate}`}>
        {value}
      </p>
      {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}

function TradeRow({ trade }: { trade: Trade }) {
  const isWin = trade.pnl_usdt >= 0;
  return (
    <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
      <td className="px-4 py-3 text-sm font-medium">{trade.symbol}</td>
      <td className="px-4 py-3">
        <span
          className={`text-xs font-bold px-2 py-0.5 rounded ${
            trade.direction === "LONG"
              ? "bg-emerald-500/10 text-emerald-400"
              : "bg-red-500/10 text-red-400"
          }`}
        >
          {trade.direction}
        </span>
      </td>
      <td className="px-4 py-3 text-xs text-slate-400">
        {trade.setup_type.replace(/_/g, " ")}
      </td>
      <td className="px-4 py-3 text-sm">${trade.entry_price.toLocaleString()}</td>
      <td className="px-4 py-3 text-sm">
        {trade.exit_price > 0
          ? `$${trade.exit_price.toLocaleString()}`
          : "-"}
      </td>
      <td
        className={`px-4 py-3 text-sm font-bold ${isWin ? "text-emerald-400" : "text-red-400"}`}
      >
        {isWin ? "+" : ""}${trade.pnl_usdt.toFixed(2)}
      </td>
      <td className="px-4 py-3 text-xs text-slate-400">
        {(trade.confidence * 100).toFixed(0)}%
      </td>
      <td className="px-4 py-3">
        <span
          className={`text-xs px-2 py-0.5 rounded ${
            trade.status === "closed" || trade.status === "tp1_hit" || trade.status === "tp2_hit"
              ? "bg-emerald-500/10 text-emerald-400"
              : trade.status === "stopped"
                ? "bg-red-500/10 text-red-400"
                : "bg-cyan-500/10 text-cyan-400"
          }`}
        >
          {trade.status}
        </span>
      </td>
    </tr>
  );
}

function SetupCard({ setup }: { setup: SetupResult }) {
  return (
    <div className="bg-slate-800/50 rounded-xl border border-white/10 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-bold px-2 py-0.5 rounded ${
              setup.direction === "LONG"
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-red-500/10 text-red-400"
            }`}
          >
            {setup.direction}
          </span>
          <span className="text-sm font-medium text-slate-200">
            {setup.setup_type.replace(/_/g, " ")}
          </span>
        </div>
        <span className="text-lg font-bold text-cyan-400">
          {setup.score.toFixed(0)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs mb-3">
        <div>
          <span className="text-slate-500">Entry: </span>
          <span className="text-white">${setup.entry_price.toLocaleString()}</span>
        </div>
        <div>
          <span className="text-slate-500">SL: </span>
          <span className="text-red-400">${setup.stop_loss.toLocaleString()}</span>
        </div>
        <div>
          <span className="text-slate-500">TP1: </span>
          <span className="text-emerald-400">
            ${setup.take_profit_1.toLocaleString()}
          </span>
        </div>
        <div>
          <span className="text-slate-500">TP2: </span>
          <span className="text-emerald-400">
            ${setup.take_profit_2.toLocaleString()}
          </span>
        </div>
        <div>
          <span className="text-slate-500">R:R: </span>
          <span className="text-amber-400">{setup.risk_reward.toFixed(1)}x</span>
        </div>
        <div>
          <span className="text-slate-500">Conf: </span>
          <span className="text-cyan-400">
            {(setup.confidence * 100).toFixed(0)}%
          </span>
        </div>
      </div>

      {setup.reasoning.length > 0 && (
        <div className="space-y-1">
          {setup.reasoning.slice(0, 3).map((r, i) => (
            <p key={i} className="text-[11px] text-slate-400 leading-relaxed">
              {r}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Dashboard                                                      */
/* ------------------------------------------------------------------ */

export default function BotDashboard() {
  const { user, isLoading: userLoading, isLoggedIn } = useUser();
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [tab, setTab] = useState<"dashboard" | "trades" | "scan">("dashboard");

  // Bot config form
  const [mode, setMode] = useState("paper");
  const [portfolio, setPortfolio] = useState("10000");
  const [symbols, setSymbols] = useState("BTCUSDT,ETHUSDT");
  const [timeframes, setTimeframes] = useState("4h,1h");

  // Scan form
  const [scanSymbol, setScanSymbol] = useState("BTCUSDT");
  const [scanTimeframe, setScanTimeframe] = useState("4h");

  const refresh = useCallback(async () => {
    const [s, t] = await Promise.all([fetchBotStatus(), fetchTrades()]);
    setStatus(s);
    setTrades(t);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const iv = setInterval(refresh, 10_000);
    return () => clearInterval(iv);
  }, [refresh]);

  const handleStart = async () => {
    setStarting(true);
    const ok = await startBot({
      portfolio_usdt: parseFloat(portfolio) || 10000,
      mode,
      symbols: symbols.split(",").map((s) => s.trim()),
      timeframes: timeframes.split(",").map((s) => s.trim()),
    });
    if (ok) await refresh();
    setStarting(false);
  };

  const handleStop = async () => {
    setStopping(true);
    await stopBot();
    await refresh();
    setStopping(false);
  };

  const handleScan = async () => {
    setScanning(true);
    const result = await scanSetups(scanSymbol, scanTimeframe);
    setScanResult(result);
    setScanning(false);
  };

  const isRunning = status?.is_running ?? false;

  if (userLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin h-8 w-8 border-2 border-cyan-400 border-t-transparent rounded-full" />
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar />
        <div className="max-w-md mx-auto mt-24 text-center">
          <p className="text-xl font-bold mb-2">Authentication Required</p>
          <p className="text-slate-400 text-sm mb-6">
            Sign in to access the EW+SMC Trading Bot dashboard.
          </p>
          <a href="/auth/signin" className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-6 py-2.5 text-sm font-semibold text-white transition-colors">
            Sign In
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <div className="max-w-7xl mx-auto px-3 py-4 sm:px-6 sm:py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-3">
              EW+SMC Trading Bot
              {isRunning && (
                <span className="flex items-center gap-1.5 text-xs font-medium bg-emerald-500/10 text-emerald-400 px-2.5 py-1 rounded-full">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  RUNNING
                </span>
              )}
              {status?.kill_switch_triggered && (
                <span className="text-xs font-medium bg-red-500/10 text-red-400 px-2.5 py-1 rounded-full">
                  KILL SWITCH
                </span>
              )}
              {status?.monthly_target_reached && (
                <span className="text-xs font-medium bg-emerald-500/10 text-emerald-400 px-2.5 py-1 rounded-full">
                  TARGET REACHED
                </span>
              )}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Elliott Wave + Smart Money Concepts algorithmic trading
            </p>
          </div>

          <div className="flex gap-2">
            {["dashboard", "trades", "scan"].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t as typeof tab)}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  tab === t
                    ? "bg-cyan-600 text-white"
                    : "bg-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin h-8 w-8 border-2 border-cyan-400 border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            {/* ── Dashboard Tab ─────────────────────────────────── */}
            {tab === "dashboard" && (
              <div className="space-y-6">
                {/* Stats grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatCard
                    label="Portfolio"
                    value={`$${(status?.portfolio_usdt ?? 0).toLocaleString()}`}
                    color="cyan"
                  />
                  <StatCard
                    label="Total P&L"
                    value={`${(status?.total_pnl ?? 0) >= 0 ? "+" : ""}$${(status?.total_pnl ?? 0).toFixed(2)}`}
                    sub={`${(status?.total_pnl_pct ?? 0).toFixed(2)}%`}
                    color={
                      (status?.total_pnl ?? 0) >= 0 ? "emerald" : "red"
                    }
                  />
                  <StatCard
                    label="Win Rate"
                    value={`${(status?.win_rate ?? 0).toFixed(1)}%`}
                    sub={`W:${status?.win_count ?? 0} L:${status?.loss_count ?? 0}`}
                    color={
                      (status?.win_rate ?? 0) >= 50 ? "emerald" : "amber"
                    }
                  />
                  <StatCard
                    label="Drawdown"
                    value={`${(status?.current_drawdown_pct ?? 0).toFixed(2)}%`}
                    sub="Max 5% kill switch"
                    color={
                      (status?.current_drawdown_pct ?? 0) > 3
                        ? "red"
                        : "slate"
                    }
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatCard
                    label="Profit Factor"
                    value={(status?.profit_factor ?? 0).toFixed(2)}
                    sub={`Avg W: $${(status?.avg_win ?? 0).toFixed(0)} | L: $${(status?.avg_loss ?? 0).toFixed(0)}`}
                    color={(status?.profit_factor ?? 0) >= 1.5 ? "emerald" : "amber"}
                  />
                  <StatCard
                    label="Daily P&L"
                    value={`${(status?.daily_pnl ?? 0) >= 0 ? "+" : ""}$${(status?.daily_pnl ?? 0).toFixed(2)}`}
                    sub={`Trades today: ${status?.daily_trades ?? 0}/8`}
                    color={(status?.daily_pnl ?? 0) >= 0 ? "emerald" : "red"}
                  />
                  <StatCard
                    label="Monthly P&L"
                    value={`${(status?.monthly_pnl ?? 0) >= 0 ? "+" : ""}$${(status?.monthly_pnl ?? 0).toFixed(2)}`}
                    sub={status?.monthly_target_reached ? "Target reached!" : "Target: 5%"}
                    color={status?.monthly_target_reached ? "emerald" : "cyan"}
                  />
                  <StatCard
                    label="Signals Found"
                    value={status?.signals_generated ?? 0}
                    sub={`Active: ${status?.active_trades ?? 0} | Closed: ${status?.closed_trades ?? 0}`}
                  />
                </div>

                {/* Setup Type Breakdown */}
                {status?.setup_breakdown && Object.keys(status.setup_breakdown).length > 0 && (
                  <div className="bg-slate-800/50 rounded-xl border border-white/10 p-6">
                    <h2 className="text-lg font-bold mb-4">Setup Performance</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {Object.entries(status.setup_breakdown).map(([type, data]) => (
                        <div key={type} className="bg-slate-700/30 rounded-lg p-3 flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-slate-200">
                              {type.replace(/_/g, " ")}
                            </p>
                            <p className="text-xs text-slate-400">
                              {data.count} trades | {data.win_rate}% WR
                            </p>
                          </div>
                          <span className={`text-sm font-bold ${data.pnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                            {data.pnl >= 0 ? "+" : ""}${data.pnl.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bot Control Panel */}
                <div className="bg-slate-800/50 rounded-xl border border-white/10 p-6">
                  <h2 className="text-lg font-bold mb-4">Bot Control</h2>

                  {!isRunning ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Mode
                          </label>
                          <select
                            value={mode}
                            onChange={(e) => setMode(e.target.value)}
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm"
                          >
                            <option value="paper">Paper Trading</option>
                            <option value="live">Live Trading</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Portfolio (USDT)
                          </label>
                          <input
                            type="number"
                            value={portfolio}
                            onChange={(e) => setPortfolio(e.target.value)}
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Symbols
                          </label>
                          <input
                            type="text"
                            value={symbols}
                            onChange={(e) => setSymbols(e.target.value)}
                            placeholder="BTCUSDT,ETHUSDT"
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Timeframes
                          </label>
                          <input
                            type="text"
                            value={timeframes}
                            onChange={(e) => setTimeframes(e.target.value)}
                            placeholder="4h,1h"
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm"
                          />
                        </div>
                      </div>

                      {mode === "live" && (
                        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
                          <p className="text-xs text-amber-400 font-medium">
                            LIVE MODE: Real orders will be placed via Binance
                            API. Make sure your API keys are configured.
                          </p>
                        </div>
                      )}

                      <button
                        onClick={handleStart}
                        disabled={starting}
                        className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors"
                      >
                        {starting ? "Starting..." : "Start Bot"}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-3 text-sm">
                        <span className="bg-slate-700 px-3 py-1.5 rounded-lg">
                          Mode:{" "}
                          <span className="font-bold text-cyan-400">
                            {status?.mode?.toUpperCase()}
                          </span>
                        </span>
                        <span className="bg-slate-700 px-3 py-1.5 rounded-lg">
                          Symbols:{" "}
                          <span className="text-slate-200">
                            {status?.symbols?.join(", ")}
                          </span>
                        </span>
                        <span className="bg-slate-700 px-3 py-1.5 rounded-lg">
                          Timeframes:{" "}
                          <span className="text-slate-200">
                            {status?.timeframes?.join(", ")}
                          </span>
                        </span>
                      </div>

                      <button
                        onClick={handleStop}
                        disabled={stopping}
                        className="w-full sm:w-auto px-6 py-2.5 bg-red-600 hover:bg-red-500 disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors"
                      >
                        {stopping ? "Stopping..." : "Stop Bot"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Strategy Info */}
                <div className="bg-slate-800/50 rounded-xl border border-white/10 p-6">
                  <h2 className="text-lg font-bold mb-3">
                    Strategy: Elliott Wave + SMC
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <h3 className="text-cyan-400 font-medium mb-2">
                        Elliott Wave Parameters
                      </h3>
                      <ul className="space-y-1 text-slate-400">
                        <li>ZigZag: depth=12, dev=5%, backstep=3</li>
                        <li>W2 Max Retrace: 61.80%</li>
                        <li>W3 Min Extension: 161.80%</li>
                        <li>W4 Max Retrace: 38.20%</li>
                        <li>W5 vs W1: 100%</li>
                        <li>Fib Tolerance: 2.5%</li>
                        <li>ADX Min: 25</li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="text-cyan-400 font-medium mb-2">
                        SMC Parameters
                      </h3>
                      <ul className="space-y-1 text-slate-400">
                        <li>OB Lookback: 20 candles</li>
                        <li>FVG Min: 10 pip</li>
                        <li>CHOCH Confirm: 2 candles</li>
                        <li>BOS Min Swing: 30 pip</li>
                        <li>Premium Zone: 50% Fib</li>
                        <li>Liquidity Sweep Min: 50%</li>
                        <li>Mitigation Level: 50%</li>
                      </ul>
                    </div>
                  </div>
                  <div className="mt-4 bg-slate-700/50 rounded-lg p-3 text-xs text-slate-400">
                    Optimized via Grid Search + Bayesian Optimization. Best:
                    BTC/USDT 4H, 78.2% win rate, 2.8x R:R
                  </div>
                </div>
              </div>
            )}

            {/* ── Trades Tab ────────────────────────────────────── */}
            {tab === "trades" && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold">Trade History</h2>

                {trades.length === 0 ? (
                  <div className="bg-slate-800/50 rounded-xl border border-white/10 p-12 text-center">
                    <p className="text-slate-400">No trades yet</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Start the bot to begin trading
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-white/10 text-xs text-slate-500 uppercase tracking-wider">
                          <th className="px-4 py-3">Symbol</th>
                          <th className="px-4 py-3">Dir</th>
                          <th className="px-4 py-3">Setup</th>
                          <th className="px-4 py-3">Entry</th>
                          <th className="px-4 py-3">Exit</th>
                          <th className="px-4 py-3">PnL</th>
                          <th className="px-4 py-3">Conf</th>
                          <th className="px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trades.map((t) => (
                          <TradeRow key={t.trade_id} trade={t} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ── Scan Tab ──────────────────────────────────────── */}
            {tab === "scan" && (
              <div className="space-y-6">
                <div className="bg-slate-800/50 rounded-xl border border-white/10 p-6">
                  <h2 className="text-lg font-bold mb-4">
                    Scan for EW+SMC Setups
                  </h2>
                  <div className="flex flex-wrap gap-3 items-end">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Symbol
                      </label>
                      <select
                        value={scanSymbol}
                        onChange={(e) => setScanSymbol(e.target.value)}
                        className="bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm"
                      >
                        <option value="BTCUSDT">BTC/USDT</option>
                        <option value="ETHUSDT">ETH/USDT</option>
                        <option value="BNBUSDT">BNB/USDT</option>
                        <option value="SOLUSDT">SOL/USDT</option>
                        <option value="XRPUSDT">XRP/USDT</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Timeframe
                      </label>
                      <select
                        value={scanTimeframe}
                        onChange={(e) => setScanTimeframe(e.target.value)}
                        className="bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm"
                      >
                        <option value="15m">15 min</option>
                        <option value="1h">1 hour</option>
                        <option value="4h">4 hours</option>
                        <option value="1d">1 day</option>
                      </select>
                    </div>
                    <button
                      onClick={handleScan}
                      disabled={scanning}
                      className="px-6 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors"
                    >
                      {scanning ? "Scanning..." : "Scan Now"}
                    </button>
                  </div>
                </div>

                {scanResult && (
                  <div className="space-y-4">
                    {/* Monthly estimate */}
                    {scanResult.monthly_estimate && (
                      <div
                        className={`rounded-xl border p-4 ${
                          scanResult.monthly_estimate.meets_target
                            ? "bg-emerald-500/5 border-emerald-500/20"
                            : "bg-slate-800/50 border-white/10"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-slate-400">
                              Est. Monthly Return
                            </p>
                            <p
                              className={`text-2xl font-bold ${
                                scanResult.monthly_estimate.meets_target
                                  ? "text-emerald-400"
                                  : "text-slate-200"
                              }`}
                            >
                              {scanResult.monthly_estimate.estimated_monthly_return_pct.toFixed(
                                2,
                              )}
                              %
                            </p>
                          </div>
                          <div className="text-right text-xs text-slate-400">
                            <p>
                              Avg R:R:{" "}
                              {scanResult.monthly_estimate.avg_risk_reward?.toFixed(
                                1,
                              ) ?? "-"}
                              x
                            </p>
                            <p>
                              Avg Confidence:{" "}
                              {(
                                (scanResult.monthly_estimate.avg_confidence ??
                                  0) * 100
                              ).toFixed(0)}
                              %
                            </p>
                            <p>
                              Setups found: {scanResult.setup_count}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Setup cards */}
                    {scanResult.setups.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {scanResult.setups.map((s, i) => (
                          <SetupCard key={i} setup={s} />
                        ))}
                      </div>
                    ) : (
                      <div className="bg-slate-800/50 rounded-xl border border-white/10 p-12 text-center">
                        <p className="text-slate-400">
                          No setups found for {scanResult.symbol}{" "}
                          {scanResult.timeframe}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Try a different timeframe or wait for market
                          conditions to change
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
