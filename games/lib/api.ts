import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";

async function authFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  if (!token) throw new Error("Not authenticated");

  const res = await fetch(`${apiBaseUrl()}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
    credentials: "include",
    signal: options.signal ?? AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || data?.message || `Request failed: ${res.status}`);
  }

  return (await res.json()) as T;
}

// Wallet
export const getWalletBalance = () => authFetch<import("./types").WalletBalance>("/api/wallet/balance");
export const claimDailyBonus = () => authFetch<import("./types").DailyBonusResult>("/api/wallet/daily-bonus", { method: "POST" });
export const getWalletHistory = (page = 1, size = 20) =>
  authFetch<{ transactions: import("./types").Transaction[]; page: number; size: number; hasMore: boolean }>(
    `/api/wallet/history?page=${page}&size=${size}`
  );

// Predictions
export const placePrediction = (body: { symbol: string; direction: string; amount: number; durationMinutes: number }) =>
  authFetch<import("./types").PlacePredictionResponse>("/api/predictions/place", { method: "POST", body: JSON.stringify(body) });
export const getActivePredictions = () =>
  authFetch<{ predictions: import("./types").Prediction[] }>("/api/predictions/active");
export const getPredictionHistory = (page = 1, size = 20) =>
  authFetch<{ predictions: import("./types").Prediction[]; page: number; size: number; hasMore: boolean }>(
    `/api/predictions/history?page=${page}&size=${size}`
  );

// Bot Bets
export const placeBotBet = (body: { tradeId: string; prediction: string; amount: number }) =>
  authFetch<import("./types").PlaceBotBetResponse>("/api/bot-bets/place", { method: "POST", body: JSON.stringify(body) });
export const getActiveBotBets = () =>
  authFetch<{ bets: import("./types").BotBet[] }>("/api/bot-bets/active");
export const getBotBetHistory = (page = 1, size = 20) =>
  authFetch<{ bets: import("./types").BotBet[]; page: number; size: number; hasMore: boolean }>(
    `/api/bot-bets/history?page=${page}&size=${size}`
  );

// Price
export const getCurrentPrice = (symbol: string) =>
  authFetch<{ symbol: string; price: number; time: number; source: string }>(`/api/market/price/${symbol}`);
