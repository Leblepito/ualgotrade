import type { Metadata } from "next";
import { PageClient } from "./PageClient";

export const metadata: Metadata = {
  title: "Features | u2Algo — AI Trading Bots, 50+ Indicators, Bank-Grade Security",
  description:
    "Explore u2Algo's full feature set: 4 bot types (DCA, Grid, Signal, AI Strategy), 50+ indicators including Elliott Wave and SMC, and bank-grade security with AES-256 encryption.",
  alternates: { canonical: "https://u2algo.com/features" },
  openGraph: {
    title: "Features | u2Algo",
    description: "4 bot types, 50+ indicators, 7 exchanges, bank-grade security.",
    url: "https://u2algo.com/features",
  },
};

export default function FeaturesPage() {
  return <PageClient />;
}
