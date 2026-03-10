const API_BASE = "https://u2algo.com";

async function fetchJSON<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json();
}

// ── Bot API ──────────────────────────────────────────────────────
export interface BotStatus {
  is_running: boolean;
  mode: string;
  active_trades: number;
  daily_trades: number;
  portfolio_usdt: number;
  is_testnet: boolean;
  signals_generated: number;
  config: {
    symbols: string[];
    timeframes: string[];
    leverage: number;
    scan_interval_seconds: number;
    min_confidence: number;
    confluence_mode: string;
  };
  wallet?: WalletData;
  funding_rate?: { symbol: string; rate_pct: number };
  funding_rates?: Record<string, { symbol: string; rate_pct: number }>;
}

export interface WalletData {
  total_wallet_balance: number;
  available_balance: number;
  position_count: number;
  positions: Position[];
}

export interface Position {
  symbol: string;
  side: string;
  position_amt: number;
  entry_price: number;
  mark_price: number;
  unrealized_pnl: number;
  leverage: number;
}

export interface Signal {
  id: number;
  symbol: string;
  direction: string;
  confidence: number;
  status: string;
  entry_price: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  created_at: string;
}

export interface ScanSetup {
  setup_type: string;
  direction: string;
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  confidence: number;
  risk_reward: number;
  reasoning: string[];
}

export interface AgentStatus {
  name: string;
  status: string;
}

export const api = {
  // Bot
  botStatus: () => fetchJSON<BotStatus>("/api/bot?action=status"),
  botWallet: () => fetchJSON<WalletData>("/api/bot?action=wallet"),
  botStart: (config: Record<string, unknown>) =>
    fetchJSON<{ started: boolean; status: BotStatus }>("/api/bot?action=start", {
      method: "POST",
      body: JSON.stringify(config),
    }),
  botStop: () =>
    fetchJSON<Record<string, unknown>>("/api/bot?action=stop", {
      method: "POST",
      body: "{}",
    }),
  botCloseAll: () =>
    fetchJSON<{ closed: unknown[]; bot_stopped: boolean }>("/api/bot?action=close-all", {
      method: "POST",
      body: "{}",
    }),

  // Scan
  scan: (symbol: string, timeframe: string) =>
    fetchJSON<{ setups: ScanSetup[] }>(`/api/bot?action=scan&symbol=${symbol}&timeframe=${timeframe}`),

  // Signals
  signals: (limit = 20) =>
    fetchJSON<{ signals: Signal[]; count: number }>(`/api/swarm?action=signals&limit=${limit}`),

  // Agents
  agentStatus: () =>
    fetchJSON<{ agents: AgentStatus[]; total_signals_today: number }>("/api/swarm?action=status"),

  // Health
  health: () => fetchJSON<{ pong: boolean }>("/api/swarm?action=health"),
};
