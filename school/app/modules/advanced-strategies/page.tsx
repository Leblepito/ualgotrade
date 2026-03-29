import type { Metadata } from "next";
import AdvancedStrategiesClient from "./PageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Advanced Strategies | U2Algo School",
  description:
    "Master advanced trading strategies — mean reversion, multi-indicator confluence, breakout systems, and hedging fundamentals.",
  alternates: { canonical: "/modules/advanced-strategies" },
};

export default function AdvancedStrategiesPage() {
  return <AdvancedStrategiesClient />;
}
