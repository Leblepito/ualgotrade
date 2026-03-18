export type PaymentProvider = "stripe" | "paytr" | "iyzico" | "crypto" | "admin_grant";

export type SubscriptionStatus = "active" | "canceled" | "past_due" | "trialing" | "incomplete";

export type PlanCode = "free" | "pro" | "premium";

export interface Subscription {
  planCode: PlanCode;
  status: SubscriptionStatus;
  provider: PaymentProvider;
  periodStart: string | null;
  periodEnd: string | null;
}

export interface CoinPackage {
  id: string;
  name: string;
  coinAmount: number;
  priceCents: number;
  priceUsd: number;
}

export interface WalletBalance {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  lastDailyBonus: string | null;
}

export interface WalletTransaction {
  type: string;
  amount: number;
  balanceAfter: number;
  referenceId: string | null;
  description: string | null;
  createdAt: string;
}
