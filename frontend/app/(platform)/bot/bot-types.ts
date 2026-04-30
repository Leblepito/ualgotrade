import { fetcher, postApi } from "@/lib/fetcher";

/* ================================================================== */
/*  Types — re-exported from shared trading-types                       */
/* ================================================================== */

export type {
  BotStatus,
  PendingOrderData,
  BinanceBalance,
  WalletPosition,
  ExchangeOrder,
  PositionOrders,
  WalletData,
  Trade,
  ScanResult,
  SetupResult,
  BotConfig,
  TabKey,
  EngineStatus,
  AlgoOrder,
  SealedOrderData,
  StartBotConfig,
} from "@/lib/trading-types";

import type {
  BotStatus,
  BinanceBalance,
  WalletData,
  PositionOrders,
  Trade,
  ScanResult,
  BotConfig,
  AlgoOrder,
  StartBotConfig,
} from "@/lib/trading-types";

/* ================================================================== */
/*  Engine health                                                        */
/* ================================================================== */

export type { EngineHealth } from "@/lib/trading-types";

import type { EngineHealth } from "@/lib/trading-types";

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

export async function startBot(config: StartBotConfig): Promise<{ ok: boolean; error?: string }> {
  try {
    await postApi("/api/bot?action=start", config);
    return { ok: true };
  } catch (e) {
    const err = e as { status?: number; message?: string };
    if (err.status === 403) {
      return { ok: false, error: "Admin permission required to start bot. Contact admin." };
    }
    if (err.status === 503) {
      return { ok: false, error: "AI Engine is offline. Check Railway deployment." };
    }
    return { ok: false, error: err.message || "Failed to start bot" };
  }
}

export async function stopBot(): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  try {
    const data = await postApi<Record<string, unknown>>("/api/bot?action=stop", {});
    return { ok: true, data };
  } catch (e) {
    const err = e as { status?: number; message?: string };
    if (err.status === 403) {
      return { ok: false, error: "Admin permission required to stop bot." };
    }
    return { ok: false, error: err.message || "Failed to stop bot" };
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
/*  Strategy config (DB-backed singleton — Faz 4 of efloud integration) */
/* ================================================================== */

export type StrategyName = "ew_smc" | "efloud";

export interface EfloudStrategyConfig {
  strategy: StrategyName;
  min_confluence: number;
  min_rr: number;
  risk_per_trade_pct: number;
  daily_loss_limit_pct: number;
  weekly_drawdown_limit_pct: number;
  max_position_notional_pct: number;
  testnet: boolean;
}

export type EfloudStrategyUpdate = Partial<EfloudStrategyConfig>;

export async function fetchStrategyConfig(): Promise<EfloudStrategyConfig | null> {
  try {
    return await fetcher<EfloudStrategyConfig>("/api/bot?action=strategy");
  } catch {
    return null;
  }
}

export async function updateStrategyConfig(
  updates: EfloudStrategyUpdate,
): Promise<{ ok: boolean; config?: EfloudStrategyConfig; error?: string }> {
  try {
    const data = await postApi<EfloudStrategyConfig & { updated?: boolean }>(
      "/api/bot?action=strategy",
      updates,
    );
    return { ok: true, config: data };
  } catch (e) {
    const err = e as { status?: number; message?: string };
    if (err.status === 403) {
      return {
        ok: false,
        error:
          "Mainnet flip blocked: set EFLOUD_ALLOW_MAINNET=1 on the AI engine before disabling testnet.",
      };
    }
    if (err.status === 422) {
      return { ok: false, error: "Invalid strategy or risk parameter values." };
    }
    return { ok: false, error: err.message || "Failed to update strategy config" };
  }
}

/* ================================================================== */
/*  Helpers                                                             */
/* ================================================================== */

// Re-export from central trading constants
export { AVAILABLE_SYMBOLS, AVAILABLE_TIMEFRAMES, toggleItem, fmtUsd, pnlColor, pnlBg } from "@/lib/trading-constants";

// AlgoOrder, SealedOrderData, StartBotConfig re-exported from trading-types at top of file
