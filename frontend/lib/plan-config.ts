/**
 * Centralized plan definitions — single source of truth for frontend display.
 *
 * IMPORTANT: Prices must match Stripe product configuration.
 * Stripe price IDs are in environment vars: NEXT_PUBLIC_PRO_PRICE_ID, NEXT_PUBLIC_PREMIUM_PRICE_ID
 * If prices change in Stripe, update this file accordingly.
 */
export const PLANS = {
  free: {
    code: "free",
    name: "Free",
    price: 0,
    period: "forever",
    subtitle: "Start exploring",
    features: [
      "Basic S/R indicators",
      "1h delayed signals",
      "Community access",
      "Education hub access",
    ],
    limits: { backtestsPerDay: 0, alertsMax: 3, botsMax: 0, signalDelay: "1h" },
  },
  pro: {
    code: "pro",
    name: "Pro",
    price: 39.99,
    period: "month",
    subtitle: "For active traders",
    features: [
      "All indicators (EW + SMC)",
      "5min signal delay",
      "50 backtests/day",
      "1 trading bot",
      "20 alerts",
      "Priority support",
    ],
    limits: { backtestsPerDay: 50, alertsMax: 20, botsMax: 1, signalDelay: "5m" },
  },
  premium: {
    code: "premium",
    name: "Premium",
    price: 59.99,
    period: "month",
    subtitle: "Full power",
    features: [
      "Real-time signals",
      "Unlimited backtests",
      "3 trading bots",
      "Unlimited alerts",
      "Agent consensus viewer",
      "VIP support",
    ],
    limits: { backtestsPerDay: -1, alertsMax: -1, botsMax: 3, signalDelay: "realtime" },
  },
} as const;

export type PlanCode = keyof typeof PLANS;
export type PlanConfig = typeof PLANS[PlanCode];
