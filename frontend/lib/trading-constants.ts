/**
 * Shared trading constants — single source of truth for symbols, timeframes, and helpers.
 * Used by: analysis, bot, signals, backtest pages.
 */

export const AVAILABLE_SYMBOLS = [
  "BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "AVAX", "DOT", "LINK",
  "UNI", "ATOM", "LTC", "APT", "ARB", "OP", "SUI", "NEAR", "PEPE", "WIF",
] as const;

export type TradingSymbol = (typeof AVAILABLE_SYMBOLS)[number];

export const AVAILABLE_TIMEFRAMES = [
  { value: "1m", label: "1m" },
  { value: "5m", label: "5m" },
  { value: "15m", label: "15m" },
  { value: "30m", label: "30m" },
  { value: "1h", label: "1h" },
  { value: "4h", label: "4h" },
  { value: "1d", label: "1D" },
] as const;

export type TimeframeValue = (typeof AVAILABLE_TIMEFRAMES)[number]["value"];

export const ANALYSIS_TIMEFRAMES = ["15m", "1h", "4h", "1d"] as const;

export function toggleItem(arr: string[], item: string): string[] {
  return arr.includes(item) ? arr.filter((v) => v !== item) : [...arr, item];
}

export function fmtUsd(n: number | undefined | null, decimals = 2): string {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 0;
  return v.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function pnlColor(n: number | undefined | null): string {
  return (n ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";
}

export function pnlBg(n: number | undefined | null): string {
  return (n ?? 0) >= 0 ? "bg-[#00ff88]/10" : "bg-[#ff3366]/10";
}
