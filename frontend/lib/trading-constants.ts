/**
 * Shared trading constants — single source of truth for symbols, timeframes, and helpers.
 * Used by: analysis, bot, signals, backtest pages.
 */

export const AVAILABLE_SYMBOLS = [
  "BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "AVAX", "DOT", "MATIC",
  "LINK", "UNI", "ATOM", "LTC", "FIL", "APT", "ARB", "OP", "SUI", "NEAR",
  "PEPE", "WIF", "FET", "RENDER", "INJ", "SEI", "TIA", "JUP", "STX", "IMX",
  "BONK", "FLOKI", "AAVE", "MKR", "GRT", "SAND", "MANA", "AXS", "GALA", "ENS",
  "CRV", "DYDX", "1INCH", "COMP", "SNX", "SUSHI", "YFI", "BAL", "ZRX", "ALGO",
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

export function fmtUsd(n: number, decimals = 2): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function pnlColor(n: number): string {
  return n >= 0 ? "text-[#00ff88]" : "text-[#ff3366]";
}

export function pnlBg(n: number): string {
  return n >= 0 ? "bg-[#00ff88]/10" : "bg-[#ff3366]/10";
}
