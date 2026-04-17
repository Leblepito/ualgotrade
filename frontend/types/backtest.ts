// ── AI Engine indicator-backtest response types (snake_case) ──────

export interface AIEngineBacktestTrade {
  date: string;
  symbol: string;
  side: "LONG" | "SHORT";
  entry: number;
  exit: number;
  pnl: number;
  pnl_pct?: number;
  duration?: string;
  duration_bars?: number;
  exit_reason?: string;
  indicators?: string[];
  sl?: number;
  tp?: number;
}

export interface AIEngineBacktestResult {
  data_source: string;
  symbol: string;
  timeframe: string;
  period: string;
  candle_count?: number;
  initial_capital: number;
  final_equity: number;
  total_return: number;
  total_trades: number;
  win_rate: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  max_drawdown: number;
  profit_factor: number;
  avg_win_loss_ratio?: number;
  calmar_ratio?: number;
  avg_win_pct?: number;
  avg_loss_pct?: number;
  monthly_returns?: { period: number; return_pct: number }[];
  equity_curve: { i: number; equity: number }[];
  trade_log: AIEngineBacktestTrade[];
  indicator_stats?: Record<string, { signals: number; win_rate: number }>;
  execution_time_ms?: number;
  /** A-F grade based on Sharpe, PF, MaxDD, WinRate */
  grade?: "A" | "B" | "C" | "D" | "F";
  /** DEPLOY | PAPER_TRADE | OPTIMIZE | REJECT */
  verdict?: "DEPLOY" | "PAPER_TRADE" | "OPTIMIZE" | "REJECT";
}

export interface AIEngineStrategyBacktestResult {
  /** From backtest_engine.py — LLM strategy backtest */
  total_return: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  calmar_ratio?: number;
  max_drawdown: number;
  win_rate: number;
  total_trades: number;
  profit_factor: number;
  avg_win_pct?: number;
  avg_loss_pct?: number;
  monthly_returns?: { period: number; return_pct: number }[];
  equity_curve: { i: number; equity: number }[];
  trade_log: { entry_price: number; exit_price: number; pnl: number; pnl_pct: number; win: boolean; side: string; bar: number }[];
  final_equity: number;
  execution_time_ms: number;
  grade?: "A" | "B" | "C" | "D" | "F";
  verdict?: "DEPLOY" | "PAPER_TRADE" | "OPTIMIZE" | "REJECT";
}

// ── C# Backend backtest types (camelCase) ────────────────────────

export interface MultiIndicatorStrategy {
  strategies: IndicatorStrategy[];
  confluenceMode: "AND" | "OR" | "THRESHOLD";
  minConfluence: number;
}

export interface BacktestRequest {
  symbol: string;
  timeframe: string;
  startDate: string;
  endDate: string;
  initialWallet: number;
  stopLossPercent: number;
  takeProfitPercent: number;
  makerFee: number;
  takerFee: number;
  positionSizePercent: number;
  strategy: IndicatorStrategy;
  multiStrategy?: MultiIndicatorStrategy;
}

export interface IndicatorStrategy {
  indicatorType: string;
  signalType: string;
  parameters: Record<string, number | boolean | string>;
}

export interface BacktestResult {
  initialBalance: number;
  finalBalance: number;
  totalPnL: number;
  totalPnLPercent: number;
  winRate: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  sharpeRatio: number;
  profitFactor: number;
  averageWin: number;
  averageLoss: number;
  averageWinPercent: number;
  averageLossPercent: number;
  largestWin: number;
  largestLoss: number;
  totalFeesPaid: number;
  averageHoldingPeriod: string;

  trades: TradeRecord[];

  equityCurve: EquityPoint[];

  symbol: string;
  timeframe: string;
  startDate: string;
  endDate: string;
  strategyUsed: string;
}

export interface TradeRecord {
  id: number;
  direction: "LONG" | "SHORT";
  entryDate: string;
  entryPrice: number;
  exitDate: string;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  positionSize: number;
  quantity: number;
  pnL: number;
  pnLPercent: number;
  fees: number;
  exitReason: "TP" | "SL" | "Signal" | "EndOfData";
  balanceAfter: number;
  signalSource: string;
  holdingPeriodMinutes: number;
}

export interface EquityPoint {
  timestamp: number;
  date: string;
  balance: number;
  drawdown: number;
  drawdownPercent: number;
}

export interface StrategyOption {
  id: string;
  name: string;
  description: string;
}

export interface IndicatorInfo {
  id: string;
  name: string;
  strategies: StrategyOption[];
  defaultParameters: Record<string, number | boolean | string>;
}

export interface SymbolInfo {
  id: string;
  name: string;
  type: string;
}

export interface TimeframeInfo {
  id: string;
  name: string;
  minutes: number;
}

export interface DefaultSettings {
  symbol: string;
  timeframe: string;
  startDate: string;
  endDate: string;
  initialWallet: number;
  stopLossPercent: number;
  takeProfitPercent: number;
  makerFee: number;
  takerFee: number;
  positionSizePercent: number;
  strategy: IndicatorStrategy;
}

export interface BacktestFormState {
  symbol: string;
  timeframe: string;
  startDate: string;
  endDate: string;
  initialWallet: string;
  stopLossPercent: string;
  takeProfitPercent: string;
  makerFee: string;
  takerFee: string;
  positionSizePercent: string;
  indicatorType: string;
  signalType: string;
  parameters: Record<string, string>;
  // Multi-indicator mode
  backtestMode: "single" | "multi";
  multiStrategies: { indicatorType: string; signalType: string }[];
  confluenceMode: "AND" | "OR" | "THRESHOLD";
  minConfluence: string;
}

export interface ApiError {
  error: string;
}

function utcDateInputValue(daysOffset: number): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysOffset));
  return d.toISOString().slice(0, 10);
}

export function formatCurrency(value: number, decimals = 2): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number, decimals = 2): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(dateString));
}

export function formatShortDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export const DEFAULT_FORM_STATE: BacktestFormState = {
  symbol: "BTCUSDT",
  timeframe: "1h",
  startDate: utcDateInputValue(-90),
  endDate: utcDateInputValue(1),
  initialWallet: "1000",
  stopLossPercent: "2",
  takeProfitPercent: "4",
  makerFee: "0.1",
  takerFee: "0.1",
  positionSizePercent: "100",
  indicatorType: "support-resistance",
  signalType: "bounce",
  parameters: {},
  backtestMode: "single",
  multiStrategies: [],
  confluenceMode: "AND",
  minConfluence: "2",
};

export function formStateToRequest(state: BacktestFormState): BacktestRequest {
  const params: Record<string, number | boolean | string> = {};

  for (const [key, value] of Object.entries(state.parameters)) {
    if (value === "true" || value === "false") {
      params[key] = value === "true";
    } else if (!isNaN(Number(value))) {
      params[key] = Number(value);
    } else {
      params[key] = value;
    }
  }

  const base: BacktestRequest = {
    symbol: state.symbol,
    timeframe: state.timeframe,
    startDate: state.startDate,
    endDate: state.endDate,
    initialWallet: parseFloat(state.initialWallet),
    stopLossPercent: parseFloat(state.stopLossPercent),
    takeProfitPercent: parseFloat(state.takeProfitPercent),
    makerFee: parseFloat(state.makerFee),
    takerFee: parseFloat(state.takerFee),
    positionSizePercent: parseFloat(state.positionSizePercent),
    strategy: {
      indicatorType: state.indicatorType,
      signalType: state.signalType,
      parameters: params,
    },
  };

  // Add multi-indicator strategy if in multi mode
  if (state.backtestMode === "multi" && state.multiStrategies.length > 0) {
    base.multiStrategy = {
      strategies: state.multiStrategies.map((s) => ({
        indicatorType: s.indicatorType,
        signalType: s.signalType,
        parameters: {},
      })),
      confluenceMode: state.confluenceMode,
      minConfluence: parseInt(state.minConfluence) || 2,
    };
  }

  return base;
}
