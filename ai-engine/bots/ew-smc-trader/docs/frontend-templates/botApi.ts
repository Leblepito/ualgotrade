/**
 * uAlgoTrade Bot API Client
 * ==========================
 * Frontend repo: frontend/src/services/botApi.ts
 */

const BOT_API = process.env.NEXT_PUBLIC_BOT_API_URL || "https://u2algo-bot.up.railway.app";
const BOT_WS  = process.env.NEXT_PUBLIC_BOT_WS_URL  || "wss://u2algo-bot.up.railway.app";

// ─── REST API ────────────────────────────────────────

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BOT_API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`API Error: ${res.status} ${res.statusText}`);
  return res.json();
}

export const botApi = {
  // System
  health: () => request("/health"),

  // Signals
  getSignals: (symbol?: string) =>
    request(`/api/v1/signals${symbol ? `?symbol=${symbol}` : ""}`),
  getActiveSignals: () => request("/api/v1/signals/active"),
  getLatestSignal: () => request("/api/v1/signals/latest"),

  // Trades
  getOpenTrades: () => request("/api/v1/trades"),
  getTradeHistory: (limit = 50) => request(`/api/v1/trades/history?limit=${limit}`),
  getTradeSummary: () => request("/api/v1/trades/summary"),
  closeTrade: (id: string, reason = "MANUAL") =>
    request(`/api/v1/trades/${id}/close`, { method: "POST", body: JSON.stringify({ reason }) }),

  // Bot Control
  getBotStatus: () => request("/api/v1/bot/status"),
  restartBot: () => request("/api/v1/bot/restart", { method: "POST" }),
  stopBot: () => request("/api/v1/bot/stop", { method: "POST" }),
  startBot: () => request("/api/v1/bot/start", { method: "POST" }),
  getConfig: () => request("/api/v1/bot/config"),
  updateRiskConfig: (params: Record<string, number>) =>
    request("/api/v1/bot/config/risk", { method: "POST", body: JSON.stringify(params) }),

  // Performance
  getPerformance: () => request("/api/v1/performance"),
  getEquityCurve: () => request("/api/v1/performance/equity"),
  getDailyPnL: () => request("/api/v1/performance/daily"),
};

// ─── WebSocket Hook ──────────────────────────────────

type WSChannel = "signals" | "trades";
type WSCallback = (data: any) => void;

export function createBotWebSocket(channel: WSChannel, onMessage: WSCallback) {
  let ws: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout>;
  let pingTimer: ReturnType<typeof setInterval>;

  function connect() {
    ws = new WebSocket(`${BOT_WS}/ws/${channel}`);

    ws.onopen = () => {
      console.log(`[WS] ${channel} connected`);
      // Heartbeat
      pingTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) ws.send("ping");
      }, 30_000);
    };

    ws.onmessage = (event) => {
      if (event.data === "pong") return;
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch (e) {
        console.warn("[WS] parse error", e);
      }
    };

    ws.onclose = () => {
      console.log(`[WS] ${channel} disconnected, reconnecting...`);
      clearInterval(pingTimer);
      reconnectTimer = setTimeout(connect, 3000);
    };

    ws.onerror = (err) => {
      console.error(`[WS] ${channel} error`, err);
      ws?.close();
    };
  }

  connect();

  return {
    close: () => {
      clearTimeout(reconnectTimer);
      clearInterval(pingTimer);
      ws?.close();
    },
  };
}
