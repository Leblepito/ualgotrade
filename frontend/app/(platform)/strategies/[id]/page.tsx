import StrategyDetailClient from "./StrategyDetailClient";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Strategy Detail",
  description: "View and manage your AI-generated trading strategy. Adjust parameters, run backtests, and review performance.",
  path: "/strategies",
  keywords: ["strategy", "detail", "trading", "ai", "backtest", "performance"],
});

export default function StrategyDetailPage() {
  return <StrategyDetailClient />;
}
