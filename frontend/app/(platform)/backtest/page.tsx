import BacktestPageClient from "./BacktestPageClient";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Backtest Engine",
  description:
    "Professional cryptocurrency trading backtest engine. Test your strategies with Support/Resistance, Market Structure, and Elliott Wave indicators on historical data.",
  path: "/backtest",
  keywords: [
    "backtest",
    "crypto",
    "trading",
    "strategy",
    "indicators",
    "bitcoin",
    "ethereum",
    "technical analysis",
  ],
});

export default function BacktestPage() {
  return <BacktestPageClient />;
}
