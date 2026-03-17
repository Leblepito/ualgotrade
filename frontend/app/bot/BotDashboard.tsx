"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";

import { useUser } from "@/hooks/useUser";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { SignalFeed } from "@/components/SignalFeed";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { FundingRateBanner } from "@/components/FundingRateBanner";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import type { TradingSignal } from "@/types/swarm";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

/* ================================================================== */
/*  Types                                                               */
/* ================================================================== */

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
  wallet_error?: string | null;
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

interface ExchangeOrder {
  type: string;
  order_id: number;
  trigger_price: number;
  quantity: number;
  status: string;
  position_side: string;
}

interface PositionOrders {
  symbol: string;
  direction: string;
  position_side: string;
  entry_price: number;
  quantity: number;
  stop_loss: number;
  take_profit_1: number;
  take_profit_2: number;
  take_profit_3: number;
  exchange_orders: ExchangeOrder[];
  exchange_order_count: number;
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

interface BotConfig {
  mode: string;
  symbols: string[];
  timeframes: string[];
  scan_interval_seconds: number;
  min_confidence: number;
  min_risk_reward: number;
  max_risk_per_trade_pct: number;
  max_position_pct: number;
  reserved_balance_pct: number;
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
  hedge_mode: boolean;
  max_hedge_positions: number;
  hedge_sl_pct: number;
  hedge_tp_pct: number;
  hedge_cooldown_seconds: number;
}

/* ================================================================== */
/*  API helpers                                                         */
/* ================================================================== */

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

async function fetchOpenOrders(): Promise<PositionOrders[]> {
  try {
    const res = await fetch("/api/bot?action=open-orders");
    if (!res.ok) return [];
    const data = await res.json();
    return data.orders || [];
  } catch {
    return [];
  }
}

async function startBot(config: Record<string, unknown>): Promise<boolean> {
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

/* ================================================================== */
/*  Helpers                                                             */
/* ================================================================== */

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

function fmtUsd(n: number, decimals = 2): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function pnlColor(n: number): string {
  return n >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";
}

function pnlBg(n: number): string {
  return n >= 0 ? "bg-[#00ff88]/10" : "bg-[#ff3366]/10";
}

/* ================================================================== */
/*  Sub-components                                                      */
/* ================================================================== */

function KpiCard({
  label, value, sub, accent = "cyan", delay = 0,
}: {
  label: string; value: string | number; sub?: string;
  accent?: "cyan" | "green" | "red" | "amber" | "purple"; delay?: number;
}) {
  const accentMap = {
    cyan: "border-t-[#00f0ff]/60",
    green: "border-t-[#00ff88]/60",
    red: "border-t-[#ff3366]/60",
    amber: "border-t-[#ffaa00]/60",
    purple: "border-t-purple-500/60",
  };
  const textMap = {
    cyan: "text-[#00f0ff]",
    green: "text-[#00ff88]",
    red: "text-[#ff3366]",
    amber: "text-[#ffaa00]",
    purple: "text-purple-400",
  };
  return (
    <div
      className={`bg-[#0d1117] border border-white/[0.06] border-t-2 ${accentMap[accent]} rounded-lg p-3 animate-stagger-in`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">{label}</p>
      <p className={`text-lg font-bold font-mono-nums mt-0.5 ${textMap[accent]}`}>{value}</p>
      {sub && <p className="text-[10px] text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function TradeRow({ trade }: { trade: Trade }) {
  const isWin = trade.pnl_usdt >= 0;
  const [expanded, setExpanded] = useState(false);
  const setupNames: Record<string, string> = {
    wave3_ob_entry: "Wave 3 + OB",
    wave5_reversal: "Wave 5 Rev",
    corrective_fvg: "Corrective FVG",
    breaker_wave: "Breaker Wave",
    external_sync: "External",
  };
  const setupLabel = setupNames[trade.setup_type] || trade.setup_type.replace(/_/g, " ");
  const entryDate = new Date(trade.entry_time * 1000).toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const slPct = trade.entry_price > 0 ? Math.abs(trade.stop_loss - trade.entry_price) / trade.entry_price * 100 : 0;
  const tpPct = trade.entry_price > 0 ? Math.abs(trade.take_profit_1 - trade.entry_price) / trade.entry_price * 100 : 0;
  const rr = slPct > 0 ? (tpPct / slPct) : 0;

  return (
    <>
      <tr
        className="border-b border-white/[0.04] hover:bg-[#00f0ff]/[0.02] transition-colors cursor-pointer group"
        onClick={() => setExpanded(!expanded)}
      >
        <td className="px-3 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold font-mono-nums">{trade.symbol.replace("USDT", "")}</span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${trade.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
              {trade.direction}
            </span>
          </div>
          <div className="text-[9px] text-slate-600 mt-0.5">{entryDate}</div>
        </td>
        <td className="px-3 py-3">
          <div className="text-[10px] text-[#00f0ff] font-medium">{setupLabel}</div>
          <div className="text-[9px] text-slate-600">{(trade.confidence * 100).toFixed(0)}% | {rr.toFixed(1)}R</div>
        </td>
        <td className="px-3 py-3 text-right">
          <div className="text-xs font-mono-nums">${fmtUsd(trade.entry_price)}</div>
          <div className="text-[9px] text-slate-600">{trade.quantity} | ${trade.position_size_usdt?.toFixed(0) || "—"}</div>
        </td>
        <td className="px-3 py-3 text-right">
          <div className="text-[9px] text-[#ff3366]">SL ${fmtUsd(trade.stop_loss)} ({slPct.toFixed(1)}%)</div>
          <div className="text-[9px] text-[#00ff88]">TP ${fmtUsd(trade.take_profit_1)} ({tpPct.toFixed(1)}%)</div>
        </td>
        <td className={`px-3 py-3 text-right text-sm font-bold font-mono-nums ${isWin ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
          {trade.pnl_usdt !== 0 ? `${isWin ? "+" : ""}$${fmtUsd(trade.pnl_usdt)}` : "—"}
        </td>
        <td className="px-3 py-3 text-right">
          <span className={`text-[10px] px-2 py-0.5 rounded-sm font-medium ${
            trade.status === "open" ? "bg-[#00f0ff]/10 text-[#00f0ff]" :
            trade.status === "stopped" ? "bg-[#ff3366]/10 text-[#ff3366]" :
            "bg-[#00ff88]/10 text-[#00ff88]"
          }`}>
            {trade.status}
          </span>
          <div className="text-[9px] text-slate-700 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">{expanded ? "COLLAPSE" : "EXPAND"}</div>
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-white/[0.04] bg-[#080c14]">
          <td colSpan={6} className="px-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-2 font-display">Algorithm Analysis</div>
                <div className="space-y-1.5">
                  {trade.reasoning?.length > 0 ? trade.reasoning.map((r, i) => (
                    <div key={i} className="text-[11px] text-slate-400 flex items-start gap-1.5">
                      <span className="text-[#00f0ff] mt-0.5 text-[8px]">&#9656;</span>
                      <span>{r}</span>
                    </div>
                  )) : (
                    <div className="text-[11px] text-slate-600">No reasoning data</div>
                  )}
                </div>
                <div className="mt-3 flex gap-2 flex-wrap">
                  <span className="text-[9px] bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded-sm font-mono-nums">Score: {trade.score.toFixed(0)}</span>
                  <span className="text-[9px] bg-[#ffaa00]/10 text-[#ffaa00] px-2 py-0.5 rounded-sm font-mono-nums">SL #{trade.sl_order_id || "—"}</span>
                  <span className="text-[9px] bg-[#ffaa00]/10 text-[#ffaa00] px-2 py-0.5 rounded-sm font-mono-nums">TP #{trade.tp1_order_id || "—"}</span>
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-2 font-display">Entries ({trade.entries?.length || 1})</div>
                {trade.entries?.length > 0 ? (
                  <div className="space-y-2">
                    {trade.entries.map((e, i) => (
                      <div key={i} className="bg-[#0d1117] rounded-md p-2.5 border border-white/[0.04]">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] font-bold text-[#00f0ff] font-display">Entry #{i + 1} · {e.timeframe}</span>
                          <span className="text-[10px] text-slate-500 font-mono-nums">{e.quantity}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[9px] font-mono-nums">
                          <div><span className="text-slate-600">Entry</span> <span className="text-slate-300">${fmtUsd(e.entry_price)}</span></div>
                          <div><span className="text-[#ff3366]">SL</span> <span className="text-slate-400">${fmtUsd(e.stop_loss)}</span></div>
                          <div><span className="text-[#00ff88]">TP</span> <span className="text-slate-400">${fmtUsd(e.take_profit)}</span></div>
                        </div>
                        <div className="flex gap-3 mt-1.5">
                          {e.sl_order_id ? <span className="text-[8px] text-[#00ff88]">SL #{e.sl_order_id}</span> : <span className="text-[8px] text-[#ff3366]">NO SL</span>}
                          {e.tp_order_id ? <span className="text-[8px] text-[#00ff88]">TP #{e.tp_order_id}</span> : <span className="text-[8px] text-[#ff3366]">NO TP</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-600">Single entry (legacy)</div>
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
    <div className="bg-[#0d1117] rounded-lg border border-white/[0.06] p-4 hover:border-[#00f0ff]/20 transition-colors">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${
            setup.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
          }`}>{setup.direction}</span>
          <span className="text-sm font-medium text-slate-300 font-display">{setup.setup_type.replace(/_/g, " ")}</span>
        </div>
        <span className="text-lg font-bold text-[#00f0ff] font-mono-nums">{setup.score.toFixed(0)}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono-nums mb-3">
        <div><span className="text-slate-600">Entry </span><span className="text-slate-300">${fmtUsd(setup.entry_price)}</span></div>
        <div><span className="text-slate-600">SL </span><span className="text-[#ff3366]">${fmtUsd(setup.stop_loss)}</span></div>
        <div><span className="text-slate-600">TP1 </span><span className="text-[#00ff88]">${fmtUsd(setup.take_profit_1)}</span></div>
        <div><span className="text-slate-600">TP2 </span><span className="text-[#00ff88]">${fmtUsd(setup.take_profit_2)}</span></div>
        <div><span className="text-slate-600">R:R </span><span className="text-[#ffaa00]">{setup.risk_reward.toFixed(1)}x</span></div>
        <div><span className="text-slate-600">Conf </span><span className="text-[#00f0ff]">{(setup.confidence * 100).toFixed(0)}%</span></div>
      </div>
      {setup.reasoning.length > 0 && (
        <div className="space-y-1 border-t border-white/[0.04] pt-2">
          {setup.reasoning.slice(0, 3).map((r, i) => (
            <p key={i} className="text-[10px] text-slate-500 leading-relaxed">{r}</p>
          ))}
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Main Dashboard                                                      */
/* ================================================================== */

type TabKey = "overview" | "positions" | "trades" | "signals" | "scan" | "settings";

export default function BotDashboard() {
  const { user, isLoading: userLoading, isLoggedIn } = useUser();

  // Swarm Context
  const { signals: wsSignals, rawSignals, wsStatus, killSwitch: wsKillSwitch, delayMs, isRealtime, planCode } = useSwarmContext();
  const [restSignals, setRestSignals] = useState<TradingSignal[]>([]);
  const signalPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isWsConnected = wsStatus === "connected";
  const swarmSignals = isWsConnected && wsSignals.length > 0 ? wsSignals : restSignals;

  const fetchSwarmSignals = useCallback(async () => {
    try {
      const res = await fetch("/api/swarm?action=signals&limit=50");
      if (!res.ok) return;
      const data = await res.json();
      if (data.signals && Array.isArray(data.signals)) setRestSignals(data.signals);
    } catch { /* keep existing */ }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSwarmSignals();
    signalPollRef.current = setInterval(fetchSwarmSignals, isWsConnected ? 30_000 : 15_000);
    return () => { if (signalPollRef.current) clearInterval(signalPollRef.current); };
  }, [fetchSwarmSignals, isWsConnected]);

  // Bot State
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [balance, setBalance] = useState<BinanceBalance | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult[]>([]);
  const [openOrders, setOpenOrders] = useState<PositionOrders[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [killSwitchDialogOpen, setKillSwitchDialogOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [tab, setTab] = useState<TabKey>("overview");

  // Binance Live Prices
  const activeSymbols = useMemo(() => {
    const fromSignals = swarmSignals.map((s) => s.symbol);
    const fromBot = status?.symbols?.map((s) => s.endsWith("USDT") ? s : `${s}USDT`) ?? [];
    const fromPositions = status?.wallet?.positions?.map((p) => p.symbol) ?? [];
    return Array.from(new Set([...fromSignals, ...fromBot, ...fromPositions]));
  }, [swarmSignals, status]);
  const { tickers, status: binanceStatus } = useBinanceStream(activeSymbols);

  // Bot config form
  const [mode, setMode] = useState("live");
  const [portfolio, setPortfolio] = useState("0");
  const [symbols, setSymbols] = useState<string[]>([
    "BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "DOT", "MATIC",
    "LINK", "UNI", "ATOM", "LTC", "FIL", "APT", "ARB", "OP", "SUI", "NEAR",
  ]);
  const [timeframes, setTimeframes] = useState<string[]>(["4h", "1h", "15m"]);
  const [leverage, setLeverage] = useState("5");
  const [marketType, setMarketType] = useState("futures");
  const [autoQuoteSelect, setAutoQuoteSelect] = useState(true);
  const [hedgeMode, setHedgeMode] = useState(false);

  const [scanSymbols, setScanSymbols] = useState<string[]>(["BTC", "ETH"]);
  const [scanTimeframes, setScanTimeframes] = useState<string[]>(["4h", "1h", "15m"]);
  const [tradeFilter, setTradeFilter] = useState("");
  const [signalFilter, setSignalFilter] = useState<string>("all");

  // Manual order form
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [orderSymbol, setOrderSymbol] = useState("BTCUSDT");
  const [orderDirection, setOrderDirection] = useState<"LONG" | "SHORT">("LONG");
  const [orderAmount, setOrderAmount] = useState("");
  const [orderEntry, setOrderEntry] = useState("");
  const [orderSL, setOrderSL] = useState("");
  const [orderTP, setOrderTP] = useState("");
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<string | null>(null);
  // Close position
  const [closingSymbol, setClosingSymbol] = useState<string | null>(null);
  const [closeConfirm, setCloseConfirm] = useState<{ symbol: string; side: string } | null>(null);

  // Settings panel
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);
  const [liveConfig, setLiveConfig] = useState<BotConfig | null>(null);
  const [cfgSymbols, setCfgSymbols] = useState<string[]>([]);
  const [cfgTimeframes, setCfgTimeframes] = useState<string[]>([]);
  const [cfgScanInterval, setCfgScanInterval] = useState("300");
  const [cfgMinConfidence, setCfgMinConfidence] = useState("0.60");
  const [cfgMinRR, setCfgMinRR] = useState("1.8");
  const [cfgRiskPct, setCfgRiskPct] = useState("2.0");
  const [cfgMaxPosPct, setCfgMaxPosPct] = useState("10");
  const [cfgReservedPct, setCfgReservedPct] = useState("50");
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
    setCfgMaxPosPct(String(cfg.max_position_pct ?? 10));
    setCfgReservedPct(String(cfg.reserved_balance_pct ?? 50));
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
    setHedgeMode(cfg.hedge_mode ?? false);
  }, []);

  const refresh = useCallback(async () => {
    const [s, t, b, w, oo] = await Promise.all([fetchBotStatus(), fetchTrades(), fetchBalance(), fetchWallet(), fetchOpenOrders()]);
    setStatus(s);
    setTrades(t);
    setBalance(b);
    setWallet(w);
    setOpenOrders(oo);
    if (w?.total_wallet_balance && (portfolio === "0" || portfolio === "")) {
      setPortfolio(String(Math.floor(w.total_wallet_balance)));
    }
    if (w && w.positions && w.positions.length > 0 && leverage === "1") {
      const pos = w.positions[0];
      if (pos.leverage > 1) setLeverage(String(pos.leverage));
    }
    if (s?.is_running && s.config && !liveConfig) {
      setLiveConfig(s.config as unknown as BotConfig);
      syncConfigToForm(s.config as unknown as BotConfig);
    }
    setLoading(false);
  }, [liveConfig, syncConfigToForm, portfolio, leverage]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const iv = setInterval(refresh, 10_000);
    return () => clearInterval(iv);
  }, [refresh]);

  const handleStart = async () => {
    setStarting(true);
    const walletBalance = wallet?.total_wallet_balance || parseFloat(portfolio) || 5000;
    // ALL values come from Settings panel (cfg* state) — single source of truth
    const startSymbols = cfgSymbols.length > 0 ? cfgSymbols : symbols;
    const startTimeframes = cfgTimeframes.length > 0 ? cfgTimeframes : timeframes;
    const ok = await startBot({
      portfolio_usdt: walletBalance,
      mode,
      symbols: startSymbols,
      timeframes: startTimeframes,
      leverage: parseInt(cfgLeverage) || 1,
      market_type: cfgMarketType || marketType,
      auto_quote_select: cfgAutoQuoteSelect,
      hedge_mode: hedgeMode && (cfgMarketType || marketType) === "futures",
      min_confidence: parseFloat(cfgMinConfidence) || 0.50,
      min_risk_reward: parseFloat(cfgMinRR) || 1.0,
      max_open_positions: parseInt(cfgMaxPositions) || 20,
      max_daily_trades: parseInt(cfgMaxDaily) || 999,
      scan_interval_seconds: parseInt(cfgScanInterval) || 60,
      confluence_mode: cfgConfluenceMode || "OR",
      min_confluence: parseInt(cfgMinConfluence) || 1,
      max_drawdown_pct: parseFloat(cfgMaxDrawdown) || 100,
      cooldown_after_loss_seconds: parseInt(cfgCooldown) || 0,
      monthly_target_pct: parseFloat(cfgMonthlyTarget) || 0,
      max_risk_per_trade_pct: parseFloat(cfgRiskPct) || 2.0,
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

  const submitManualOrder = async () => {
    setOrderSubmitting(true);
    setOrderResult(null);
    try {
      const body: Record<string, unknown> = {
        symbol: orderSymbol,
        direction: orderDirection,
        amount_usdt: parseFloat(orderAmount),
      };
      if (orderEntry) body.entry_price = parseFloat(orderEntry);
      if (orderSL) body.stop_loss = parseFloat(orderSL);
      if (orderTP) body.take_profit = parseFloat(orderTP);

      const res = await fetch("/api/bot?action=manual-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.ok) {
        setOrderResult(`Order filled: ${data.direction} ${data.symbol} @ $${data.entry_price?.toFixed(2)} qty=${data.quantity}`);
        setOrderAmount(""); setOrderEntry(""); setOrderSL(""); setOrderTP("");
        refresh();
      } else {
        setOrderResult(`Error: ${data.detail || data.error || "Failed"}`);
      }
    } catch (e) {
      setOrderResult(`Error: ${e}`);
    } finally {
      setOrderSubmitting(false);
    }
  };

  const closePosition = async (symbol: string, positionSide: string) => {
    setClosingSymbol(symbol);
    try {
      const res = await fetch("/api/bot?action=close-position", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, position_side: positionSide }),
      });
      const data = await res.json();
      if (data.ok) {
        setOrderResult(`Closed ${symbol} — P&L: $${data.pnl_usdt?.toFixed(2)}`);
      } else {
        setOrderResult(`Error: ${data.detail || "Failed"}`);
      }
      refresh();
    } catch (e) {
      setOrderResult(`Error: ${e}`);
    } finally {
      setClosingSymbol(null);
      setCloseConfirm(null);
    }
  };

  const closePartial = async (symbol: string, positionSide: string, percent: number) => {
    setClosingSymbol(symbol);
    try {
      const res = await fetch("/api/bot?action=close-partial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, position_side: positionSide, percent }),
      });
      const data = await res.json();
      if (data.ok) {
        setOrderResult(`Closed ${percent}% of ${symbol} — remaining: ${data.remaining_quantity}`);
      } else {
        setOrderResult(`Error: ${data.detail || "Failed"}`);
      }
      refresh();
    } catch (e) {
      setOrderResult(`Error: ${e}`);
    } finally {
      setClosingSymbol(null);
    }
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
      symbols: cfgSymbols, timeframes: cfgTimeframes,
      scan_interval_seconds: parseInt(cfgScanInterval) || 300,
      min_confidence: parseFloat(cfgMinConfidence) || 0.6,
      min_risk_reward: parseFloat(cfgMinRR) || 1.8,
      max_risk_per_trade_pct: parseFloat(cfgRiskPct) || 2.0,
      max_position_pct: parseFloat(cfgMaxPosPct) || 10,
      reserved_balance_pct: parseFloat(cfgReservedPct) || 50,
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
      hedge_mode: hedgeMode,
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
    setCfgEnabledSetups((prev: string[]) => prev.includes(setup) ? prev.filter((s: string) => s !== setup) : [...prev, setup]);
  };
  const toggleIndicator = (ind: string) => {
    setCfgEnabledIndicators((prev: string[]) => prev.includes(ind) ? prev.filter((i: string) => i !== ind) : [...prev, ind]);
  };

  const isRunning = status?.is_running ?? false;
  const positions = wallet?.positions ?? status?.wallet?.positions ?? [];
  const totalBalance = wallet?.total_wallet_balance ?? 0;
  const availableBalance = wallet?.available_balance ?? 0;
  const unrealizedPnl = wallet?.total_unrealized_pnl ?? 0;
  const marginUsed = wallet?.total_initial_margin ?? 0;
  const marginPct = totalBalance > 0 ? (marginUsed / totalBalance) * 100 : 0;

  /* ── Loading / Auth ─────────────────────────────────────── */

  if (userLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="max-w-md mx-auto mt-24 text-center animate-stagger-in">
        <div className="text-4xl mb-4">&#128274;</div>
        <p className="text-xl font-bold font-display mb-2">Authentication Required</p>
        <p className="text-slate-500 text-sm mb-6">Sign in to access the trading terminal.</p>
        <a href="/auth/signin" className="inline-flex items-center gap-2 rounded-lg bg-[#00f0ff] hover:bg-[#00d4e0] px-6 py-2.5 text-sm font-semibold text-black transition-colors font-display">
          Sign In
        </a>
      </div>
    );
  }

  /* ── Tab config ─────────────────────────────────────────── */

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: "overview", label: "Overview" },
    { key: "positions", label: "Positions", count: positions.length },
    { key: "trades", label: "Trades", count: trades.length },
    { key: "signals", label: "Signals", count: swarmSignals.length },
    { key: "scan", label: "Scan" },
    { key: "settings", label: "Settings" },
  ];

  /* ── Render ─────────────────────────────────────────────── */

  return (
    <div className="text-white bot-grid-bg">
      <div className="max-w-[1400px] mx-auto px-3 py-4 sm:px-6 sm:py-6">

        {/* ── Header Row ──────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-5 gap-3 animate-stagger-in">
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight">
              Trading Terminal
            </h1>
            {isRunning ? (
              <span className="flex items-center gap-1.5 text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88] px-2.5 py-1 rounded-full border border-[#00ff88]/20">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
                LIVE
              </span>
            ) : (
              <span className="text-[10px] font-bold bg-slate-800 text-slate-500 px-2.5 py-1 rounded-full">STOPPED</span>
            )}
            {status?.is_testnet && (
              <span className="text-[10px] font-bold bg-[#ffaa00]/10 text-[#ffaa00] px-2 py-1 rounded-full border border-[#ffaa00]/20">TESTNET</span>
            )}
            {status?.kill_switch_triggered && (
              <span className="text-[10px] font-bold bg-[#ff3366]/10 text-[#ff3366] px-2 py-1 rounded-full border border-[#ff3366]/20">KILL SWITCH</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <WSStatusIndicator status={wsStatus} />
            <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-white/[0.06] bg-white/[0.02]">
              <span className={`h-1.5 w-1.5 rounded-full ${binanceStatus === "connected" ? "bg-[#00ff88] animate-live-dot" : binanceStatus === "connecting" ? "bg-[#ffaa00] animate-pulse" : "bg-slate-600"}`} />
              <span className="text-[10px] text-slate-500 font-medium font-mono-nums">
                {binanceStatus === "connected" ? "Binance" : binanceStatus === "connecting" ? "Connecting" : "Offline"}
              </span>
            </div>
          </div>
        </div>

        <LiveTickerBar tickers={tickers} status={binanceStatus} symbols={activeSymbols} />
        <FundingRateBanner />

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="h-8 w-8 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* ── Wallet Error Banner ──────────────────────── */}
            {status?.wallet_error && (
              <div className="mt-4 mb-3 rounded-lg border border-[#ffaa00]/30 bg-[#ffaa00]/10 px-4 py-3 flex items-start gap-3 animate-stagger-in">
                <span className="text-lg mt-0.5">⚠️</span>
                <div>
                  <p className="text-sm font-bold text-[#ffaa00] font-display mb-1">Binance Wallet Sync Failed</p>
                  <p className="text-xs text-slate-400">{status.wallet_error}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Make sure your <code className="text-[#00f0ff]">BINANCE_TRADE_API_KEY</code> and <code className="text-[#00f0ff]">BINANCE_TRADE_API_SECRET</code> are
                    {status.is_testnet ? " testnet keys (from testnet.binancefuture.com)" : " live Binance keys"}.
                  </p>
                </div>
              </div>
            )}

            {/* ── Hero Wallet Card ──────────────────────────── */}
            <div className="mt-4 mb-5 rounded-xl border border-white/[0.06] bg-gradient-to-br from-[#0d1117] via-[#0a0e17] to-[#0d1117] p-5 sm:p-6 animate-stagger-in animate-glow-border" style={{ animationDelay: "100ms" }}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                {/* Total Balance */}
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-600 font-medium mb-1">Total Balance</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-white animate-count-up">
                    ${fmtUsd(totalBalance)}
                  </p>
                  <p className="text-[10px] text-slate-600 mt-1">
                    {wallet?.testnet ? "Testnet" : "Live"} · {wallet?.market_type === "futures" ? "USD-M" : "Spot"}
                  </p>
                </div>
                {/* Available */}
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-600 font-medium mb-1">Available</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-[#00f0ff] animate-count-up" style={{ animationDelay: "100ms" }}>
                    ${fmtUsd(availableBalance)}
                  </p>
                  <p className="text-[10px] text-slate-600 mt-1">
                    {marginPct.toFixed(1)}% margin used
                  </p>
                </div>
                {/* Unrealized PnL */}
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-600 font-medium mb-1">Unrealized P&L</p>
                  <p className={`text-2xl sm:text-3xl font-bold font-mono-nums animate-count-up ${pnlColor(unrealizedPnl)}`} style={{ animationDelay: "200ms" }}>
                    {unrealizedPnl >= 0 ? "+" : ""}${fmtUsd(unrealizedPnl)}
                  </p>
                  <p className="text-[10px] text-slate-600 mt-1">
                    {positions.length} position{positions.length !== 1 ? "s" : ""} open
                  </p>
                </div>
                {/* Margin / Portfolio */}
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-600 font-medium mb-1">Margin Used</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-[#ffaa00] animate-count-up" style={{ animationDelay: "300ms" }}>
                    ${fmtUsd(marginUsed)}
                  </p>
                  {wallet?.total_maint_margin && wallet.total_maint_margin > 0 ? (
                    <p className="text-[10px] text-slate-600 mt-1">Maint: ${fmtUsd(wallet.total_maint_margin)}</p>
                  ) : (
                    <p className="text-[10px] text-slate-600 mt-1">Initial margin</p>
                  )}
                </div>
              </div>

              {/* Margin Usage Bar */}
              {totalBalance > 0 && (
                <div className="mt-4 pt-4 border-t border-white/[0.04]">
                  <div className="flex items-center justify-between text-[10px] text-slate-600 mb-1.5">
                    <span>Margin Usage</span>
                    <span className="font-mono-nums">{marginPct.toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 bg-white/[0.04] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${marginPct > 80 ? "bg-[#ff3366]" : marginPct > 50 ? "bg-[#ffaa00]" : "bg-[#00f0ff]"}`}
                      style={{ width: `${Math.min(100, marginPct)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ── KPI Strip ─────────────────────────────────── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 mb-5">
              <KpiCard label="Portfolio" value={`$${fmtUsd(status?.portfolio_usdt ?? 0)}`} accent="cyan" delay={0} />
              <KpiCard label="Total P&L" value={`${(status?.total_pnl ?? 0) >= 0 ? "+" : ""}$${fmtUsd(status?.total_pnl ?? 0)}`} sub={`${(status?.total_pnl_pct ?? 0).toFixed(2)}%`} accent={(status?.total_pnl ?? 0) >= 0 ? "green" : "red"} delay={50} />
              <KpiCard label="Win Rate" value={`${(status?.win_rate ?? 0).toFixed(1)}%`} sub={`${status?.win_count ?? 0}W / ${status?.loss_count ?? 0}L`} accent={(status?.win_rate ?? 0) >= 50 ? "green" : "amber"} delay={100} />
              <KpiCard label="Profit Factor" value={(status?.profit_factor ?? 0).toFixed(2)} sub={`W $${(status?.avg_win ?? 0).toFixed(0)} | L $${(status?.avg_loss ?? 0).toFixed(0)}`} accent={(status?.profit_factor ?? 0) >= 1.5 ? "green" : "amber"} delay={150} />
              <KpiCard label="Daily P&L" value={`${(status?.daily_pnl ?? 0) >= 0 ? "+" : ""}$${fmtUsd(status?.daily_pnl ?? 0)}`} sub={`${status?.daily_trades ?? 0} trades`} accent={(status?.daily_pnl ?? 0) >= 0 ? "green" : "red"} delay={200} />
              <KpiCard label="Monthly P&L" value={`${(status?.monthly_pnl ?? 0) >= 0 ? "+" : ""}$${fmtUsd(status?.monthly_pnl ?? 0)}`} sub={status?.monthly_target_reached ? "Target hit" : "In progress"} accent={status?.monthly_target_reached ? "green" : "cyan"} delay={250} />
              <KpiCard label="Drawdown" value={`${(status?.current_drawdown_pct ?? 0).toFixed(2)}%`} accent={(status?.current_drawdown_pct ?? 0) > 3 ? "red" : "cyan"} delay={300} />
              <KpiCard label="Signals" value={status?.signals_generated ?? 0} sub={`${status?.active_trades ?? 0} active`} accent="purple" delay={350} />
            </div>

            {/* ── Tab Navigation ────────────────────────────── */}
            <div className="flex gap-1 mb-5 overflow-x-auto border-b border-white/[0.06] pb-0">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`relative px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors font-display ${
                    tab === t.key ? "text-[#00f0ff]" : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {t.label}
                  {(t.count ?? 0) > 0 && (
                    <span className={`ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full font-mono-nums ${tab === t.key ? "bg-[#00f0ff]/10 text-[#00f0ff]" : "bg-white/5 text-slate-600"}`}>
                      {t.count}
                    </span>
                  )}
                  {tab === t.key && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#00f0ff] rounded-full shadow-[0_0_8px_rgba(0,240,255,0.4)]" />
                  )}
                </button>
              ))}
            </div>

            {/* ══════════════════════════════════════════════════ */}
            {/*  TAB: Overview                                     */}
            {/* ══════════════════════════════════════════════════ */}
            {tab === "overview" && (
              <div className="space-y-5 animate-fade-in">

                {/* PnL Summary Cards */}
                {status && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-4">
                      <p className="text-[9px] text-slate-600 uppercase tracking-widest">Daily P&L</p>
                      <p className={`text-lg font-bold font-mono-nums ${(status.daily_pnl || 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                        {(status.daily_pnl || 0) >= 0 ? "+" : ""}${(status.daily_pnl || 0).toFixed(2)}
                      </p>
                    </div>
                    <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-4">
                      <p className="text-[9px] text-slate-600 uppercase tracking-widest">Total P&L</p>
                      <p className={`text-lg font-bold font-mono-nums ${(status.total_pnl || 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                        {(status.total_pnl || 0) >= 0 ? "+" : ""}${(status.total_pnl || 0).toFixed(2)}
                      </p>
                    </div>
                    <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-4">
                      <p className="text-[9px] text-slate-600 uppercase tracking-widest">Win Rate</p>
                      <p className="text-lg font-bold font-mono-nums text-white">
                        {(status.win_rate || 0).toFixed(1)}%
                      </p>
                      <p className="text-[10px] text-slate-500 font-mono-nums">
                        {status.win_count || 0}W / {status.loss_count || 0}L
                      </p>
                    </div>
                    <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-4">
                      <p className="text-[9px] text-slate-600 uppercase tracking-widest">Profit Factor</p>
                      <p className={`text-lg font-bold font-mono-nums ${(status.profit_factor || 0) >= 1 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                        {(status.profit_factor || 0).toFixed(2)}x
                      </p>
                    </div>
                  </div>
                )}

                {/* Positions Summary */}
                {positions.length > 0 && (
                  <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
                      <h2 className="text-sm font-bold font-display flex items-center gap-2">
                        Open Positions
                        <span className="text-[10px] font-mono-nums bg-[#00f0ff]/10 text-[#00f0ff] px-1.5 py-0.5 rounded">{positions.length}</span>
                      </h2>
                      <button onClick={() => setTab("positions")} className="text-[10px] text-[#00f0ff] hover:text-[#00d4e0] font-medium transition-colors">View All &#8594;</button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-[9px] text-slate-600 uppercase tracking-widest">
                            <th className="px-4 py-2.5">Symbol</th>
                            <th className="px-4 py-2.5">Side</th>
                            <th className="px-4 py-2.5 text-right">Size</th>
                            <th className="px-4 py-2.5 text-right">Entry</th>
                            <th className="px-4 py-2.5 text-right">Mark</th>
                            <th className="px-4 py-2.5 text-right">PnL</th>
                            <th className="px-4 py-2.5 text-right">ROE%</th>
                            <th className="px-4 py-2.5 text-center">Lev</th>
                            <th className="px-4 py-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {positions.slice(0, 5).map((p) => (
                            <tr key={p.symbol + p.side} className="border-t border-white/[0.03] hover:bg-[#00f0ff]/[0.02] transition-colors">
                              <td className="px-4 py-2.5 text-sm font-bold font-mono-nums">{p.symbol.replace("USDT", "")}</td>
                              <td className="px-4 py-2.5">
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${p.side === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>{p.side}</span>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <div className="text-xs font-mono-nums text-slate-300">{Math.abs(p.position_amt)}</div>
                                <div className="text-[10px] font-mono-nums text-slate-500">${fmtUsd(Math.abs(p.notional))}</div>
                              </td>
                              <td className="px-4 py-2.5 text-right text-xs font-mono-nums">${fmtUsd(p.entry_price)}</td>
                              <td className="px-4 py-2.5 text-right text-xs font-mono-nums">${fmtUsd(p.mark_price)}</td>
                              <td className={`px-4 py-2.5 text-right text-xs font-bold font-mono-nums ${pnlColor(p.unrealized_pnl)}`}>
                                {p.unrealized_pnl >= 0 ? "+" : ""}${fmtUsd(p.unrealized_pnl)}
                              </td>
                              <td className={`px-4 py-2.5 text-right text-xs font-bold font-mono-nums ${pnlColor(p.roe_pct)}`}>
                                {p.roe_pct >= 0 ? "+" : ""}{p.roe_pct.toFixed(2)}%
                              </td>
                              <td className="px-4 py-2.5 text-center">
                                <span className="text-[10px] font-bold text-[#ffaa00] font-mono-nums">{p.leverage}x</span>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => setCloseConfirm({ symbol: p.symbol, side: p.side })}
                                    disabled={closingSymbol === p.symbol}
                                    className="text-[9px] font-bold px-2 py-1 rounded bg-[#ff3366]/10 text-[#ff3366] hover:bg-[#ff3366]/20 transition-colors disabled:opacity-30"
                                  >
                                    {closingSymbol === p.symbol ? "..." : "Close"}
                                  </button>
                                  <div className="relative group">
                                    <button className="text-[9px] text-slate-500 hover:text-white px-1 py-1">{"\u22EF"}</button>
                                    <div className="hidden group-hover:block absolute right-0 top-full z-10 bg-[#1a1f2e] border border-white/[0.08] rounded-lg shadow-xl py-1 min-w-[100px]">
                                      {[25, 50, 75].map((pct) => (
                                        <button key={pct} onClick={() => closePartial(p.symbol, p.side, pct)}
                                          className="block w-full text-left px-3 py-1.5 text-[10px] text-slate-400 hover:text-white hover:bg-white/[0.04]">
                                          Close {pct}%
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {positions.length > 5 && (
                      <div className="px-4 py-2 border-t border-white/[0.03] text-center">
                        <button onClick={() => setTab("positions")} className="text-[10px] text-slate-500 hover:text-[#00f0ff] transition-colors">
                          +{positions.length - 5} more positions
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {positions.length === 0 && !wallet?.error && (
                  <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-8 text-center">
                    <p className="text-slate-600 text-sm">No open positions</p>
                  </div>
                )}

                {/* Pending Orders */}
                {status?.pending_orders && status.pending_orders.length > 0 && (
                  <div className="bg-[#0d1117] rounded-xl border border-[#ffaa00]/15 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#ffaa00]/10 flex items-center gap-2">
                      <h2 className="text-sm font-bold text-[#ffaa00] font-display">Pending Orders</h2>
                      <span className="text-[10px] font-mono-nums bg-[#ffaa00]/10 text-[#ffaa00] px-1.5 py-0.5 rounded">{status.pending_orders.length}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-[9px] text-[#ffaa00]/40 uppercase tracking-widest">
                            <th className="px-4 py-2.5">Symbol</th>
                            <th className="px-4 py-2.5">Dir</th>
                            <th className="px-4 py-2.5 text-right">Entry</th>
                            <th className="px-4 py-2.5 text-right">SL</th>
                            <th className="px-4 py-2.5 text-right">TP1</th>
                            <th className="px-4 py-2.5">Setup</th>
                            <th className="px-4 py-2.5 text-right">Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {status.pending_orders.map((p) => (
                            <tr key={p.order_id} className="border-t border-white/[0.03]">
                              <td className="px-4 py-2.5 text-sm font-bold font-mono-nums">{p.symbol}</td>
                              <td className="px-4 py-2.5">
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${p.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>{p.direction}</span>
                              </td>
                              <td className="px-4 py-2.5 text-right text-xs font-mono-nums text-[#ffaa00]">${fmtUsd(p.entry_price)}</td>
                              <td className="px-4 py-2.5 text-right text-xs font-mono-nums text-[#ff3366]">${fmtUsd(p.stop_loss)}</td>
                              <td className="px-4 py-2.5 text-right text-xs font-mono-nums text-[#00ff88]">${fmtUsd(p.take_profit_1)}</td>
                              <td className="px-4 py-2.5 text-[10px] text-slate-500">{p.setup_type.replace(/_/g, " ")}</td>
                              <td className="px-4 py-2.5 text-right text-sm font-bold text-[#00f0ff] font-mono-nums">{p.score.toFixed(0)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Setup Breakdown */}
                {status?.setup_breakdown && Object.keys(status.setup_breakdown).length > 0 && (
                  <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-5">
                    <h2 className="text-sm font-bold font-display mb-3">Setup Performance</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Object.entries(status.setup_breakdown).map(([type, data]) => (
                        <div key={type} className="flex items-center justify-between bg-white/[0.02] rounded-lg p-3 border border-white/[0.04]">
                          <div>
                            <p className="text-sm font-medium text-slate-300 font-display">{type.replace(/_/g, " ")}</p>
                            <p className="text-[10px] text-slate-600 font-mono-nums">{data.count} trades | {data.win_rate}% WR</p>
                          </div>
                          <span className={`text-sm font-bold font-mono-nums ${pnlColor(data.pnl)}`}>
                            {data.pnl >= 0 ? "+" : ""}${fmtUsd(data.pnl)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Balance warning */}
                {balance && !balance.configured && !wallet?.configured && (
                  <div className="rounded-xl border border-[#ffaa00]/20 bg-[#ffaa00]/5 p-4">
                    <p className="text-xs text-[#ffaa00] font-medium">
                      Binance API keys not configured. Set U2ALGO_BINANCE_TRADE_API_KEY and U2ALGO_BINANCE_TRADE_API_SECRET for live/testnet trading.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ══════════════════════════════════════════════════ */}
            {/*  TAB: Positions                                    */}
            {/* ══════════════════════════════════════════════════ */}
            {tab === "positions" && (
              <div className="space-y-5 animate-fade-in">
                {/* New Order Form */}
                <div className="bg-[#0d1117] rounded-xl border border-[#00f0ff]/15 overflow-hidden">
                  <button
                    onClick={() => setShowOrderForm(!showOrderForm)}
                    className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                  >
                    <h2 className="text-sm font-bold text-[#00f0ff] font-display">New Order</h2>
                    <span className="text-[10px] text-slate-500">{showOrderForm ? "\u25BC" : "\u25B6"}</span>
                  </button>

                  {showOrderForm && (
                    <div className="px-4 pb-4 space-y-3 border-t border-white/[0.04]">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
                        {/* Symbol */}
                        <div>
                          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Symbol</label>
                          <select
                            value={orderSymbol}
                            onChange={(e) => setOrderSymbol(e.target.value)}
                            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white"
                          >
                            {(status?.symbols || ["BTCUSDT", "ETHUSDT", "SOLUSDT"]).map((s) => (
                              <option key={s} value={s}>{s.replace("USDT", "")}</option>
                            ))}
                          </select>
                        </div>

                        {/* Direction */}
                        <div>
                          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Direction</label>
                          <div className="flex gap-1 mt-1">
                            <button
                              onClick={() => setOrderDirection("LONG")}
                              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                                orderDirection === "LONG" ? "bg-[#00ff88]/20 text-[#00ff88] border border-[#00ff88]/30" : "bg-white/[0.04] text-slate-500 border border-white/[0.08]"
                              }`}
                            >LONG</button>
                            <button
                              onClick={() => setOrderDirection("SHORT")}
                              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                                orderDirection === "SHORT" ? "bg-[#ff3366]/20 text-[#ff3366] border border-[#ff3366]/30" : "bg-white/[0.04] text-slate-500 border border-white/[0.08]"
                              }`}
                            >SHORT</button>
                          </div>
                        </div>

                        {/* Amount USDT */}
                        <div>
                          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Amount (USDT)</label>
                          <input
                            type="number" value={orderAmount} onChange={(e) => setOrderAmount(e.target.value)}
                            placeholder="500" min="10"
                            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-700"
                          />
                        </div>

                        {/* Entry Price */}
                        <div>
                          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Entry Price</label>
                          <input
                            type="number" value={orderEntry} onChange={(e) => setOrderEntry(e.target.value)}
                            placeholder="Market Price"
                            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-700"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {/* Stop Loss */}
                        <div>
                          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Stop Loss</label>
                          <input
                            type="number" value={orderSL} onChange={(e) => setOrderSL(e.target.value)}
                            placeholder="Auto (bot)"
                            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-700"
                          />
                        </div>

                        {/* Take Profit */}
                        <div>
                          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Take Profit</label>
                          <input
                            type="number" value={orderTP} onChange={(e) => setOrderTP(e.target.value)}
                            placeholder="Auto (bot)"
                            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-700"
                          />
                        </div>

                        {/* Submit */}
                        <div className="flex items-end">
                          <button
                            onClick={submitManualOrder}
                            disabled={orderSubmitting || !orderAmount}
                            className={`w-full py-2 rounded-lg text-xs font-bold transition-all ${
                              orderDirection === "LONG"
                                ? "bg-[#00ff88]/20 text-[#00ff88] hover:bg-[#00ff88]/30 border border-[#00ff88]/30"
                                : "bg-[#ff3366]/20 text-[#ff3366] hover:bg-[#ff3366]/30 border border-[#ff3366]/30"
                            } disabled:opacity-30`}
                          >
                            {orderSubmitting ? "Placing..." : `Open ${orderDirection}`}
                          </button>
                        </div>
                      </div>

                      {orderResult && (
                        <div className={`text-xs px-3 py-2 rounded-lg ${orderResult.startsWith("Order filled") || orderResult.startsWith("Closed") ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
                          {orderResult}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Asset Balances */}
                {wallet?.balances && wallet.balances.length > 0 && (
                  <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-4">
                    <p className="text-[10px] uppercase tracking-widest text-slate-600 font-medium mb-3">Asset Balances</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                      {wallet.balances.slice(0, 12).map((b) => (
                        <div key={b.asset} className="bg-white/[0.02] rounded-lg px-3 py-2 border border-white/[0.04]">
                          <p className="text-[10px] text-slate-500 font-medium">{b.asset}</p>
                          <p className="text-sm font-bold font-mono-nums">{b.total.toLocaleString(undefined, { maximumFractionDigits: 4 })}</p>
                          {b.locked > 0 && <p className="text-[9px] text-slate-600 font-mono-nums">Locked: {b.locked.toLocaleString()}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Full Positions Table */}
                {positions.length > 0 ? (
                  <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.04]">
                      <h2 className="text-sm font-bold font-display flex items-center gap-2">
                        All Positions
                        <span className="text-[10px] font-mono-nums bg-[#00f0ff]/10 text-[#00f0ff] px-1.5 py-0.5 rounded">{positions.length}</span>
                      </h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-[9px] text-slate-600 uppercase tracking-widest">
                            <th className="px-4 py-2.5">Symbol</th>
                            <th className="px-4 py-2.5">Side</th>
                            <th className="px-4 py-2.5 text-right">Size</th>
                            <th className="px-4 py-2.5 text-right">Entry</th>
                            <th className="px-4 py-2.5 text-right">Mark</th>
                            <th className="px-4 py-2.5 text-right">PnL</th>
                            <th className="px-4 py-2.5 text-right">ROE%</th>
                            <th className="px-4 py-2.5 text-center">Lev</th>
                            <th className="px-4 py-2.5 text-right">Liq. Price</th>
                            <th className="px-4 py-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {positions.map((p) => (
                            <tr key={p.symbol + p.side} className="border-t border-white/[0.03] hover:bg-[#00f0ff]/[0.02] transition-colors">
                              <td className="px-4 py-2.5 text-sm font-bold font-mono-nums">{p.symbol.replace("USDT", "")}</td>
                              <td className="px-4 py-2.5">
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${p.side === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>{p.side}</span>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <div className="text-xs font-mono-nums text-slate-300">{Math.abs(p.position_amt)} <span className="text-[9px] text-slate-600">{p.symbol.replace("USDT", "")}</span></div>
                                <div className="text-[10px] font-mono-nums text-slate-500">${fmtUsd(Math.abs(p.notional))} USDT</div>
                              </td>
                              <td className="px-4 py-2.5 text-right text-xs font-mono-nums">${fmtUsd(p.entry_price)}</td>
                              <td className="px-4 py-2.5 text-right text-xs font-mono-nums">${fmtUsd(p.mark_price)}</td>
                              <td className={`px-4 py-2.5 text-right text-xs font-bold font-mono-nums ${pnlColor(p.unrealized_pnl)}`}>
                                <div>{p.unrealized_pnl >= 0 ? "+" : ""}${fmtUsd(p.unrealized_pnl)}</div>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <div className="w-12 h-1 bg-white/[0.04] rounded-full overflow-hidden">
                                    <div className={`h-full rounded-full ${p.roe_pct >= 0 ? "bg-[#00ff88]" : "bg-[#ff3366]"}`} style={{ width: `${Math.min(100, Math.abs(p.roe_pct))}%` }} />
                                  </div>
                                  <span className={`text-[10px] font-bold font-mono-nums ${pnlColor(p.roe_pct)}`}>
                                    {p.roe_pct >= 0 ? "+" : ""}{p.roe_pct.toFixed(1)}%
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 text-center">
                                <span className="text-[10px] font-bold text-[#ffaa00] bg-[#ffaa00]/10 px-1.5 py-0.5 rounded-sm font-mono-nums">{p.leverage}x</span>
                              </td>
                              <td className="px-4 py-2.5 text-right text-xs font-mono-nums text-[#ff3366]/60">${fmtUsd(p.liquidation_price)}</td>
                              <td className="px-4 py-2.5 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => setCloseConfirm({ symbol: p.symbol, side: p.side })}
                                    disabled={closingSymbol === p.symbol}
                                    className="text-[9px] font-bold px-2 py-1 rounded bg-[#ff3366]/10 text-[#ff3366] hover:bg-[#ff3366]/20 transition-colors disabled:opacity-30"
                                  >
                                    {closingSymbol === p.symbol ? "..." : "Close"}
                                  </button>
                                  <div className="relative group">
                                    <button className="text-[9px] text-slate-500 hover:text-white px-1 py-1">{"\u22EF"}</button>
                                    <div className="hidden group-hover:block absolute right-0 top-full z-10 bg-[#1a1f2e] border border-white/[0.08] rounded-lg shadow-xl py-1 min-w-[100px]">
                                      {[25, 50, 75].map((pct) => (
                                        <button key={pct} onClick={() => closePartial(p.symbol, p.side, pct)}
                                          className="block w-full text-left px-3 py-1.5 text-[10px] text-slate-400 hover:text-white hover:bg-white/[0.04]">
                                          Close {pct}%
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-12 text-center">
                    <p className="text-slate-600 text-sm">No open positions</p>
                    <p className="text-[10px] text-slate-700 mt-1">Start the bot to begin trading</p>
                  </div>
                )}

                {/* Open Orders (Exchange-Verified) */}
                {openOrders.length > 0 && (
                  <div className="bg-[#0d1117] rounded-xl border border-[#ffaa00]/15 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#ffaa00]/10 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-[#ffaa00] font-display flex items-center gap-2">
                        Open Orders (Exchange)
                        <span className="text-[10px] font-mono-nums bg-[#ffaa00]/10 text-[#ffaa00] px-1.5 py-0.5 rounded">
                          {openOrders.reduce((s, o) => s + o.exchange_order_count, 0)}
                        </span>
                      </h2>
                    </div>
                    <div className="divide-y divide-white/[0.03]">
                      {openOrders.map((pos) => (
                        <div key={pos.symbol + pos.position_side} className="px-4 py-3">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-bold font-mono-nums">{pos.symbol.replace("USDT", "")}</span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${pos.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
                              {pos.direction}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono-nums">qty: {pos.quantity}</span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {pos.exchange_orders.map((o) => (
                              <div
                                key={o.order_id}
                                className={`rounded-lg px-3 py-2 border ${o.type === "SL" ? "bg-[#ff3366]/5 border-[#ff3366]/20" : "bg-[#00ff88]/5 border-[#00ff88]/20"}`}
                              >
                                <div className="flex items-center gap-1.5">
                                  <span className={`text-[9px] font-bold ${o.type === "SL" ? "text-[#ff3366]" : "text-[#00ff88]"}`}>
                                    {o.type === "SL" ? "SL" : "TP"}
                                  </span>
                                  <span className="text-[9px] text-slate-600">{o.status}</span>
                                </div>
                                <p className="text-xs font-mono-nums mt-1">${fmtUsd(o.trigger_price)}</p>
                                <p className="text-[10px] text-slate-500 font-mono-nums">qty: {o.quantity}</p>
                              </div>
                            ))}
                            {pos.exchange_order_count === 0 && (
                              <div className="col-span-4 text-[10px] text-[#ff3366]/60">No orders on exchange — verify loop will fix</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══════════════════════════════════════════════════ */}
            {/*  TAB: Trades                                       */}
            {/* ══════════════════════════════════════════════════ */}
            {tab === "trades" && (
              <div className="space-y-4 animate-fade-in">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold font-display">Trade History</h2>
                  {trades.length > 0 && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Filter..."
                        value={tradeFilter}
                        onChange={(e) => setTradeFilter(e.target.value.toUpperCase())}
                        className="bg-[#0d1117] border border-white/[0.06] rounded-lg px-3 py-1.5 text-xs w-28 font-mono-nums focus:border-[#00f0ff]/30 focus:outline-none transition-colors"
                      />
                      {tradeFilter && (
                        <button onClick={() => setTradeFilter("")} className="text-xs text-slate-600 hover:text-white transition-colors">&#10005;</button>
                      )}
                    </div>
                  )}
                </div>
                {trades.length === 0 ? (
                  <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-12 text-center">
                    <p className="text-slate-600">No trades yet</p>
                    <p className="text-[10px] text-slate-700 mt-1">Start the bot to begin trading</p>
                  </div>
                ) : (
                  <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-[9px] text-slate-600 uppercase tracking-widest border-b border-white/[0.04]">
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
                  </div>
                )}
              </div>
            )}

            {/* ══════════════════════════════════════════════════ */}
            {/*  TAB: Signals                                      */}
            {/* ══════════════════════════════════════════════════ */}
            {tab === "signals" && (
              <div className="space-y-4 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold font-display">AI Signals</h2>
                    <p className="text-[10px] text-slate-600 mt-0.5 font-mono-nums">
                      {swarmSignals.length} signals
                      {!isRealtime && (
                        <span className="text-[#ffaa00] ml-2">
                          ({delayMs >= 3600000 ? "1h" : `${Math.round(delayMs / 60000)}m`} delay — <a href="/pricing" className="underline hover:text-[#ffaa00]/80">upgrade</a>)
                        </span>
                      )}
                    </p>
                  </div>
                  {isRunning && (
                    <span className="flex items-center gap-1.5 text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88] px-2 py-1 rounded-full border border-[#00ff88]/20">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
                      Auto-trading
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(["all", "approved", "rejected", "pending", "executed"] as const).map((f) => {
                    const cnt = f === "all" ? swarmSignals.length : swarmSignals.filter((s) => s.status === f).length;
                    return (
                      <button key={f} onClick={() => setSignalFilter(f)}
                        className={`px-3 py-1.5 text-[10px] font-medium rounded transition-colors font-display ${signalFilter === f ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20" : "bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:text-slate-300"}`}>
                        {f.charAt(0).toUpperCase() + f.slice(1)}
                        {cnt > 0 && <span className="ml-1 font-mono-nums">{cnt}</span>}
                      </button>
                    );
                  })}
                </div>

                <SignalFeed
                  signals={signalFilter === "all" ? swarmSignals : swarmSignals.filter((s) => s.status === signalFilter)}
                  livePrices={tickers}
                />
              </div>
            )}

            {/* ══════════════════════════════════════════════════ */}
            {/*  TAB: Scan                                         */}
            {/* ══════════════════════════════════════════════════ */}
            {tab === "scan" && (
              <div className="space-y-5 animate-fade-in">
                <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-5">
                  <h2 className="text-sm font-bold font-display mb-4">Scan for EW+SMC Setups</h2>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2 font-medium">Symbols ({scanSymbols.length})</label>
                      <div className="flex flex-wrap gap-1.5">
                        {AVAILABLE_SYMBOLS.map((s) => (
                          <button key={s} type="button" onClick={() => setScanSymbols(toggleItem(scanSymbols, s))}
                            className={`px-2.5 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${scanSymbols.includes(s) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-600 hover:border-white/10"}`}
                          >{s}</button>
                        ))}
                      </div>
                      <div className="flex gap-3 mt-2">
                        <button type="button" onClick={() => setScanSymbols([...AVAILABLE_SYMBOLS])} className="text-[10px] text-[#00f0ff] hover:text-[#00d4e0] font-medium">Select All</button>
                        <button type="button" onClick={() => setScanSymbols(["BTC", "ETH"])} className="text-[10px] text-slate-600 hover:text-slate-400">Reset</button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2 font-medium">Timeframes</label>
                      <div className="flex flex-wrap gap-1.5">
                        {AVAILABLE_TIMEFRAMES.map((tf) => (
                          <button key={tf.value} type="button" onClick={() => setScanTimeframes(toggleItem(scanTimeframes, tf.value))}
                            className={`px-3 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${scanTimeframes.includes(tf.value) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-600 hover:border-white/10"}`}
                          >{tf.label}</button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button onClick={handleScan} disabled={scanning || scanSymbols.length === 0 || scanTimeframes.length === 0}
                        className="px-5 py-2 bg-[#00f0ff] hover:bg-[#00d4e0] disabled:bg-slate-800 disabled:text-slate-600 text-black font-bold rounded-lg transition-colors text-sm font-display">
                        {scanning ? `Scanning ${scanSymbols.length}x${scanTimeframes.length}...` : `Scan (${scanSymbols.length * scanTimeframes.length} pairs)`}
                      </button>
                      {scanResult.length > 0 && (
                        <span className="text-[10px] text-slate-500 font-mono-nums">{scanResult.reduce((sum, r) => sum + r.setup_count, 0)} setups found</span>
                      )}
                    </div>
                  </div>
                </div>

                {scanResult.length > 0 && (
                  <div className="space-y-4">
                    <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-4 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-slate-600 uppercase tracking-widest">Total Setups</p>
                        <p className="text-2xl font-bold text-[#00f0ff] font-mono-nums">{scanResult.reduce((sum, r) => sum + r.setup_count, 0)}</p>
                      </div>
                      <div className="text-right text-[10px] text-slate-600 font-mono-nums">
                        <p>Scanned: {scanResult.length}</p>
                        <p>With setups: {scanResult.filter((r) => r.setup_count > 0).length}</p>
                      </div>
                    </div>
                    {scanResult.filter((r) => r.setups.length > 0).map((result, ri) => (
                      <div key={ri}>
                        <h3 className="text-sm font-bold text-slate-400 mb-2 font-display">
                          {result.symbol} <span className="text-slate-600">· {result.timeframe}</span>
                          <span className="text-[10px] text-slate-600 ml-2 font-mono-nums">({result.setup_count})</span>
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {result.setups.map((s, i) => <SetupCard key={`${ri}-${i}`} setup={s} />)}
                        </div>
                      </div>
                    ))}
                    {scanResult.filter((r) => r.setups.length > 0).length === 0 && (
                      <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-12 text-center">
                        <p className="text-slate-600">No setups found</p>
                        <p className="text-[10px] text-slate-700 mt-1">Try different timeframes or wait for market conditions to change</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ══════════════════════════════════════════════════ */}
            {/*  TAB: Settings                                     */}
            {/* ══════════════════════════════════════════════════ */}
            {tab === "settings" && (
              <div className="space-y-5 animate-fade-in">
                <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-5">
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-sm font-bold font-display">Bot Control</h2>
                    {isRunning && (
                      <span className="flex items-center gap-1.5 text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88] px-2 py-1 rounded-full">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
                        RUNNING
                      </span>
                    )}
                  </div>

                  {!isRunning ? (
                    /* ── Start Config ─────────────────────── */
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-1">Mode</label>
                          <select value={mode} onChange={(e) => setMode(e.target.value)} className="w-full bg-[#080c14] border border-white/[0.06] rounded-lg px-3 py-2 text-sm focus:border-[#00f0ff]/30 focus:outline-none">
                            <option value="paper">Paper Trading</option>
                            <option value="live">Live Trading</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-1">
                            Portfolio
                            {wallet && <span className="text-[#00ff88] ml-1 normal-case">Binance {wallet.testnet ? "Demo" : "Live"}</span>}
                          </label>
                          <div className="relative">
                            <input type="number" value={portfolio} readOnly className="w-full bg-[#080c14] border border-[#00ff88]/20 rounded-lg px-3 py-2 text-sm text-[#00ff88] cursor-not-allowed font-mono-nums" />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] text-slate-600 font-mono-nums">auto</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2">Symbols ({symbols.length})</label>
                        <div className="flex flex-wrap gap-1.5">
                          {AVAILABLE_SYMBOLS.map((s) => (
                            <button key={s} type="button" onClick={() => setSymbols(toggleItem(symbols, s))}
                              className={`px-2.5 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${symbols.includes(s) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-600 hover:border-white/10"}`}
                            >{s}</button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2">Timeframes</label>
                        <div className="flex flex-wrap gap-1.5">
                          {AVAILABLE_TIMEFRAMES.map((tf) => (
                            <button key={tf.value} type="button" onClick={() => setTimeframes(toggleItem(timeframes, tf.value))}
                              className={`px-3 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${timeframes.includes(tf.value) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-600 hover:border-white/10"}`}
                            >{tf.label}</button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-1">Market Type</label>
                          <select value={marketType} onChange={(e) => setMarketType(e.target.value)} className="w-full bg-[#080c14] border border-white/[0.06] rounded-lg px-3 py-2 text-sm focus:border-[#00f0ff]/30 focus:outline-none">
                            <option value="futures">USD-M Futures</option>
                            <option value="spot">Spot</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-1">
                            Leverage <span className="text-[#ffaa00] font-mono-nums">{leverage}x</span>
                          </label>
                          <input type="range" min="1" max={marketType === "futures" ? "125" : "1"} step="1" value={leverage} onChange={(e) => setLeverage(e.target.value)} disabled={marketType === "spot"} className="w-full accent-[#00f0ff]" />
                          <div className="flex justify-between text-[9px] text-slate-700 mt-1 font-mono-nums">
                            <span>1x</span>
                            {marketType === "futures" && <><span>5x</span><span>10x</span><span>20x</span><span>50x</span><span>125x</span></>}
                          </div>
                        </div>
                      </div>

                      {/* Toggle */}
                      <div className="flex items-center justify-between rounded-lg bg-white/[0.02] border border-white/[0.04] px-4 py-3">
                        <div>
                          <p className="text-sm font-medium font-display">Auto Quote Selection</p>
                          <p className="text-[10px] text-slate-600 mt-0.5">Pick USDT or USDC pair by 24h volume</p>
                        </div>
                        <button type="button" title="Toggle" onClick={() => setAutoQuoteSelect(!autoQuoteSelect)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${autoQuoteSelect ? "bg-[#00f0ff]" : "bg-slate-700"}`}>
                          <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${autoQuoteSelect ? "translate-x-6" : "translate-x-1"}`} />
                        </button>
                      </div>

                      {/* Hedge Mode Toggle — only for futures */}
                      {marketType === "futures" && (
                        <div className="flex items-center justify-between rounded-lg bg-white/[0.02] border border-white/[0.04] px-4 py-3">
                          <div>
                            <p className="text-sm font-medium font-display">Hedge Mode</p>
                            <p className="text-[10px] text-slate-600 mt-0.5">Enable defensive hedging — auto counter-positions on high funding rate or drawdown</p>
                          </div>
                          <button type="button" title="Toggle Hedge Mode" onClick={() => setHedgeMode(!hedgeMode)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${hedgeMode ? "bg-[#00f0ff]" : "bg-slate-700"}`}>
                            <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${hedgeMode ? "translate-x-6" : "translate-x-1"}`} />
                          </button>
                        </div>
                      )}

                      {/* Setup Types */}
                      <div>
                        <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2">Setup Types</label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { id: "wave3_ob_entry", label: "Wave 3 OB" },
                            { id: "wave5_reversal", label: "Wave 5 Rev" },
                            { id: "corrective_fvg", label: "Corrective FVG" },
                            { id: "breaker_wave", label: "Breaker Wave" },
                          ].map((s) => (
                            <button key={s.id} onClick={() => toggleSetup(s.id)} className={`text-[10px] px-3 py-1.5 rounded border font-bold transition-colors ${cfgEnabledSetups.includes(s.id) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-600"}`}>
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Indicators */}
                      <div>
                        <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2">Indicators</label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { id: "elliott_wave", label: "Elliott Wave" },
                            { id: "smc", label: "SMC" },
                            { id: "rsi", label: "RSI" },
                            { id: "bollinger", label: "Bollinger" },
                            { id: "support_resistance", label: "S/R" },
                          ].map((ind) => (
                            <button key={ind.id} onClick={() => toggleIndicator(ind.id)} className={`text-[10px] px-3 py-1.5 rounded border font-bold transition-colors ${cfgEnabledIndicators.includes(ind.id) ? "bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]" : "bg-white/[0.02] border-white/[0.04] text-slate-600"}`}>
                              {ind.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Confluence */}
                      <div className="rounded-lg border border-purple-500/10 bg-purple-500/5 p-4 space-y-3">
                        <label className="block text-[10px] font-bold text-purple-400 uppercase tracking-widest">Confluence Mode</label>
                        <div className="grid grid-cols-3 gap-2">
                          {(["AND", "OR", "THRESHOLD"] as const).map((m) => (
                            <button key={m} type="button" onClick={() => setCfgConfluenceMode(m)}
                              className={`px-2.5 py-2 rounded text-[10px] font-bold transition-all ${cfgConfluenceMode === m ? "bg-purple-500/20 border-purple-500/40 text-purple-400 border" : "bg-white/[0.02] border border-white/[0.04] text-slate-500 hover:bg-white/[0.04]"}`}>
                              {m}
                            </button>
                          ))}
                        </div>
                        {cfgConfluenceMode === "THRESHOLD" && (
                          <div className="flex items-center gap-2">
                            <input type="range" min="1" max={cfgEnabledIndicators.length || 5} step="1" value={cfgMinConfluence} onChange={(e) => setCfgMinConfluence(e.target.value)} className="flex-1 accent-purple-500" />
                            <span className="text-sm font-bold text-purple-400 font-mono-nums w-8 text-center">{cfgMinConfluence}</span>
                            <span className="text-[10px] text-slate-600 font-mono-nums">/ {cfgEnabledIndicators.length}</span>
                          </div>
                        )}
                      </div>

                      {/* Mode warning */}
                      {mode === "live" && (
                        <div className={`border rounded-lg p-3 ${balance?.testnet ? "bg-[#ffaa00]/5 border-[#ffaa00]/20" : "bg-[#ff3366]/5 border-[#ff3366]/20"}`}>
                          <p className={`text-[10px] font-medium ${balance?.testnet ? "text-[#ffaa00]" : "text-[#ff3366]"}`}>
                            {balance?.testnet ? "TESTNET: Demo account, no real money." : "LIVE MODE: Real orders via Binance API."}
                          </p>
                        </div>
                      )}

                      <button onClick={handleStart} disabled={starting}
                        className="w-full sm:w-auto px-6 py-2.5 bg-[#00ff88] hover:bg-[#00e07a] disabled:bg-slate-800 disabled:text-slate-600 text-black font-bold rounded-lg transition-colors font-display">
                        {starting ? "Starting..." : "Start Bot"}
                      </button>
                    </div>
                  ) : (
                    /* ── Running Config ─────────────────────── */
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-2 text-[10px]">
                        <span className="bg-white/[0.04] px-3 py-1.5 rounded font-mono-nums">Mode: <span className="font-bold text-[#00f0ff]">{status?.mode?.toUpperCase()}</span></span>
                        <span className="bg-white/[0.04] px-3 py-1.5 rounded font-mono-nums">Symbols: <span className="text-slate-400">{status?.symbols?.length ?? 0}</span></span>
                        <span className="bg-white/[0.04] px-3 py-1.5 rounded font-mono-nums">TF: <span className="text-slate-400">{status?.timeframes?.join(", ")}</span></span>
                        {(status?.config?.leverage ?? 1) > 1 && (
                          <span className="bg-[#ffaa00]/10 border border-[#ffaa00]/20 px-3 py-1.5 rounded text-[#ffaa00] font-bold font-mono-nums">{status?.config?.leverage}x</span>
                        )}
                        {status?.config?.hedge_mode && (
                          <span className="bg-[#00f0ff]/10 border border-[#00f0ff]/20 px-3 py-1.5 rounded text-[#00f0ff] font-bold">HEDGE</span>
                        )}
                      </div>

                      {/* Live Settings */}
                      <div className="bg-[#080c14] rounded-lg border border-[#00f0ff]/10 p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[10px] font-bold text-[#00f0ff] uppercase tracking-widest font-display">Live Settings (Hot Reload)</h3>
                          {configSaved && <span className="text-[10px] text-[#00ff88] font-bold">Saved!</span>}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {[
                            { label: "Min Confidence", value: cfgMinConfidence, set: setCfgMinConfidence, step: "0.05", min: "0", max: "1" },
                            { label: "Min R:R", value: cfgMinRR, set: setCfgMinRR, step: "0.1", min: "0.5" },
                            { label: "Risk %/Trade", value: cfgRiskPct, set: setCfgRiskPct, step: "0.5", min: "0.1", max: "10" },
                            { label: "Position %", value: cfgMaxPosPct, set: setCfgMaxPosPct, step: "1", min: "1", max: "50" },
                            { label: "Reserved %", value: cfgReservedPct, set: setCfgReservedPct, step: "5", min: "0", max: "80" },
                            { label: "Scan Interval (s)", value: cfgScanInterval, set: setCfgScanInterval, step: "60", min: "60" },
                            { label: "Max Daily", value: cfgMaxDaily, set: setCfgMaxDaily, min: "1", max: "50" },
                            { label: "Max Positions", value: cfgMaxPositions, set: setCfgMaxPositions, min: "1", max: "200" },
                            { label: "Max Drawdown %", value: cfgMaxDrawdown, set: setCfgMaxDrawdown, step: "0.5", min: "1", max: "100" },
                            { label: "Monthly Target %", value: cfgMonthlyTarget, set: setCfgMonthlyTarget, step: "0.5", min: "0", max: "100" },
                          ].map((field) => (
                            <div key={field.label}>
                              <label className="block text-[9px] text-slate-600 uppercase tracking-wider mb-1">{field.label}</label>
                              <input type="number" step={field.step} min={field.min} max={field.max} value={field.value} onChange={(e) => field.set(e.target.value)}
                                className="w-full bg-[#0d1117] border border-white/[0.06] rounded px-2.5 py-1.5 text-xs font-mono-nums focus:border-[#00f0ff]/30 focus:outline-none" />
                            </div>
                          ))}
                        </div>

                        <button onClick={handleSaveConfig} disabled={savingConfig}
                          className="px-5 py-2 bg-[#00f0ff] hover:bg-[#00d4e0] disabled:bg-slate-800 disabled:text-slate-600 text-black font-bold rounded-lg transition-colors text-xs font-display">
                          {savingConfig ? "Saving..." : "Apply Settings"}
                        </button>
                      </div>

                      <AlertDialog open={killSwitchDialogOpen} onOpenChange={setKillSwitchDialogOpen}>
                        <AlertDialogTrigger
                          render={
                            <button
                              disabled={stopping}
                              className="w-full sm:w-auto px-6 py-2.5 bg-[#ff3366] hover:bg-[#e02d5a] disabled:bg-slate-800 disabled:text-slate-600 text-white font-bold rounded-lg transition-colors font-display"
                            />
                          }
                        >
                          {stopping ? "Stopping..." : "Kill Switch"}
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{"Kill Switch'i Aktifleştir"}</AlertDialogTitle>
                            <AlertDialogDescription>
                              {"Tüm botlar durdurulacak ve açık emirler iptal edilecek. Bu işlem geri alınamaz."}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>{"İptal"}</AlertDialogCancel>
                            <AlertDialogAction
                              variant="destructive"
                              onClick={() => { setKillSwitchDialogOpen(false); handleStop(); }}
                            >
                              {"Kill Switch'i Aktifleştir"}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* Close Confirmation Modal */}
        {closeConfirm && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center" onClick={() => setCloseConfirm(null)}>
            <div className="bg-[#0d1117] border border-white/[0.08] rounded-xl p-6 max-w-sm mx-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-sm font-bold mb-3">Close Position</h3>
              <p className="text-xs text-slate-400 mb-4">
                Close entire <span className="text-white font-bold">{closeConfirm.symbol}</span>{" "}
                <span className={closeConfirm.side === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"}>{closeConfirm.side}</span> position?
              </p>
              <div className="flex gap-2">
                <button onClick={() => setCloseConfirm(null)} className="flex-1 py-2 rounded-lg text-xs bg-white/[0.04] text-slate-400 hover:bg-white/[0.08]">Cancel</button>
                <button onClick={() => closePosition(closeConfirm.symbol, closeConfirm.side)}
                  className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#ff3366]/20 text-[#ff3366] hover:bg-[#ff3366]/30">
                  Close Position
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Status Bar ──────────────────────────────────── */}
        <div className="mt-6 flex items-center justify-between text-[9px] text-slate-700 border-t border-white/[0.04] pt-3 font-mono-nums">
          <div className="flex items-center gap-4">
            <span>WS: {wsStatus}</span>
            <span>Binance: {binanceStatus}</span>
            <span>Bot: {isRunning ? "running" : "stopped"}</span>
          </div>
          <span>Auto-refresh: 10s</span>
        </div>
      </div>
    </div>
  );
}
