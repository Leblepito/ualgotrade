import { createPageMetadata } from "@/lib/metadata";
import ShowcaseClient from "./ShowcaseClient";

export const metadata = createPageMetadata({
  title: "Performance Showcase",
  description:
    "See real performance data, equity curves, and strategy results from u2Algo's AI-powered trading platform.",
  path: "/showcase",
  keywords: [
    "trading performance",
    "equity curve",
    "strategy results",
    "AI trading",
    "backtest results",
  ],
});

export default function ShowcasePage() {
  return <ShowcaseClient />;
}
