/* u2Coin types */

export type WalletBalance = {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  lastDailyBonus: string | null;
  recentTransactions: Transaction[];
};

export type Transaction = {
  type: string;
  amount: number;
  balanceAfter: number;
  referenceId?: string;
  description?: string;
  createdAt: string;
};

export type DailyBonusResult = {
  success?: boolean;
  message: string;
  balance: number;
};

export type Prediction = {
  id: number;
  symbol: string;
  direction: "UP" | "DOWN";
  amount: number;
  durationMinutes: number;
  entryPrice: number;
  exitPrice?: number;
  status: "active" | "won" | "lost" | "expired" | "cancelled";
  payoutMultiplier: number;
  payoutAmount?: number;
  placedAt: string;
  expiresAt: string;
  settledAt?: string;
};

export type PlacePredictionResponse = {
  predictionId: number;
  symbol: string;
  direction: string;
  amount: number;
  entryPrice: number;
  durationMinutes: number;
  payoutMultiplier: number;
  expiresAt: string;
  placedAt: string;
  balance: number;
};

export type BotBet = {
  id: number;
  tradeId: string;
  prediction: "WIN" | "LOSS";
  amount: number;
  payoutMultiplier: number;
  payoutAmount?: number;
  status: "active" | "won" | "lost" | "cancelled";
  placedAt: string;
  settledAt?: string;
};

export type PlaceBotBetResponse = {
  betId: number;
  tradeId: string;
  prediction: string;
  amount: number;
  payoutMultiplier: number;
  placedAt: string;
  balance: number;
};

export type CoinPackage = {
  id: string;
  name: string;
  coinAmount: number;
  priceCents: number;
  priceUsd: number;
};

export type PackagesResponse = {
  packages: CoinPackage[];
  customPricePerCoin: number;
};

export type BuyStripeResponse = {
  sessionId: string;
  url: string;
  coinAmount: number;
  fiatAmount: number;
};

export type BuyCryptoResponse = {
  invoiceUrl: string;
  invoiceId: string;
  coinAmount: number;
  fiatAmount: number;
};
