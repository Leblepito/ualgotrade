import { fetcher, postApi } from "./fetcher";
import type {
  WalletBalance,
  DailyBonusResult,
  Transaction,
  Prediction,
  PlacePredictionResponse,
  BotBet,
  PlaceBotBetResponse,
} from "./u2coin-types";

// Wallet
export const getWalletBalance = () => fetcher<WalletBalance>("/api/wallet/balance");
export const claimDailyBonus = () => postApi<DailyBonusResult>("/api/wallet/daily-bonus", {});
export const getWalletHistory = (page = 1, size = 20) =>
  fetcher<{ transactions: Transaction[]; page: number; size: number; hasMore: boolean }>(
    `/api/wallet/history?page=${page}&size=${size}`,
  );

// Predictions
export const placePrediction = (body: {
  symbol: string;
  direction: string;
  amount: number;
  durationMinutes: number;
}) => postApi<PlacePredictionResponse>("/api/predictions/place", body);

export const getActivePredictions = () =>
  fetcher<{ predictions: Prediction[] }>("/api/predictions/active");

export const getPredictionHistory = (page = 1, size = 20) =>
  fetcher<{ predictions: Prediction[]; page: number; size: number; hasMore: boolean }>(
    `/api/predictions/history?page=${page}&size=${size}`,
  );

// Bot Bets
export const placeBotBet = (body: { tradeId: string; prediction: string; amount: number }) =>
  postApi<PlaceBotBetResponse>("/api/bot-bets/place", body);

export const getActiveBotBets = () => fetcher<{ bets: BotBet[] }>("/api/bot-bets/active");

export const getBotBetHistory = (page = 1, size = 20) =>
  fetcher<{ bets: BotBet[]; page: number; size: number; hasMore: boolean }>(
    `/api/bot-bets/history?page=${page}&size=${size}`,
  );

// Price
export const getCurrentPrice = (symbol: string) =>
  fetcher<{ symbol: string; price: number; time: number; source: string }>(
    `/api/market/price/${symbol}`,
  );

// Coin Purchase
export const getCoinPackages = () =>
  fetcher<import("./u2coin-types").PackagesResponse>("/api/wallet/packages");

export const buyCoinStripe = (body: { coinAmount?: number; packageId?: string }) =>
  postApi<import("./u2coin-types").BuyStripeResponse>("/api/wallet/buy/stripe", body);

export const buyCoinCrypto = (body: { coinAmount?: number; packageId?: string }) =>
  postApi<import("./u2coin-types").BuyCryptoResponse>("/api/wallet/buy/crypto", body);
