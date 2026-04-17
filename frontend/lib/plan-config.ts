/**
 * Centralized plan definitions — single source of truth for frontend display.
 *
 * IMPORTANT: Prices must match Stripe product configuration.
 * Free: limited trial (1 paper bot, 3 prompts/mo, 10 backtests/mo)
 * Pro: $100/mo — full trading power
 * Premium: $200/mo — institutional grade
 *
 * First-purchase discount: 20% off paid plans (handled by backend FirstPurchaseDiscountService).
 */
export const PLANS = {
  free: {
    code: "free",
    name: "Free",
    pricing: { weekly: null, monthly: 0, yearly: 0 },
    period: "forever",
    subtitle: "Try u2Algo",
    badge: null,
    savings: {},
    features: [
      "1 paper trading bot",
      "10 backtests/month",
      "3 AI strategy prompts/month",
      "1h delayed signals",
      "Community access",
    ],
    limits: {
      backtestsPerMonth: 10,
      alertsMax: 5,
      botsMax: 1,
      botsLive: 0,
      signalDelay: "1h",
      promptsPerMonth: 3,
    },
  },
  pro: {
    code: "pro",
    name: "Pro",
    pricing: { weekly: null, monthly: 100, yearly: 840 },
    period: "month",
    subtitle: "Full power trading",
    badge: "Most Popular",
    savings: { yearly: "Save 30%" },
    features: [
      "5 live trading bots",
      "Unlimited backtests",
      "Unlimited alerts",
      "Unlimited AI prompts",
      "5min signal delay",
      "Marketplace buy & sell",
      "Priority support",
    ],
    limits: {
      backtestsPerMonth: -1,
      alertsMax: -1,
      botsMax: 5,
      botsLive: 5,
      signalDelay: "5m",
      promptsPerMonth: -1,
    },
  },
  premium: {
    code: "premium",
    name: "Premium",
    pricing: { weekly: null, monthly: 200, yearly: 1680 },
    period: "month",
    subtitle: "Institutional grade",
    badge: "Best Value",
    savings: { yearly: "Save 30%" },
    features: [
      "10 live trading bots",
      "Unlimited everything",
      "Real-time signals",
      "Copy trading",
      "Agent consensus viewer",
      "API access",
      "Dedicated support",
    ],
    limits: {
      backtestsPerMonth: -1,
      alertsMax: -1,
      botsMax: 10,
      botsLive: 10,
      signalDelay: "realtime",
      promptsPerMonth: -1,
    },
  },
} as const;

export type PlanCode = keyof typeof PLANS;
export type PlanConfig = (typeof PLANS)[PlanCode];

/** Helper: get the display price for a plan at a given billing cadence. */
export function getPlanPrice(
  code: PlanCode,
  cadence: "weekly" | "monthly" | "yearly" = "monthly",
): number | null {
  return PLANS[code].pricing[cadence];
}

/** Helper: format price for display — returns "$0" for free, "$100/mo" etc. */
export function formatPrice(
  code: PlanCode,
  cadence: "weekly" | "monthly" | "yearly" = "monthly",
): string {
  const price = getPlanPrice(code, cadence);
  if (price === null) return "\u2014";
  if (price === 0) return "Free";
  const suffix =
    cadence === "weekly" ? "/wk" : cadence === "monthly" ? "/mo" : "/yr";
  return `$${price}${suffix}`;
}
