import StrategyBuilderClient from "./StrategyBuilderClient";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Create Strategy",
  description: "Build a custom AI trading strategy with natural language prompts. Generate code, adjust parameters, and backtest instantly.",
  path: "/strategies/new",
  keywords: ["create", "strategy", "ai", "trading", "generate", "backtest"],
});

export default function NewStrategyPage() {
  return <StrategyBuilderClient />;
}
