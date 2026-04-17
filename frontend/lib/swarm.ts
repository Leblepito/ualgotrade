import type { SwarmStatus, TradingSignal, PerformanceData } from "@/types/swarm";
import { apiBaseUrl } from "@/lib/publicEnv";

function getCsrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? match[1] : "";
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const base = apiBaseUrl();
  const method = (options?.method ?? "GET").toUpperCase();
  const csrfHeaders: Record<string, string> = SAFE_METHODS.has(method)
    ? {}
    : { "X-CSRF-Token": getCsrfToken() };
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...csrfHeaders,
      ...options?.headers,
    },
    credentials: "include",
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export async function getSwarmStatus(): Promise<SwarmStatus> {
  return apiFetch<SwarmStatus>("/api/swarm/status");
}

export async function getRecentSignals(limit = 20): Promise<{ signals: TradingSignal[]; count: number }> {
  return apiFetch(`/api/swarm/signals?limit=${limit}`);
}

export async function triggerScan(symbols?: string[]): Promise<unknown> {
  return apiFetch("/api/swarm/scan", {
    method: "POST",
    body: JSON.stringify({ symbols: symbols || ["BTCUSDT", "ETHUSDT"] }),
  });
}

export async function getPerformance(days = 30): Promise<PerformanceData> {
  return apiFetch(`/api/performance?days=${days}`);
}

export async function runOrchestration(symbol: string): Promise<unknown> {
  return apiFetch("/api/swarm/orchestrate", {
    method: "POST",
    body: JSON.stringify({ symbol }),
  });
}

export async function getConsensus(signalId: number): Promise<unknown> {
  return apiFetch(`/api/swarm/consensus/${signalId}`);
}
