import { fetcher, postApi } from "@/lib/fetcher";

/* ================================================================== */
/*  Types                                                               */
/* ================================================================== */

export interface BotStatus {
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
  kill_switch_reason?: string | null;
  kill_switch_activated_at?: string | null;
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
  telegram_connected?: boolean;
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
  cooperative_mode?: boolean;
  setup_grade_distribution?: {
    A: number;
    B: number;
    C: number;
    rejected: number;
  };
  rejection_reasons?: Record<string, number>;
  avg_confidence_24h?: number;
  avg_risk_reward_24h?: number;
  hedge?: {
    is_running: boolean;
    active_hedges: number;
    hedge_pnl: number;
    market_regime: "TRENDING" | "RANGING" | "TRANSITION";
    regime_adx: number;
  };
  combined?: {
    total_pnl: number;
    total_positions: number;
    shared_wallet_allocated: number;
    shared_wallet_available: number;
  };
}

export interface PendingOrderData {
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

export interface BinanceBalance {
  configured: boolean;
  testnet: boolean;
  balances?: { asset: string; free: number; locked: number; total: number }[];
  error?: string;
}

export interface WalletPosition {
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
  source?: "ew-smc" | "hedge";
}

export interface ExchangeOrder {
  type: string;
  order_id: number;
  trigger_price: number;
  quantity: number;
  status: string;
  position_side: string;
}

export interface PositionOrders {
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
  source?: "ew-smc" | "hedge";
}

export interface WalletData {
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

export interface Trade {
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
  source?: "ew-smc" | "hedge";
}

export interface ScanResult {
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

export interface SetupResult {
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

export interface BotConfig {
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
  binance_testnet?: boolean;
}

export type TabKey = "overview" | "positions" | "trades" | "signals" | "scan" | "settings";

/* ================================================================== */
/*  Engine health                                                        */
/* ================================================================== */

export type EngineStatus = "online" | "offline" | "degraded" | "unknown";

export interface EngineHealth {
  status: EngineStatus;
  lastChecked: Date;
  lastSuccessful: Date | null;
  consecutiveFailures: number;
}

let _engineHealth: EngineHealth = {
  status: "unknown",
  lastChecked: new Date(),
  lastSuccessful: null,
  consecutiveFailures: 0,
};

export function getEngineHealth(): EngineHealth {
  return { ..._engineHealth };
}

function _recordSuccess() {
  _engineHealth = {
    status: "online",
    lastChecked: new Date(),
    lastSuccessful: new Date(),
    consecutiveFailures: 0,
  };
}

function _recordFailure() {
  const prev = _engineHealth;
  const failures = prev.consecutiveFailures + 1;
  _engineHealth = {
    status: failures >= 3 ? "offline" : "degraded",
    lastChecked: new Date(),
    lastSuccessful: prev.lastSuccessful,
    consecutiveFailures: failures,
  };
}

/* ================================================================== */
/*  Retry + exponential backoff fetch                                   */
/* ================================================================== */

interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

async function fetchWithRetry(
  url: string,
  options?: RequestInit & RetryOptions,
): Promise<Response> {
  const { maxAttempts = 2, baseDelayMs = 300, signal, ...fetchOpts } = options ?? {};

  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    try {
      const res = await fetch(url, { ...fetchOpts, signal });
      if (res.ok) {
        _recordSuccess();
        return res;
      }
      // 4xx are not retried — only network/5xx
      if (res.status < 500) return res;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
      if (signal?.aborted) throw err;
    }
    if (attempt < maxAttempts - 1) {
      const delay = baseDelayMs * 2 ** attempt;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  _recordFailure();
  throw lastError;
}

/* ================================================================== */
/*  API helpers                                                         */
/* ================================================================== */

export async function fetchBotStatus(): Promise<BotStatus | null> {
  try {
    const data = await fetcher<BotStatus>("/api/bot?action=status");
    _recordSuccess();
    return data;
  } catch {
    _recordFailure();
    return null;
  }
}

export async function fetchTrades(): Promise<Trade[]> {
  try {
    const data = await fetcher<{ trades?: Trade[] }>("/api/bot?action=trades");
    _recordSuccess();
    return data.trades || [];
  } catch {
    return [];
  }
}

export async function fetchBalance(): Promise<BinanceBalance | null> {
  try {
    const data = await fetcher<BinanceBalance>("/api/bot?action=balance");
    _recordSuccess();
    return data;
  } catch {
    return null;
  }
}

export async function fetchWallet(): Promise<WalletData | null> {
  try {
    const data = await fetcher<WalletData>("/api/bot?action=wallet");
    _recordSuccess();
    return data;
  } catch {
    return null;
  }
}

export async function fetchOpenOrders(): Promise<PositionOrders[]> {
  try {
    const data = await fetcher<{ orders?: PositionOrders[] }>("/api/bot?action=open-orders");
    _recordSuccess();
    return data.orders || [];
  } catch {
    return [];
  }
}

export async function fetchAlgoOrders(): Promise<AlgoOrder[]> {
  try {
    const data = await fetcher<{ orders?: AlgoOrder[] }>("/api/bot?action=algo-orders");
    _recordSuccess();
    return data.orders || [];
  } catch {
    _recordFailure();
    return [];
  }
}

export interface StartBotConfig extends Record<string, unknown> {
  cooperative_mode?: boolean;
  hedge_max_positions?: number;
  hedge_scan_interval?: number;
  hedge_sl_pct?: number;
  hedge_tp_pct?: number;
}

export async function startBot(config: StartBotConfig): Promise<boolean> {
  try {
    await postApi("/api/bot?action=start", config);
    return true;
  } catch {
    return false;
  }
}

export async function stopBot(): Promise<Record<string, unknown> | null> {
  try {
    return await postApi<Record<string, unknown>>("/api/bot?action=stop", {});
  } catch {
    return null;
  }
}

export async function scanSetups(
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
        const res = await fetchWithRetry(`/api/bot?action=scan&symbol=${symbol}&timeframe=${timeframe}`);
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

export async function fetchConfig(): Promise<BotConfig | null> {
  try {
    return await fetcher<BotConfig>("/api/bot?action=config");
  } catch {
    return null;
  }
}

export async function updateConfig(updates: Partial<BotConfig>): Promise<BotConfig | null> {
  try {
    const data = await postApi<{ config?: BotConfig }>("/api/bot?action=config", updates);
    return data.config || null;
  } catch {
    return null;
  }
}

/* ================================================================== */
/*  Helpers                                                             */
/* ================================================================== */

export const AVAILABLE_SYMBOLS = [
  "BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "AVAX", "DOT", "MATIC",
  "LINK", "UNI", "ATOM", "LTC", "FIL", "APT", "ARB", "OP", "SUI", "NEAR",
  "PEPE", "WIF", "FET", "RENDER", "INJ", "SEI", "TIA", "JUP", "STX", "IMX",
  "BONK", "FLOKI", "AAVE", "MKR", "GRT", "SAND", "MANA", "AXS", "GALA", "ENS",
  "CRV", "DYDX", "1INCH", "COMP", "SNX", "SUSHI", "YFI", "BAL", "ZRX", "ALGO",
];

export const AVAILABLE_TIMEFRAMES = [
  { value: "1m", label: "1m" },
  { value: "5m", label: "5m" },
  { value: "15m", label: "15m" },
  { value: "30m", label: "30m" },
  { value: "1h", label: "1h" },
  { value: "4h", label: "4h" },
  { value: "1d", label: "1D" },
];

export function toggleItem(arr: string[], item: string): string[] {
  return arr.includes(item) ? arr.filter((v) => v !== item) : [...arr, item];
}

export function fmtUsd(n: number, decimals = 2): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function pnlColor(n: number): string {
  return n >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";
}

export function pnlBg(n: number): string {
  return n >= 0 ? "bg-[#00ff88]/10" : "bg-[#ff3366]/10";
}

export interface AlgoOrder {
  algo_id: string;
  symbol: string;
  side: string;
  position_side: string;
  type: string;
  quantity: number;
  trigger_price: number;
  status: string;
  created_at: string;
}

export interface SealedOrderData {
  trade_id: string;
  symbol: string;
  position_side: "LONG" | "SHORT" | "BOTH";
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  take_profit_2: number;
  sl_quantity: number;
  tp1_quantity: number;
  tp2_quantity: number;
  tp1_filled: boolean;
  tp2_filled: boolean;
  sealed_at: string | null;
  sealed_by: string;
  setup_type: string;
  bot_name: string;
  confidence: number;
  entry_time: number | null;
  position_size_usdt: number;
  quantity: number;
}
