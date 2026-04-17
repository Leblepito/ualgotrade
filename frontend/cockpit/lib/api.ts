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
  getStats: () => fetchJSON<EngineStats>("/api/cockpit?action=stats"),
  getTrades: () => fetchJSON<Trade[]>("/api/cockpit?action=trades"),
  getLogs: () => fetchJSON<AgentLog[]>("/api/cockpit?action=logs"),
  getPrices: () => fetchJSON<PriceEntry[]>("/api/cockpit?action=prices"),

  toggleKillSwitch: async () => {
    try {
      const res = await fetch("/api/cockpit?action=kill", { method: "POST" });
      return res.json();
    } catch {
      return null;
    }
  },
};

export const backend = {
  getCandles: (symbol: string, interval = "1h", limit = 200) =>
    fetchJSON<unknown[]>(
      `/api/cockpit?action=candles&symbol=${symbol}&interval=${interval}&limit=${limit}`
    ),
};
