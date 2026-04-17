/**
 * Shared trading type definitions — single source of truth.
 *
 * Consolidates types from:
 * - app/(platform)/bot/bot-types.ts (bot status, positions, orders, wallet)
 * - types/swarm.ts (agent swarm, signals, consensus)
 *
 * Both original files re-export from here for backward compatibility.
 */

/* ================================================================== */
/*  Bot & Position Types                                                */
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

export type EngineStatus = "online" | "offline" | "degraded" | "unknown";

export interface EngineHealth {
  status: EngineStatus;
  lastChecked: Date;
  lastSuccessful: Date | null;
  consecutiveFailures: number;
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

export interface StartBotConfig extends Record<string, unknown> {
  cooperative_mode?: boolean;
  hedge_max_positions?: number;
  hedge_scan_interval?: number;
  hedge_sl_pct?: number;
  hedge_tp_pct?: number;
}

/* ================================================================== */
/*  Swarm & Signal Types                                                */
/* ================================================================== */

export type AgentStatus = "alive" | "degraded" | "dead";
export type SignalDirection = "LONG" | "SHORT" | "NEUTRAL";
export type SignalStatus = "pending" | "approved" | "rejected" | "executed" | "expired";
export type VoteType = "approve" | "reject" | "abstain";

export interface AgentInfo {
  name: string;
  role: string;
  status: AgentStatus;
  last_heartbeat: string | null;
  scan_interval: number;
  signals_generated: number;
  active_tasks?: number;
}

export interface SwarmStatus {
  agents: AgentInfo[];
  total_signals_today: number;
  active_positions: number;
  kill_switch_active: boolean;
  last_scan: string | null;
}

export interface TradingSignal {
  id: number;
  symbol: string;
  direction: SignalDirection;
  confidence: number;
  source_agent: string;
  status: SignalStatus;
  entry_price: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  risk_reward: number | null;
  timeframe: string;
  created_at: string;
  sentiment_momentum?: number | null;
}

export interface ConsensusVote {
  agent_name: string;
  vote: VoteType;
  confidence: number;
  reasoning: Record<string, unknown>;
  created_at: string;
}

export interface PortfolioSnapshot {
  date: string;
  total_value: number;
  total_pnl: number;
  total_pnl_pct: number;
  win_rate: number | null;
  sharpe_ratio: number | null;
  max_drawdown: number | null;
}

export interface Position {
  id: number;
  symbol: string;
  side: "LONG" | "SHORT";
  entry_price: number;
  current_price: number | null;
  quantity: number;
  leverage: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number;
  stop_loss: number | null;
  take_profit: number | null;
  strategy_id: string;
  status: string;
  opened_at: string;
}

export interface PerformanceData {
  strategy_id: string;
  days: number;
  data: PortfolioSnapshot[];
}
