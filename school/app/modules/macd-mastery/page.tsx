import type { Metadata } from "next";
import MACDMasteryClient from "./PageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MACD Mastery | U2Algo School",
  description:
    "Master the MACD indicator — EMA crossovers, signal line, histogram, divergence patterns, and combination strategies with RSI and Bollinger Bands.",
  alternates: { canonical: "/modules/macd-mastery" },
};

export default function MACDMasteryPage() {
  return <MACDMasteryClient />;
}
