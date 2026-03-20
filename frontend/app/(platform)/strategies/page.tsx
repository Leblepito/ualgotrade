import StrategiesClient from "./StrategiesClient";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "AI Strategies",
  description: "Create and manage AI-powered trading strategies. Generate, backtest, and deploy custom strategies with natural language prompts.",
  path: "/strategies",
  keywords: ["ai", "strategy", "trading", "backtest", "generate", "algorithm", "crypto"],
});

export default function StrategiesPage() {
  return <StrategiesClient />;
}
