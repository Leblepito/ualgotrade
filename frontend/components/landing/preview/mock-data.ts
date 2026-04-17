/* ─── Mock data for DashboardPreview ────────────────────── */

export interface Candle {
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number;
}

export const CANDLES: Candle[] = [
  { open: 42, close: 56, high: 62, low: 38, volume: 0.6 },
  { open: 56, close: 48, high: 60, low: 44, volume: 0.4 },
  { open: 48, close: 62, high: 68, low: 46, volume: 0.8 },
  { open: 62, close: 58, high: 66, low: 54, volume: 0.3 },
  { open: 58, close: 70, high: 74, low: 56, volume: 0.7 },
  { open: 70, close: 64, high: 76, low: 60, volume: 0.5 },
  { open: 64, close: 72, high: 78, low: 62, volume: 0.6 },
  { open: 72, close: 80, high: 84, low: 68, volume: 0.9 },
  { open: 80, close: 74, high: 86, low: 70, volume: 0.4 },
  { open: 74, close: 82, high: 88, low: 72, volume: 0.7 },
  { open: 82, close: 76, high: 86, low: 72, volume: 0.3 },
  { open: 76, close: 84, high: 90, low: 74, volume: 0.8 },
  { open: 84, close: 78, high: 88, low: 74, volume: 0.5 },
  { open: 78, close: 88, high: 94, low: 76, volume: 0.9 },
  { open: 88, close: 82, high: 92, low: 78, volume: 0.4 },
  { open: 82, close: 90, high: 96, low: 80, volume: 0.7 },
  { open: 90, close: 86, high: 94, low: 82, volume: 0.3 },
  { open: 86, close: 94, high: 100, low: 84, volume: 0.8 },
  { open: 94, close: 88, high: 98, low: 84, volume: 0.5 },
  { open: 88, close: 96, high: 102, low: 86, volume: 0.9 },
];

export interface Position {
  symbol: string;
  side: "LONG" | "SHORT";
  entry: string;
  pnl: string;
  pnlPositive: boolean;
  sl: string;
  tp: string;
}

export const POSITIONS: Position[] = [
  {
    symbol: "BTCUSDT",
    side: "LONG",
    entry: "65,200",
    pnl: "+$432.80",
    pnlPositive: true,
    sl: "64,100",
    tp: "68,500",
  },
  {
    symbol: "ETHUSDT",
    side: "SHORT",
    entry: "3,450",
    pnl: "-$28.15",
    pnlPositive: false,
    sl: "3,520",
    tp: "3,200",
  },
  {
    symbol: "SOLUSDT",
    side: "LONG",
    entry: "142.50",
    pnl: "+$87.40",
    pnlPositive: true,
    sl: "138.00",
    tp: "155.00",
  },
];

export const SUPPORT_LEVEL = 52;

export const INDICATORS = [
  { label: "RSI(14)", value: "58.4", color: "text-[#00f0ff]" },
  { label: "MACD", value: "Bullish", color: "text-[#00ff88]" },
  { label: "BB", value: "Mid-band", color: "text-[#ffaa00]" },
  { label: "Vol", value: "1.2B", color: "text-white/50" },
] as const;

export const TIMEFRAMES = ["1m", "5m", "15m", "1H", "4H", "1D"] as const;

export const ACTIVE_TIMEFRAME = "4H";
