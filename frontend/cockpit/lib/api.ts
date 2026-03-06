const GO_ENGINE_URL =
  process.env.NEXT_PUBLIC_GO_ENGINE_URL || "http://localhost:8081";
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

export interface EngineStats {
  uptime: string;
  open_trades: number;
  total_trades: number;
  total_pnl: number;
  win_rate: number;
  live_prices: Record<string, number>;
  pending_signals: number;
}

export interface Trade {
  id: number;
  symbol: string;
  side: string;
  entry_price: number;
  exit_price?: number;
  quantity: number;
  pnl?: number;
  pnl_pct?: number;
  strategy_ver: string;
  status: string;
  created_at: string;
}

export interface AgentLog {
  agent: string;
  action: string;
  details: Record<string, unknown>;
  confidence?: number;
  duration_ms?: number;
  time: string;
}

export interface PriceEntry {
  symbol: string;
  price: number;
}

async function fetchJSON<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export const engine = {
  getStats: () => fetchJSON<EngineStats>(`${GO_ENGINE_URL}/api/stats`),
  getTrades: () => fetchJSON<Trade[]>(`${GO_ENGINE_URL}/api/trades`),
  getLogs: () => fetchJSON<AgentLog[]>(`${GO_ENGINE_URL}/api/logs`),
  getPrices: () => fetchJSON<PriceEntry[]>(`${GO_ENGINE_URL}/api/prices`),

  toggleKillSwitch: async () => {
    try {
      const res = await fetch(`${GO_ENGINE_URL}/api/kill`, { method: "POST" });
      return res.json();
    } catch {
      return null;
    }
  },
};

export const backend = {
  getCandles: (symbol: string, interval = "1h", limit = 200) =>
    fetchJSON<unknown[]>(
      `${API_BASE_URL}/api/MarketData/${symbol}?interval=${interval}&limit=${limit}`
    ),
};
