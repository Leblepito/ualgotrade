"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Navbar } from "@/components/Navbar";
import { useUser } from "@/hooks/useUser";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { SignalFeed } from "@/components/SignalFeed";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { FundingRateBanner } from "@/components/FundingRateBanner";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import type { TradingSignal } from "@/types/swarm";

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
  is_testnet?: boolean;
  has_api_keys?: boolean;
  config?: BotConfig;
  wallet?: {
    balances: { asset: string; free: number; locked: number; total: number }[];
    positions: WalletPosition[];
    total_wallet_balance: number;
    available_balance: number;
    total_unrealized_pnl: number;
    total_notional: number;
    total_initial_margin: number;
    total_maint_margin: number;
    position_count: number;
  };
  pending_orders?: PendingOrderData[];
  pending_count?: number;
}

interface PendingOrderData {
  order_id: number;
  symbol: string;
  direction: string;
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  setup_type: string;
  confidence: number;
  score: number;
  timeframe: string;
  created_at: number;
  position_size_usdt: number;
}

interface BinanceBalance {
  configured: boolean;
  testnet: boolean;
  balances?: { asset: string; free: number; locked: number; total: number }[];
  error?: string;
}

interface WalletPosition {
  symbol: string;
  side: string;
  position_amt: number;
  entry_price: number;
  mark_price: number;
  unrealized_pnl: number;
  leverage: number;
  margin_type: string;
  liquidation_price: number;
  notional: number;
  roe_pct: number;
}

interface WalletData {
  configured: boolean;
  testnet: boolean;
  market_type: string;
  balances: { asset: string; free: number; locked: number; total: number }[];
  positions: WalletPosition[];
  total_wallet_balance: number;
  available_balance: number;
  total_unrealized_pnl: number;
  total_notional: number;
  total_initial_margin: number;
  total_maint_margin: number;
  position_count: number;
  error?: string;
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
  take_profit_2: number;
  take_profit_3: number;
  pnl_usdt: number;
  pnl_pct: number;
  confidence: number;
  score: number;
  status: string;
  entry_time: number;
  exit_time: number;
  quantity: number;
  position_size_usdt: number;
  reasoning: string[];
  sl_order_id: number;
  tp1_order_id: number;
  entries: {
    timeframe: string;
    entry_price: number;
    quantity: number;
    stop_loss: number;
    take_profit: number;
    sl_order_id: number;
    tp_order_id: number;
  }[];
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

async function fetchBalance(): Promise<BinanceBalance | null> {
  try {
    const res = await fetch("/api/bot?action=balance");
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchWallet(): Promise<WalletData | null> {
  try {
    const res = await fetch("/api/bot?action=wallet");
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function startBot(config: {
  portfolio_usdt: number;
  mode: string;
  symbols: string[];
  timeframes: string[];
  leverage: number;
  market_type: string;
  auto_quote_select: boolean;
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
  symbols: string[],
  timeframes: string[],
): Promise<ScanResult[]> {
  const results: ScanResult[] = [];
  const pairs = symbols.flatMap((s) => timeframes.map((tf) => ({ symbol: s, timeframe: tf })));
  // Scan in parallel (max 4 concurrent)
  const chunks: { symbol: string; timeframe: string }[][] = [];
  for (let i = 0; i < pairs.length; i += 4) chunks.push(pairs.slice(i, i + 4));
  for (const chunk of chunks) {
    const batch = await Promise.allSettled(
      chunk.map(async ({ symbol, timeframe }) => {
        const res = await fetch(`/api/bot?action=scan&symbol=${symbol}&timeframe=${timeframe}`);
        if (!res.ok) return null;
        return await res.json() as ScanResult;
      }),
    );
    for (const r of batch) {
      if (r.status === "fulfilled" && r.value) results.push(r.value);
    }
  }
  return results;
}

async function fetchConfig(): Promise<BotConfig | null> {
  try {
    const res = await fetch("/api/bot?action=config");
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function updateConfig(updates: Partial<BotConfig>): Promise<BotConfig | null> {
  try {
    const res = await fetch("/api/bot?action=config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.config || null;
  } catch {
    return null;
  }
}

interface BotConfig {
  mode: string;
  symbols: string[];
  timeframes: string[];
  scan_interval_seconds: number;
  min_confidence: number;
  min_risk_reward: number;
  max_risk_per_trade_pct: number;
  max_daily_trades: number;
  max_open_positions: number;
  max_drawdown_pct: number;
  cooldown_after_loss_seconds: number;
  monthly_target_pct: number;
  leverage: number;
  market_type: string;
  auto_quote_select: boolean;
  enabled_setups: string[];
  enabled_indicators: string[];
  confluence_mode: "AND" | "OR" | "THRESHOLD";
  min_confluence: number;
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
  const [expanded, setExpanded] = useState(false);
  const setupNames: Record<string, string> = {
    wave3_ob_entry: "Wave 3 + Order Block",
    wave5_reversal: "Wave 5 + OB Reversal",
    corrective_fvg: "Corrective + FVG",
    breaker_wave: "Breaker Block + Wave",
    external_sync: "External (Synced)",
  };
  const setupLabel = setupNames[trade.setup_type] || trade.setup_type.replace(/_/g, " ");
  const entryDate = new Date(trade.entry_time * 1000).toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const slPct = trade.entry_price > 0 ? Math.abs(trade.stop_loss - trade.entry_price) / trade.entry_price * 100 : 0;
  const tpPct = trade.entry_price > 0 ? Math.abs(trade.take_profit_1 - trade.entry_price) / trade.entry_price * 100 : 0;
  const rr = slPct > 0 ? (tpPct / slPct) : 0;

  return (
    <>
      <tr
        className="border-b border-white/5 hover:bg-white/[0.02] transition-colors cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <td className="px-3 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold">{trade.symbol.replace("USDT", "")}</span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${trade.direction === "LONG" ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
              {trade.direction}
            </span>
          </div>
          <div className="text-[9px] text-slate-500 mt-0.5">{entryDate}</div>
        </td>
        <td className="px-3 py-3">
          <div className="text-[10px] text-cyan-400 font-medium">{setupLabel}</div>
          <div className="text-[9px] text-slate-500">{(trade.confidence * 100).toFixed(0)}% conf · {rr.toFixed(1)}x R:R</div>
        </td>
        <td className="px-3 py-3 text-right">
          <div className="text-xs font-mono">${trade.entry_price.toLocaleString()}</div>
          <div className="text-[9px] text-slate-500">{trade.quantity} · ${trade.position_size_usdt?.toFixed(0) || "—"}</div>
        </td>
        <td className="px-3 py-3 text-right">
          <div className="text-[9px] text-red-400">SL ${trade.stop_loss.toLocaleString()} ({slPct.toFixed(1)}%)</div>
          <div className="text-[9px] text-emerald-400">TP ${trade.take_profit_1.toLocaleString()} ({tpPct.toFixed(1)}%)</div>
        </td>
        <td className={`px-3 py-3 text-right text-sm font-bold ${isWin ? "text-emerald-400" : "text-red-400"}`}>
          {trade.pnl_usdt !== 0 ? `${isWin ? "+" : ""}$${trade.pnl_usdt.toFixed(2)}` : "—"}
        </td>
        <td className="px-3 py-3 text-right">
          <span className={`text-[10px] px-2 py-0.5 rounded ${
            trade.status === "open" ? "bg-cyan-500/10 text-cyan-400" :
            trade.status === "stopped" ? "bg-red-500/10 text-red-400" :
            "bg-emerald-500/10 text-emerald-400"
          }`}>
            {trade.status}
          </span>
          <div className="text-[9px] text-slate-600 mt-0.5">{expanded ? "▲" : "▼"}</div>
        </td>
      </tr>

      {/* Expanded detail row */}
      {expanded && (
        <tr className="border-b border-white/5 bg-slate-900/50">
          <td colSpan={6} className="px-4 py-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Algorithm Reasoning */}
              <div>
                <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">Algorithm Analysis</div>
                <div className="space-y-1">
                  {trade.reasoning?.length > 0 ? trade.reasoning.map((r, i) => (
                    <div key={i} className="text-[11px] text-slate-300 flex items-start gap-1.5">
                      <span className="text-cyan-500 mt-0.5">›</span>
                      <span>{r}</span>
                    </div>
                  )) : (
                    <div className="text-[11px] text-slate-500">No reasoning data</div>
                  )}
                </div>
                <div className="mt-2 flex gap-2 flex-wrap">
                  <span className="text-[9px] bg-purple-500/10 text-purple-300 px-2 py-0.5 rounded">Score: {trade.score.toFixed(0)}</span>
                  <span className="text-[9px] bg-amber-500/10 text-amber-300 px-2 py-0.5 rounded">SL ID: {trade.sl_order_id || "—"}</span>
                  <span className="text-[9px] bg-amber-500/10 text-amber-300 px-2 py-0.5 rounded">TP ID: {trade.tp1_order_id || "—"}</span>
                </div>
              </div>

              {/* DCA Entries */}
              <div>
                <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">
                  Entries ({trade.entries?.length || 1})
                </div>
                {trade.entries?.length > 0 ? (
                  <div className="space-y-2">
                    {trade.entries.map((e, i) => (
                      <div key={i} className="bg-slate-800/50 rounded-lg p-2.5 border border-white/5">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-cyan-400">Entry #{i + 1} · {e.timeframe}</span>
                          <span className="text-[10px] text-slate-400">{e.quantity} coins</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[9px]">
                          <div>
                            <span className="text-slate-500">Entry:</span>
                            <span className="ml-1 text-slate-300 font-mono">${e.entry_price.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-red-400">SL:</span>
                            <span className="ml-1 font-mono">${e.stop_loss.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-emerald-400">TP:</span>
                            <span className="ml-1 font-mono">${e.take_profit.toLocaleString()}</span>
                          </div>
                        </div>
                        <div className="flex gap-2 mt-1">
                          {e.sl_order_id ? <span className="text-[8px] text-emerald-500">✓ SL #{e.sl_order_id}</span> : <span className="text-[8px] text-red-500">✗ No SL</span>}
                          {e.tp_order_id ? <span className="text-[8px] text-emerald-500">✓ TP #{e.tp_order_id}</span> : <span className="text-[8px] text-red-500">✗ No TP</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500">Single entry (legacy)</div>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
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
/*  Available Options                                                    */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/*  Main Dashboard                                                      */
/* ------------------------------------------------------------------ */

export default function BotDashboard() {
  const { user, isLoading: userLoading, isLoggedIn } = useUser();

  // ── Swarm Context (shared with /signals page) ──────────────────
  const { signals: wsSignals, rawSignals, wsStatus, killSwitch: wsKillSwitch, delayMs, isRealtime, planCode } = useSwarmContext();
  const [restSignals, setRestSignals] = useState<TradingSignal[]>([]);
  const signalPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Use WS signals when connected, REST fallback otherwise
  const isWsConnected = wsStatus === "connected";
  const swarmSignals = isWsConnected && wsSignals.length > 0 ? wsSignals : restSignals;

  // Fetch signals via REST (fallback)
  const fetchSwarmSignals = useCallback(async () => {
    try {
      const res = await fetch("/api/swarm?action=signals&limit=50");
      if (!res.ok) return;
      const data = await res.json();
      if (data.signals && Array.isArray(data.signals)) setRestSignals(data.signals);
    } catch { /* keep existing */ }
  }, []);

  useEffect(() => {
    fetchSwarmSignals();
    signalPollRef.current = setInterval(fetchSwarmSignals, isWsConnected ? 30_000 : 15_000);
    return () => { if (signalPollRef.current) clearInterval(signalPollRef.current); };
  }, [fetchSwarmSignals, isWsConnected]);

  // ── Bot State ──────────────────────────────────────────────────
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [balance, setBalance] = useState<BinanceBalance | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [tab, setTab] = useState<"dashboard" | "signals" | "trades" | "scan">("dashboard");

  // ── Binance Live Prices ────────────────────────────────────────
  const activeSymbols = useMemo(() => {
    const fromSignals = swarmSignals.map((s) => s.symbol);
    const fromBot = status?.symbols?.map((s) => s.endsWith("USDT") ? s : `${s}USDT`) ?? [];
    const fromPositions = status?.wallet?.positions?.map((p) => p.symbol) ?? [];
    return Array.from(new Set([...fromSignals, ...fromBot, ...fromPositions]));
  }, [swarmSignals, status]);
  const { tickers, status: binanceStatus } = useBinanceStream(activeSymbols);

  // Bot config form (pre-start)
  const [mode, setMode] = useState("live");
  const [portfolio, setPortfolio] = useState("0"); // Will be auto-filled from wallet
  const [symbols, setSymbols] = useState<string[]>([
    "BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "DOT", "MATIC",
    "LINK", "UNI", "ATOM", "LTC", "FIL", "APT", "ARB", "OP", "SUI", "NEAR",
  ]);
  const [timeframes, setTimeframes] = useState<string[]>(["4h", "1h", "15m"]);
  const [leverage, setLeverage] = useState("5");
  const [marketType, setMarketType] = useState("futures");
  const [autoQuoteSelect, setAutoQuoteSelect] = useState(true);

  // Scan form — multi-select (synced with Dashboard symbols/timeframes)
  const [scanSymbols, setScanSymbols] = useState<string[]>(["BTC", "ETH"]);
  const [scanTimeframes, setScanTimeframes] = useState<string[]>(["4h", "1h", "15m"]);
  // Trades + signals filter
  const [tradeFilter, setTradeFilter] = useState("");
  const [signalFilter, setSignalFilter] = useState<string>("all");

  // Settings panel (runtime config)
  const [showSettings, setShowSettings] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);
  const [liveConfig, setLiveConfig] = useState<BotConfig | null>(null);
  // Editable settings fields
  const [cfgSymbols, setCfgSymbols] = useState<string[]>([]);
  const [cfgTimeframes, setCfgTimeframes] = useState<string[]>([]);
  const [cfgScanInterval, setCfgScanInterval] = useState("300");
  const [cfgMinConfidence, setCfgMinConfidence] = useState("0.60");
  const [cfgMinRR, setCfgMinRR] = useState("1.8");
  const [cfgRiskPct, setCfgRiskPct] = useState("2.0");
  const [cfgMaxDaily, setCfgMaxDaily] = useState("8");
  const [cfgMaxPositions, setCfgMaxPositions] = useState("3");
  const [cfgMaxDrawdown, setCfgMaxDrawdown] = useState("5.0");
  const [cfgCooldown, setCfgCooldown] = useState("3600");
  const [cfgMonthlyTarget, setCfgMonthlyTarget] = useState("5.0");
  const [cfgLeverage, setCfgLeverage] = useState("1");
  const [cfgMarketType, setCfgMarketType] = useState("futures");
  const [cfgAutoQuoteSelect, setCfgAutoQuoteSelect] = useState(true);
  const [cfgEnabledSetups, setCfgEnabledSetups] = useState<string[]>([
    "wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave",
  ]);
  const [cfgEnabledIndicators, setCfgEnabledIndicators] = useState<string[]>([
    "elliott_wave", "smc", "rsi", "bollinger", "support_resistance",
  ]);
  const [cfgConfluenceMode, setCfgConfluenceMode] = useState<"AND" | "OR" | "THRESHOLD">("THRESHOLD");
  const [cfgMinConfluence, setCfgMinConfluence] = useState("2");

  const syncConfigToForm = useCallback((cfg: BotConfig) => {
    setCfgSymbols(cfg.symbols);
    setCfgTimeframes(cfg.timeframes);
    setCfgScanInterval(String(cfg.scan_interval_seconds));
    setCfgMinConfidence(String(cfg.min_confidence));
    setCfgMinRR(String(cfg.min_risk_reward));
    setCfgRiskPct(String(cfg.max_risk_per_trade_pct));
    setCfgMaxDaily(String(cfg.max_daily_trades));
    setCfgMaxPositions(String(cfg.max_open_positions));
    setCfgMaxDrawdown(String(cfg.max_drawdown_pct));
    setCfgCooldown(String(cfg.cooldown_after_loss_seconds));
    setCfgMonthlyTarget(String(cfg.monthly_target_pct));
    setCfgLeverage(String(cfg.leverage ?? 1));
    setCfgMarketType(cfg.market_type ?? "futures");
    setCfgAutoQuoteSelect(cfg.auto_quote_select ?? true);
    setCfgEnabledSetups(cfg.enabled_setups);
    setCfgEnabledIndicators(cfg.enabled_indicators);
    setCfgConfluenceMode(cfg.confluence_mode ?? "THRESHOLD");
    setCfgMinConfluence(String(cfg.min_confluence ?? 2));
  }, []);

  const refresh = useCallback(async () => {
    const [s, t, b, w] = await Promise.all([fetchBotStatus(), fetchTrades(), fetchBalance(), fetchWallet()]);
    setStatus(s);
    setTrades(t);
    setBalance(b);
    setWallet(w);
    // Auto-fill portfolio from wallet balance (Binance demo)
    if (w?.total_wallet_balance && (portfolio === "0" || portfolio === "")) {
      setPortfolio(String(Math.floor(w.total_wallet_balance)));
    }
    // Auto-fill leverage from wallet positions
    if (w?.positions?.length > 0 && leverage === "1") {
      const pos = w.positions[0];
      if (pos.leverage > 1) setLeverage(String(pos.leverage));
    }
    // Sync config from status if bot is running and we don't have it yet
    if (s?.is_running && s.config && !liveConfig) {
      setLiveConfig(s.config as unknown as BotConfig);
      syncConfigToForm(s.config as unknown as BotConfig);
    }
    setLoading(false);
  }, [liveConfig, syncConfigToForm, portfolio, leverage]);

  useEffect(() => {
    refresh();
    const iv = setInterval(refresh, 10_000);
    return () => clearInterval(iv);
  }, [refresh]);

  const handleStart = async () => {
    setStarting(true);
    // Use wallet balance if available, fallback to form value
    const walletBalance = wallet?.total_wallet_balance || parseFloat(portfolio) || 5000;
    const ok = await startBot({
      portfolio_usdt: walletBalance,
      mode,
      symbols,
      timeframes,
      leverage: parseInt(leverage) || 5,
      market_type: marketType,
      auto_quote_select: autoQuoteSelect,
      min_confidence: 0.45,
      min_risk_reward: 1.0,
      max_open_positions: 20,
      max_daily_trades: 999,
      scan_interval_seconds: 60,
      confluence_mode: "OR",
      min_confluence: 1,
      max_drawdown_pct: 100,
      cooldown_after_loss_seconds: 0,
      monthly_target_pct: 0,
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
    setScanResult([]);
    const fullSymbols = scanSymbols.map((s) => s.endsWith("USDT") ? s : `${s}USDT`);
    const results = await scanSetups(fullSymbols, scanTimeframes);
    setScanResult(results);
    setScanning(false);
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setConfigSaved(false);
    const updates: Partial<BotConfig> = {
      symbols: cfgSymbols,
      timeframes: cfgTimeframes,
      scan_interval_seconds: parseInt(cfgScanInterval) || 300,
      min_confidence: parseFloat(cfgMinConfidence) || 0.6,
      min_risk_reward: parseFloat(cfgMinRR) || 1.8,
      max_risk_per_trade_pct: parseFloat(cfgRiskPct) || 2.0,
      max_daily_trades: parseInt(cfgMaxDaily) || 8,
      max_open_positions: parseInt(cfgMaxPositions) || 3,
      max_drawdown_pct: parseFloat(cfgMaxDrawdown) || 5.0,
      cooldown_after_loss_seconds: parseInt(cfgCooldown) || 3600,
      monthly_target_pct: parseFloat(cfgMonthlyTarget) || 5.0,
      leverage: parseInt(cfgLeverage) || 1,
      market_type: cfgMarketType,
      auto_quote_select: cfgAutoQuoteSelect,
      enabled_setups: cfgEnabledSetups,
      enabled_indicators: cfgEnabledIndicators,
      confluence_mode: cfgConfluenceMode,
      min_confluence: parseInt(cfgMinConfluence) || 2,
    };
    const result = await updateConfig(updates);
    if (result) {
      setLiveConfig(result);
      setConfigSaved(true);
      setTimeout(() => setConfigSaved(false), 3000);
    }
    setSavingConfig(false);
  };

  const toggleSetup = (setup: string) => {
    setCfgEnabledSetups((prev: string[]) =>
      prev.includes(setup) ? prev.filter((s: string) => s !== setup) : [...prev, setup],
    );
  };

  const toggleIndicator = (ind: string) => {
    setCfgEnabledIndicators((prev: string[]) =>
      prev.includes(ind) ? prev.filter((i: string) => i !== ind) : [...prev, ind],
    );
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
              {status?.is_testnet && (
                <span className="text-xs font-medium bg-amber-500/10 text-amber-400 px-2.5 py-1 rounded-full border border-amber-500/20">
                  TESTNET
                </span>
              )}
              {(status?.pending_count ?? 0) > 0 && (
                <span className="text-xs font-medium bg-amber-500/10 text-amber-400 px-2.5 py-1 rounded-full border border-amber-500/20">
                  {status?.pending_count} PENDING
                </span>
              )}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Elliott Wave + Smart Money Concepts algorithmic trading
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex gap-2 flex-wrap">
              {(["dashboard", "signals", "trades", "scan"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 ${
                    tab === t
                      ? "bg-cyan-600 text-white"
                      : "bg-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {t === "signals" ? "Signals" : t.charAt(0).toUpperCase() + t.slice(1)}
                  {t === "signals" && swarmSignals.length > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${tab === t ? "bg-white/20" : "bg-cyan-500/20 text-cyan-400"}`}>
                      {swarmSignals.length}
                    </span>
                  )}
                  {t === "trades" && trades.length > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${tab === t ? "bg-white/20" : "bg-white/10"}`}>
                      {trades.length}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <WSStatusIndicator status={wsStatus} />
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-white/5 bg-white/[0.02]">
                <span className={`h-1.5 w-1.5 rounded-full ${binanceStatus === "connected" ? "bg-emerald-400 animate-pulse" : binanceStatus === "connecting" ? "bg-amber-400 animate-pulse" : "bg-slate-500"}`} />
                <span className="text-[10px] text-slate-400 font-medium">
                  {binanceStatus === "connected" ? "Binance Live" : binanceStatus === "connecting" ? "Connecting..." : "Offline"}
                </span>
              </div>
            </div>
          </div>

          {/* Live Ticker Bar */}
          <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={activeSymbols} />

          {/* Funding Rate Banner */}
          <FundingRateBanner />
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

                {/* Binance Wallet Overview */}
                {wallet?.configured && !wallet.error && (
                  <div className={`rounded-xl border p-4 space-y-4 ${wallet.testnet ? "bg-amber-500/5 border-amber-500/20" : "bg-slate-800/50 border-white/10"}`}>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold flex items-center gap-2">
                        Binance {wallet.testnet ? "Testnet" : "Live"} Wallet
                        {wallet.testnet && (
                          <span className="text-[10px] font-medium bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded">DEMO</span>
                        )}
                        <span className="text-[10px] font-medium bg-slate-600/50 text-slate-300 px-1.5 py-0.5 rounded">
                          {wallet.market_type === "futures" ? "USD-M Futures" : "Spot"}
                        </span>
                      </h2>
                    </div>

                    {/* Wallet Summary Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="bg-slate-700/30 rounded-lg px-3 py-2">
                        <p className="text-[10px] text-slate-500 uppercase">Total Balance</p>
                        <p className="text-lg font-bold text-white">${wallet.total_wallet_balance.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                      </div>
                      <div className="bg-slate-700/30 rounded-lg px-3 py-2">
                        <p className="text-[10px] text-slate-500 uppercase">Available</p>
                        <p className="text-lg font-bold text-cyan-400">${wallet.available_balance.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                      </div>
                      <div className="bg-slate-700/30 rounded-lg px-3 py-2">
                        <p className="text-[10px] text-slate-500 uppercase">Unrealized PnL</p>
                        <p className={`text-lg font-bold ${wallet.total_unrealized_pnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                          {wallet.total_unrealized_pnl >= 0 ? "+" : ""}${wallet.total_unrealized_pnl.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </p>
                      </div>
                      <div className="bg-slate-700/30 rounded-lg px-3 py-2">
                        <p className="text-[10px] text-slate-500 uppercase">Margin Used</p>
                        <p className="text-lg font-bold text-amber-400">${wallet.total_initial_margin.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                        {wallet.total_maint_margin > 0 && (
                          <p className="text-[10px] text-slate-500">Maint: ${wallet.total_maint_margin.toFixed(2)}</p>
                        )}
                      </div>
                    </div>

                    {/* Asset Balances */}
                    {wallet.balances && wallet.balances.length > 0 && (
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-2">Asset Balances</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {wallet.balances.slice(0, 8).map((b) => (
                            <div key={b.asset} className="bg-slate-700/30 rounded-lg px-3 py-2">
                              <p className="text-xs text-slate-400">{b.asset}</p>
                              <p className="text-sm font-bold text-white">{b.total.toLocaleString(undefined, { maximumFractionDigits: 4 })}</p>
                              {b.locked > 0 && <p className="text-[10px] text-slate-500">Locked: {b.locked.toLocaleString()}</p>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Open Positions */}
                    {wallet.positions && wallet.positions.length > 0 && (
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-2">Open Positions ({wallet.position_count})</p>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left">
                            <thead>
                              <tr className="border-b border-white/10 text-[10px] text-slate-500 uppercase tracking-wider">
                                <th className="px-3 py-2">Symbol</th>
                                <th className="px-3 py-2">Side</th>
                                <th className="px-3 py-2">Size</th>
                                <th className="px-3 py-2">Entry</th>
                                <th className="px-3 py-2">Mark</th>
                                <th className="px-3 py-2">PnL</th>
                                <th className="px-3 py-2">ROE%</th>
                                <th className="px-3 py-2">Lev</th>
                                <th className="px-3 py-2">Liq. Price</th>
                              </tr>
                            </thead>
                            <tbody>
                              {wallet.positions.map((p) => (
                                <tr key={p.symbol + p.side} className="border-b border-white/5 hover:bg-white/[0.02]">
                                  <td className="px-3 py-2 text-sm font-medium">{p.symbol}</td>
                                  <td className="px-3 py-2">
                                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${p.side === "LONG" ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                                      {p.side}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 text-sm">{p.position_amt}</td>
                                  <td className="px-3 py-2 text-sm">${p.entry_price.toLocaleString()}</td>
                                  <td className="px-3 py-2 text-sm">${p.mark_price.toLocaleString()}</td>
                                  <td className={`px-3 py-2 text-sm font-bold ${p.unrealized_pnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                                    {p.unrealized_pnl >= 0 ? "+" : ""}${p.unrealized_pnl.toFixed(2)}
                                  </td>
                                  <td className={`px-3 py-2 text-sm font-bold ${p.roe_pct >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                                    {p.roe_pct >= 0 ? "+" : ""}{p.roe_pct.toFixed(2)}%
                                  </td>
                                  <td className="px-3 py-2 text-sm text-amber-400">{p.leverage}x</td>
                                  <td className="px-3 py-2 text-sm text-red-300">${p.liquidation_price.toLocaleString()}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {wallet.positions && wallet.positions.length === 0 && (
                      <p className="text-xs text-slate-500 text-center py-2">No open positions</p>
                    )}
                  </div>
                )}

                {/* Wallet from bot status (real-time cache) */}
                {status?.wallet && status.wallet.positions && status.wallet.positions.length > 0 && !wallet?.positions?.length && (
                  <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
                    <p className="text-xs text-cyan-400 font-medium mb-2">Live Positions (from bot)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {status.wallet.positions.map((p: WalletPosition) => (
                        <div key={p.symbol + p.side} className="bg-slate-700/30 rounded-lg px-3 py-2 flex items-center justify-between">
                          <div>
                            <span className="text-sm font-medium">{p.symbol}</span>
                            <span className={`ml-2 text-xs font-bold ${p.side === "LONG" ? "text-emerald-400" : "text-red-400"}`}>{p.side}</span>
                            <span className="ml-2 text-xs text-slate-400">{p.leverage}x</span>
                          </div>
                          <span className={`text-sm font-bold ${p.unrealized_pnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                            {p.unrealized_pnl >= 0 ? "+" : ""}${p.unrealized_pnl.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {balance && !balance.configured && !wallet?.configured && (
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                    <p className="text-xs text-amber-400 font-medium">
                      Binance API keys not configured. Set U2ALGO_BINANCE_TRADE_API_KEY and U2ALGO_BINANCE_TRADE_API_SECRET environment variables for live/testnet trading.
                    </p>
                  </div>
                )}

                {/* Pending Orders */}
                {status?.pending_orders && status.pending_orders.length > 0 && (
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-amber-400">Pending Orders</h2>
                      <span className="text-[10px] font-medium bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded">
                        {status.pending_orders.length}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-amber-500/10 text-[10px] text-amber-400/60 uppercase tracking-wider">
                            <th className="px-3 py-2">Symbol</th>
                            <th className="px-3 py-2">Dir</th>
                            <th className="px-3 py-2">Entry</th>
                            <th className="px-3 py-2">SL</th>
                            <th className="px-3 py-2">TP1</th>
                            <th className="px-3 py-2">Setup</th>
                            <th className="px-3 py-2">Score</th>
                            <th className="px-3 py-2">TF</th>
                            <th className="px-3 py-2">Size</th>
                            <th className="px-3 py-2">Age</th>
                          </tr>
                        </thead>
                        <tbody>
                          {status.pending_orders.map((p) => (
                            <tr key={p.order_id} className="border-b border-white/5 hover:bg-white/[0.02]">
                              <td className="px-3 py-2 text-sm font-medium">{p.symbol}</td>
                              <td className="px-3 py-2">
                                <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${p.direction === "LONG" ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                                  {p.direction}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-sm text-amber-300">${p.entry_price.toLocaleString()}</td>
                              <td className="px-3 py-2 text-sm text-red-400">${p.stop_loss.toLocaleString()}</td>
                              <td className="px-3 py-2 text-sm text-emerald-400">${p.take_profit_1.toLocaleString()}</td>
                              <td className="px-3 py-2 text-xs text-slate-400">{p.setup_type.replace(/_/g, " ")}</td>
                              <td className="px-3 py-2 text-sm font-bold text-cyan-400">{p.score.toFixed(0)}</td>
                              <td className="px-3 py-2 text-xs text-slate-400">{p.timeframe}</td>
                              <td className="px-3 py-2 text-sm">${p.position_size_usdt.toLocaleString()}</td>
                              <td className="px-3 py-2 text-xs text-slate-500">
                                {p.created_at > 0 ? `${Math.floor((Date.now() / 1000 - p.created_at) / 60)}m` : "-"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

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

                {/* Bot Control & Settings Panel */}
                <div className="bg-slate-800/50 rounded-xl border border-white/10 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold">Bot Control</h2>
                    {isRunning && (
                      <button
                        onClick={() => setShowSettings(!showSettings)}
                        className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
                      >
                        {showSettings ? "Hide Settings" : "Settings"}
                      </button>
                    )}
                  </div>

                  {!isRunning ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">Mode</label>
                          <select value={mode} onChange={(e) => setMode(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm">
                            <option value="paper">Paper Trading</option>
                            <option value="live">Live Trading</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Portfolio (USDT) 
                            <span className="text-emerald-400 ml-1 text-[9px]">● Binance {wallet ? "Live" : "..."}</span>
                          </label>
                          <div className="relative">
                            <input 
                              type="number" 
                              value={portfolio} 
                              readOnly
                              className="w-full bg-slate-700/50 border border-emerald-500/20 rounded-lg px-3 py-2 text-sm text-emerald-300 cursor-not-allowed" 
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] text-slate-500">
                              auto
                            </span>
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs text-slate-400 mb-2">Symbols</label>
                          <div className="flex flex-wrap gap-2">
                            {AVAILABLE_SYMBOLS.map((s) => (
                              <button key={s} type="button" onClick={() => setSymbols(toggleItem(symbols, s))}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${symbols.includes(s) ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300" : "bg-slate-700/50 border-white/10 text-slate-400 hover:border-white/20"}`}
                              >{s}</button>
                            ))}
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs text-slate-400 mb-2">Timeframes</label>
                          <div className="flex flex-wrap gap-2">
                            {AVAILABLE_TIMEFRAMES.map((tf) => (
                              <button key={tf.value} type="button" onClick={() => setTimeframes(toggleItem(timeframes, tf.value))}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${timeframes.includes(tf.value) ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300" : "bg-slate-700/50 border-white/10 text-slate-400 hover:border-white/20"}`}
                              >{tf.label}</button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">Market Type</label>
                          <select value={marketType} onChange={(e) => setMarketType(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm">
                            <option value="futures">USD-M Futures</option>
                            <option value="spot">Spot</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Leverage ({leverage}x)
                          </label>
                          <input
                            type="range"
                            min="1"
                            max={marketType === "futures" ? "125" : "1"}
                            step="1"
                            value={leverage}
                            onChange={(e) => setLeverage(e.target.value)}
                            disabled={marketType === "spot"}
                            className="w-full accent-cyan-500"
                          />
                          <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                            <span>1x</span>
                            {marketType === "futures" && (
                              <>
                                <span>5x</span>
                                <span>10x</span>
                                <span>20x</span>
                                <span>50x</span>
                                <span>125x</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Auto Quote Selection */}
                      <div className="flex items-center justify-between rounded-lg bg-slate-700/50 border border-white/5 px-4 py-3">
                        <div>
                          <p className="text-sm font-medium">Auto Quote Selection</p>
                          <p className="text-xs text-slate-400 mt-0.5">Automatically pick USDT or USDC pair based on 24h volume</p>
                        </div>
                        <button
                          type="button"
                          title="Toggle auto quote selection"
                          onClick={() => setAutoQuoteSelect(!autoQuoteSelect)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${autoQuoteSelect ? "bg-cyan-600" : "bg-slate-600"}`}
                        >
                          <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${autoQuoteSelect ? "translate-x-6" : "translate-x-1"}`} />
                        </button>
                      </div>

                      {/* Setup Types */}
                      <div>
                        <label className="block text-xs text-slate-400 mb-2">Setup Types</label>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { id: "wave3_ob_entry", label: "Wave 3 OB Entry" },
                            { id: "wave5_reversal", label: "Wave 5 Reversal" },
                            { id: "corrective_fvg", label: "Corrective FVG" },
                            { id: "breaker_wave", label: "Breaker Wave" },
                          ].map((s) => (
                            <button key={s.id} onClick={() => toggleSetup(s.id)} className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${cfgEnabledSetups.includes(s.id) ? "bg-cyan-600/20 border-cyan-500/30 text-cyan-400" : "bg-slate-700/50 border-white/5 text-slate-500"}`}>
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Indicators */}
                      <div>
                        <label className="block text-xs text-slate-400 mb-2">Indicators</label>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { id: "elliott_wave", label: "Elliott Wave" },
                            { id: "smc", label: "Smart Money (SMC)" },
                            { id: "rsi", label: "RSI" },
                            { id: "bollinger", label: "Bollinger Bands" },
                            { id: "support_resistance", label: "Support/Resistance" },
                          ].map((ind) => (
                            <button key={ind.id} onClick={() => toggleIndicator(ind.id)} className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${cfgEnabledIndicators.includes(ind.id) ? "bg-emerald-600/20 border-emerald-500/30 text-emerald-400" : "bg-slate-700/50 border-white/5 text-slate-500"}`}>
                              {ind.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Confluence Mode — pre-start */}
                      <div className="rounded-xl border border-purple-500/10 bg-purple-500/5 p-4 space-y-3">
                        <label className="block text-xs font-semibold text-purple-300">Confluence Mode</label>
                        <div className="grid grid-cols-3 gap-2">
                          {(["AND", "OR", "THRESHOLD"] as const).map((mode) => (
                            <button key={mode} type="button"
                              onClick={() => setCfgConfluenceMode(mode)}
                              className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                                cfgConfluenceMode === mode
                                  ? "bg-purple-500/20 border-purple-500/50 text-purple-400 border"
                                  : "bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10"
                              }`}>
                              {mode}
                            </button>
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-500">
                          {cfgConfluenceMode === "AND" && "Tüm aktif indikatörler onay vermeli — yüksek kalite, az sinyal"}
                          {cfgConfluenceMode === "OR" && "Tek bir indikatör yeterli — çok sinyal üretir"}
                          {cfgConfluenceMode === "THRESHOLD" && `En az ${cfgMinConfluence} indikatör onay vermeli`}
                        </p>
                        {cfgConfluenceMode === "THRESHOLD" && (
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-1">Min. Onay Sayısı</label>
                            <div className="flex items-center gap-2">
                              <input type="range" min="1" max={cfgEnabledIndicators.length || 5} step="1"
                                value={cfgMinConfluence}
                                onChange={(e) => setCfgMinConfluence(e.target.value)}
                                className="flex-1 accent-purple-500" />
                              <span className="text-sm font-bold text-purple-400 w-8 text-center">{cfgMinConfluence}</span>
                              <span className="text-[10px] text-slate-600">/ {cfgEnabledIndicators.length}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {mode === "live" && (
                        <div className={`border rounded-lg p-3 ${balance?.testnet ? "bg-amber-500/10 border-amber-500/20" : "bg-red-500/10 border-red-500/20"}`}>
                          <p className={`text-xs font-medium ${balance?.testnet ? "text-amber-400" : "text-red-400"}`}>
                            {balance?.testnet
                              ? "TESTNET MODE: Orders will be placed on Binance Testnet (demo account). No real money involved."
                              : "LIVE MODE: Real orders will be placed via Binance API. Make sure your API keys are configured."}
                          </p>
                          {!balance?.configured && (
                            <p className="text-xs text-red-300 mt-1">API keys not configured — bot will fall back to paper trading.</p>
                          )}
                        </div>
                      )}

                      <button onClick={handleStart} disabled={starting} className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors">
                        {starting ? "Starting..." : "Start Bot"}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-3 text-sm">
                        <span className="bg-slate-700 px-3 py-1.5 rounded-lg">
                          Mode: <span className="font-bold text-cyan-400">{status?.mode?.toUpperCase()}</span>
                        </span>
                        <span className="bg-slate-700 px-3 py-1.5 rounded-lg">
                          Symbols: <span className="text-slate-200">{status?.symbols?.join(", ")}</span>
                        </span>
                        <span className="bg-slate-700 px-3 py-1.5 rounded-lg">
                          Timeframes: <span className="text-slate-200">{status?.timeframes?.join(", ")}</span>
                        </span>
                        {status?.config?.market_type && (
                          <span className="bg-slate-700 px-3 py-1.5 rounded-lg">
                            Market: <span className="text-slate-200">{status.config.market_type === "futures" ? "USD-M Futures" : "Spot"}</span>
                          </span>
                        )}
                        {(status?.config?.leverage ?? 1) > 1 && (
                          <span className="bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-lg text-amber-400 font-bold">
                            {status?.config?.leverage}x Leverage
                          </span>
                        )}
                        {status?.config?.auto_quote_select && (
                          <span className="bg-purple-500/10 border border-purple-500/20 px-3 py-1.5 rounded-lg text-purple-400 text-xs font-medium">
                            Auto USDT/USDC
                          </span>
                        )}
                      </div>

                      {/* Expandable Settings Panel (while running) */}
                      {showSettings && (
                        <div className="bg-slate-900/50 rounded-xl border border-cyan-500/10 p-5 space-y-4">
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-cyan-400">Live Settings (Hot Reload)</h3>
                            {configSaved && <span className="text-xs text-emerald-400 font-medium">Saved!</span>}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="sm:col-span-2">
                              <label className="block text-xs text-slate-400 mb-2">Symbols</label>
                              <div className="flex flex-wrap gap-2">
                                {AVAILABLE_SYMBOLS.map((s) => (
                                  <button key={s} type="button" onClick={() => setCfgSymbols(toggleItem(cfgSymbols, s))}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${cfgSymbols.includes(s) ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300" : "bg-slate-700/50 border-white/10 text-slate-400 hover:border-white/20"}`}
                                  >{s}</button>
                                ))}
                              </div>
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-xs text-slate-400 mb-2">Timeframes</label>
                              <div className="flex flex-wrap gap-2">
                                {AVAILABLE_TIMEFRAMES.map((tf) => (
                                  <button key={tf.value} type="button" onClick={() => setCfgTimeframes(toggleItem(cfgTimeframes, tf.value))}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${cfgTimeframes.includes(tf.value) ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300" : "bg-slate-700/50 border-white/10 text-slate-400 hover:border-white/20"}`}
                                  >{tf.label}</button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Market Type</label>
                              <select title="Market Type" value={cfgMarketType} onChange={(e) => setCfgMarketType(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm">
                                <option value="futures">USD-M Futures</option>
                                <option value="spot">Spot</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Leverage ({cfgLeverage}x)</label>
                              <input type="range" min="1" max={cfgMarketType === "futures" ? "125" : "1"} step="1" value={cfgLeverage} onChange={(e) => setCfgLeverage(e.target.value)} disabled={cfgMarketType === "spot"} className="w-full accent-cyan-500" />
                              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                                <span>1x</span>
                                {cfgMarketType === "futures" && (<><span>5x</span><span>10x</span><span>20x</span><span>50x</span><span>125x</span></>)}
                              </div>
                            </div>
                          </div>

                          {/* Auto Quote Selection */}
                          <div className="flex items-center justify-between rounded-lg bg-slate-700/50 border border-white/5 px-4 py-3">
                            <div>
                              <p className="text-sm font-medium">Auto Quote Selection</p>
                              <p className="text-xs text-slate-400 mt-0.5">Pick USDT or USDC pair by 24h volume</p>
                            </div>
                            <button
                              type="button"
                              title="Toggle auto quote selection"
                              onClick={() => setCfgAutoQuoteSelect(!cfgAutoQuoteSelect)}
                              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${cfgAutoQuoteSelect ? "bg-cyan-600" : "bg-slate-600"}`}
                            >
                              <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${cfgAutoQuoteSelect ? "translate-x-6" : "translate-x-1"}`} />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Min Confidence</label>
                              <input type="number" step="0.05" min="0" max="1" value={cfgMinConfidence} onChange={(e) => setCfgMinConfidence(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Min R:R</label>
                              <input type="number" step="0.1" min="0.5" value={cfgMinRR} onChange={(e) => setCfgMinRR(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Risk %/Trade</label>
                              <input type="number" step="0.5" min="0.1" max="10" value={cfgRiskPct} onChange={(e) => setCfgRiskPct(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Scan Interval (s)</label>
                              <input type="number" step="60" min="60" value={cfgScanInterval} onChange={(e) => setCfgScanInterval(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Max Daily Trades</label>
                              <input type="number" min="1" max="50" value={cfgMaxDaily} onChange={(e) => setCfgMaxDaily(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Max Positions</label>
                              <input type="number" min="1" max="20" value={cfgMaxPositions} onChange={(e) => setCfgMaxPositions(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Max Drawdown %</label>
                              <input type="number" step="0.5" min="1" max="50" value={cfgMaxDrawdown} onChange={(e) => setCfgMaxDrawdown(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-400 mb-1">Monthly Target %</label>
                              <input type="number" step="0.5" min="1" max="100" value={cfgMonthlyTarget} onChange={(e) => setCfgMonthlyTarget(e.target.value)} className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-sm" />
                            </div>
                          </div>

                          {/* Setup Types */}
                          <div>
                            <label className="block text-xs text-slate-400 mb-2">Active Setup Types</label>
                            <div className="flex flex-wrap gap-2">
                              {[
                                { id: "wave3_ob_entry", label: "Wave 3 OB Entry" },
                                { id: "wave5_reversal", label: "Wave 5 Reversal" },
                                { id: "corrective_fvg", label: "Corrective FVG" },
                                { id: "breaker_wave", label: "Breaker Wave" },
                              ].map((s) => (
                                <button key={s.id} onClick={() => toggleSetup(s.id)} className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${cfgEnabledSetups.includes(s.id) ? "bg-cyan-600/20 border-cyan-500/30 text-cyan-400" : "bg-slate-700/50 border-white/5 text-slate-500"}`}>
                                  {s.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Indicators */}
                          <div>
                            <label className="block text-xs text-slate-400 mb-2">Active Indicators</label>
                            <div className="flex flex-wrap gap-2">
                              {[
                                { id: "elliott_wave", label: "Elliott Wave" },
                                { id: "smc", label: "Smart Money (SMC)" },
                                { id: "rsi", label: "RSI" },
                                { id: "bollinger", label: "Bollinger Bands" },
                                { id: "support_resistance", label: "Support/Resistance" },
                              ].map((ind) => (
                                <button key={ind.id} onClick={() => toggleIndicator(ind.id)} className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${cfgEnabledIndicators.includes(ind.id) ? "bg-emerald-600/20 border-emerald-500/30 text-emerald-400" : "bg-slate-700/50 border-white/5 text-slate-500"}`}>
                                  {ind.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Confluence Mode — how setups & indicators combine */}
                          <div className="rounded-xl border border-purple-500/10 bg-purple-500/5 p-4 space-y-3">
                            <label className="block text-xs font-semibold text-purple-300">Confluence Mode</label>
                            <div className="grid grid-cols-3 gap-2">
                              {(["AND", "OR", "THRESHOLD"] as const).map((mode) => (
                                <button key={mode} type="button"
                                  onClick={() => setCfgConfluenceMode(mode)}
                                  className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                                    cfgConfluenceMode === mode
                                      ? "bg-purple-500/20 border-purple-500/50 text-purple-400 border"
                                      : "bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10"
                                  }`}>
                                  {mode}
                                </button>
                              ))}
                            </div>
                            <p className="text-[10px] text-slate-500">
                              {cfgConfluenceMode === "AND" && "Tüm aktif indikatörler aynı yöne onay vermeli — en katı filtre, çok az sinyal üretir ama yüksek kalite."}
                              {cfgConfluenceMode === "OR" && "Herhangi bir indikatör sinyal üretirse yeterli — en geniş filtre, çok sinyal üretir."}
                              {cfgConfluenceMode === "THRESHOLD" && `En az ${cfgMinConfluence} indikatör aynı yönde onay vermeli — dengeli filtre.`}
                            </p>
                            {cfgConfluenceMode === "THRESHOLD" && (
                              <div>
                                <label className="block text-[10px] text-slate-500 mb-1">Min. Onay Sayısı</label>
                                <div className="flex items-center gap-2">
                                  <input type="range" min="1" max={cfgEnabledIndicators.length || 5} step="1"
                                    value={cfgMinConfluence}
                                    onChange={(e) => setCfgMinConfluence(e.target.value)}
                                    className="flex-1 accent-purple-500" />
                                  <span className="text-sm font-bold text-purple-400 w-8 text-center">{cfgMinConfluence}</span>
                                  <span className="text-[10px] text-slate-600">/ {cfgEnabledIndicators.length}</span>
                                </div>
                              </div>
                            )}
                          </div>

                          <button onClick={handleSaveConfig} disabled={savingConfig} className="px-6 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors text-sm">
                            {savingConfig ? "Saving..." : "Apply Settings"}
                          </button>
                        </div>
                      )}

                      <button onClick={handleStop} disabled={stopping} className="w-full sm:w-auto px-6 py-2.5 bg-red-600 hover:bg-red-500 disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors">
                        {stopping ? "Stopping..." : "Stop Bot"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── Signals Tab (integrated from /signals) ──────── */}
            {tab === "signals" && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">AI Signals</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {swarmSignals.length} signals from orchestrator
                      {!isRealtime && (
                        <span className="text-amber-400 ml-2">
                          ({delayMs >= 3600000 ? "1h" : `${Math.round(delayMs / 60000)}m`} delay — <a href="/pricing" className="underline hover:text-amber-300">upgrade</a>)
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isRunning && (
                      <span className="flex items-center gap-1.5 text-[10px] font-medium bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded-full border border-emerald-500/20">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Bot auto-trading
                      </span>
                    )}
                  </div>
                </div>

                {/* Signal status filter */}
                <div className="flex flex-wrap gap-2">
                  {(["all", "approved", "rejected", "pending", "executed"] as const).map((f) => {
                    const cnt = f === "all" ? swarmSignals.length : swarmSignals.filter((s) => s.status === f).length;
                    return (
                      <button key={f} onClick={() => setSignalFilter(f)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 ${signalFilter === f ? "bg-cyan-600 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}>
                        {f.charAt(0).toUpperCase() + f.slice(1)}
                        {cnt > 0 && <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${signalFilter === f ? "bg-white/20" : "bg-white/5"}`}>{cnt}</span>}
                      </button>
                    );
                  })}
                </div>

                {/* Active positions & pending orders summary */}
                {isRunning && (status?.active_trades ?? 0) + (status?.pending_count ?? 0) > 0 && (
                  <div className="rounded-xl border border-cyan-500/10 bg-cyan-500/5 p-3">
                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-cyan-400 font-medium">Active: {status?.active_trades ?? 0}</span>
                      {(status?.pending_count ?? 0) > 0 && (
                        <span className="text-amber-400 font-medium">Pending: {status?.pending_count}</span>
                      )}
                      <span className="text-slate-400">P&L: <span className={`font-bold ${(status?.total_pnl ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"}`}>${(status?.total_pnl ?? 0).toFixed(2)}</span></span>
                      <span className="text-slate-400">Win: {status?.win_rate?.toFixed(0) ?? 0}%</span>
                    </div>
                    {/* Pending orders detail */}
                    {(status?.pending_orders?.length ?? 0) > 0 && (
                      <div className="mt-2 space-y-1">
                        {status!.pending_orders!.map((p) => (
                          <div key={p.order_id} className="flex items-center gap-2 text-[11px]">
                            <span className={`font-bold ${p.direction === "LONG" ? "text-emerald-400" : "text-red-400"}`}>{p.direction}</span>
                            <span className="text-white font-medium">{p.symbol}</span>
                            <span className="text-slate-500">@ ${p.entry_price.toLocaleString()}</span>
                            <span className="text-slate-500">{p.setup_type.replace(/_/g, " ")}</span>
                            <span className="text-amber-400/70">⏳ pending fill</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Signal feed (shared component with /signals page) */}
                <SignalFeed
                  signals={signalFilter === "all" ? swarmSignals : swarmSignals.filter((s) => s.status === signalFilter)}
                  livePrices={tickers}
                />
              </div>
            )}

            {/* ── Trades Tab ────────────────────────────────────── */}
            {tab === "trades" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">Trade History</h2>
                  {trades.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">Filter:</span>
                      <input
                        type="text"
                        placeholder="Symbol..."
                        value={tradeFilter}
                        onChange={(e) => setTradeFilter(e.target.value.toUpperCase())}
                        className="bg-slate-700 border border-white/10 rounded-lg px-3 py-1.5 text-xs w-28"
                      />
                      {tradeFilter && (
                        <button onClick={() => setTradeFilter("")} className="text-xs text-slate-500 hover:text-white">✕</button>
                      )}
                    </div>
                  )}
                </div>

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
                          <th className="px-3 py-3">Symbol</th>
                          <th className="px-3 py-3">Algorithm</th>
                          <th className="px-3 py-3 text-right">Entry</th>
                          <th className="px-3 py-3 text-right">SL / TP</th>
                          <th className="px-3 py-3 text-right">PnL</th>
                          <th className="px-3 py-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trades.filter((t) => !tradeFilter || t.symbol.includes(tradeFilter)).map((t) => (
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
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs text-slate-400 mb-2">Symbols ({scanSymbols.length} selected)</label>
                      <div className="flex flex-wrap gap-2">
                        {AVAILABLE_SYMBOLS.map((s) => (
                          <button key={s} type="button" onClick={() => setScanSymbols(toggleItem(scanSymbols, s))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${scanSymbols.includes(s) ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300" : "bg-slate-700/50 border-white/10 text-slate-400 hover:border-white/20"}`}
                          >{s}</button>
                        ))}
                      </div>
                      <div className="flex gap-2 mt-2">
                        <button type="button" onClick={() => setScanSymbols([...AVAILABLE_SYMBOLS])} className="text-[10px] text-cyan-500 hover:text-cyan-400">Select All</button>
                        <button type="button" onClick={() => setScanSymbols(["BTC", "ETH"])} className="text-[10px] text-slate-500 hover:text-slate-400">Reset</button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-2">Timeframes ({scanTimeframes.length} selected)</label>
                      <div className="flex flex-wrap gap-2">
                        {AVAILABLE_TIMEFRAMES.map((tf) => (
                          <button key={tf.value} type="button" onClick={() => setScanTimeframes(toggleItem(scanTimeframes, tf.value))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${scanTimeframes.includes(tf.value) ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300" : "bg-slate-700/50 border-white/10 text-slate-400 hover:border-white/20"}`}
                          >{tf.label}</button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleScan}
                        disabled={scanning || scanSymbols.length === 0 || scanTimeframes.length === 0}
                        className="px-6 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors"
                      >
                        {scanning ? `Scanning ${scanSymbols.length}×${scanTimeframes.length} pairs...` : `Scan Now (${scanSymbols.length * scanTimeframes.length} pairs)`}
                      </button>
                      {scanResult.length > 0 && (
                        <span className="text-xs text-slate-400">{scanResult.reduce((sum, r) => sum + r.setup_count, 0)} setups found across {scanResult.length} scans</span>
                      )}
                    </div>
                  </div>
                </div>

                {scanResult.length > 0 && (
                  <div className="space-y-4">
                    {/* Summary stats */}
                    <div className="rounded-xl border bg-slate-800/50 border-white/10 p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-slate-400">Total Setups Found</p>
                          <p className="text-2xl font-bold text-cyan-400">
                            {scanResult.reduce((sum, r) => sum + r.setup_count, 0)}
                          </p>
                        </div>
                        <div className="text-right text-xs text-slate-400">
                          <p>Scanned: {scanResult.length} pairs</p>
                          <p>With setups: {scanResult.filter((r) => r.setup_count > 0).length}</p>
                        </div>
                      </div>
                    </div>

                    {/* Setup cards grouped by scan result */}
                    {scanResult.filter((r) => r.setups.length > 0).length > 0 ? (
                      <div className="space-y-4">
                        {scanResult.filter((r) => r.setups.length > 0).map((result, ri) => (
                          <div key={ri}>
                            <h3 className="text-sm font-semibold text-slate-300 mb-2">
                              {result.symbol} · {result.timeframe}
                              <span className="text-xs text-slate-500 ml-2">({result.setup_count} setups)</span>
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {result.setups.map((s, i) => (
                                <SetupCard key={`${ri}-${i}`} setup={s} />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="bg-slate-800/50 rounded-xl border border-white/10 p-12 text-center">
                        <p className="text-slate-400">
                          No setups found across {scanResult.length} scanned pairs
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Try different timeframes or wait for market conditions to change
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
