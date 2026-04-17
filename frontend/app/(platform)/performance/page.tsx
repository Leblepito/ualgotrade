import PerformanceClient from "./PerformanceClient";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Trading Performance",
  description:
    "Comprehensive trading performance analytics — PnL heatmap, monthly breakdown, trade distribution, and top trades.",
  path: "/performance",
  keywords: [
    "trading performance",
    "PnL analytics",
    "trade history",
    "portfolio tracking",
  ],
});

export default function PerformancePage() {
  return <PerformanceClient />;
}
