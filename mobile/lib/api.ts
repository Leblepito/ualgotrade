import * as SecureStore from "expo-secure-store";

const API_BASE = "https://u2algo.com/api";

const AUTH_TOKEN_KEY = "u2algo_auth_token";
const REFRESH_TOKEN_KEY = "u2algo_refresh_token";

let _token: string | null = null;

/** Set auth token and persist to SecureStore. */
export async function setAuthToken(token: string) {
  _token = token;
  await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
}

/** Set refresh token in SecureStore. */
export async function setRefreshToken(token: string) {
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

/** Load auth token from SecureStore (call on app start). */
export async function loadAuthToken(): Promise<string | null> {
  _token = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  return _token;
}

/** Get the current in-memory auth token. */
export function getAuthToken(): string | null {
  return _token;
}

/** Clear auth tokens (logout or session expired). */
export async function clearAuthToken() {
  _token = null;
  await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

/** Attempt to refresh the auth token using the stored refresh token. */
async function tryRefreshToken(): Promise<boolean> {
  try {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (!refreshToken) return false;

    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return false;

    const data = await res.json();
    if (data.access_token) {
      await setAuthToken(data.access_token);
      if (data.refresh_token) await setRefreshToken(data.refresh_token);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function fetchJSON<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string>),
  };
  if (_token) headers["Authorization"] = `Bearer ${_token}`;

  let res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  // On 401, attempt a token refresh and retry once
  if (res.status === 401) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      headers["Authorization"] = `Bearer ${_token}`;
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    }
    if (res.status === 401) {
      await clearAuthToken();
      throw new Error("Session expired");
    }
  }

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
  timeframe: string | null;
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
  // Auth
  signIn: (email: string, password: string) =>
    fetchJSON<{ access_token: string; refresh_token: string }>("/auth/signin", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  signUp: (email: string, password: string) =>
    fetchJSON<{ access_token: string; refresh_token: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  refreshToken: (refreshToken: string) =>
    fetchJSON<{ access_token: string; refresh_token: string }>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    }),

  // Bot
  botStatus: () => fetchJSON<BotStatus>("/bot?action=status"),
  botWallet: () => fetchJSON<WalletData>("/bot?action=wallet"),
  botStart: (config: Record<string, unknown>) =>
    fetchJSON<{ started: boolean; status: BotStatus }>("/bot?action=start", {
      method: "POST",
      body: JSON.stringify(config),
    }),
  botStop: () =>
    fetchJSON<Record<string, unknown>>("/bot?action=stop", {
      method: "POST",
      body: "{}",
    }),
  botCloseAll: () =>
    fetchJSON<{ closed: unknown[]; bot_stopped: boolean }>("/bot?action=close-all", {
      method: "POST",
      body: "{}",
    }),

  // Scan
  scan: (symbol: string, timeframe: string) =>
    fetchJSON<{ setups: ScanSetup[] }>(`/bot?action=scan&symbol=${symbol}&timeframe=${timeframe}`),

  // Signals
  signals: (limit = 20) =>
    fetchJSON<{ signals: Signal[]; count: number }>(`/swarm/signals/recent?limit=${limit}`),

  // Agents
  agentStatus: () =>
    fetchJSON<{ agents: AgentStatus[]; total_signals_today: number }>("/swarm?action=status"),

  // Health
  health: () => fetchJSON<{ pong: boolean }>("/swarm?action=health"),

  // Push token registration
  registerPushToken: (token: string) =>
    fetchJSON<{ ok: boolean }>("/notifications/register", {
      method: "POST",
      body: JSON.stringify({ push_token: token }),
    }),
};
