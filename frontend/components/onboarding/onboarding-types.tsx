export interface OnboardingData {
  style: "passive" | "active" | "learning";
  exchange: string;
  apiKey: string;
  apiSecret: string;
  strategy: "conservative" | "balanced" | "aggressive";
  deployMode: "live" | "paper";
}

export type StyleOption = "passive" | "active" | "learning" | null;
export type StrategyOption = "conservative" | "balanced" | "aggressive" | null;

export interface ExchangeInfo {
  id: string;
  label: string;
  short: string;
  color: string;
}

export const STEP_LABELS = ["Style", "Exchange", "Strategy", "Launch"] as const;

export const EXCHANGES: ExchangeInfo[] = [
  { id: "binance", label: "Binance", short: "BN", color: "#F0B90B" },
  { id: "okx", label: "OKX", short: "OK", color: "#FFFFFF" },
  { id: "bybit", label: "Bybit", short: "BY", color: "#F7A600" },
  { id: "kucoin", label: "KuCoin", short: "KC", color: "#23AF91" },
  { id: "gateio", label: "Gate.io", short: "GT", color: "#2354E6" },
  { id: "mexc", label: "MEXC", short: "MX", color: "#2ECC71" },
  { id: "kraken", label: "Kraken", short: "KR", color: "#5741D9" },
];

export function RiskMeter({ level, color }: { level: number; color: string }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-3 w-5 rounded-sm transition-colors"
          style={{
            backgroundColor: i < level ? color : "rgba(255,255,255,0.08)",
          }}
        />
      ))}
    </div>
  );
}
