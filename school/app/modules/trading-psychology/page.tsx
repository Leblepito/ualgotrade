import type { Metadata } from "next";
import TradingPsychologyClient from "./PageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trading Psychology | U2Algo School",
  description:
    "Master the mental game of trading — overcome FOMO, revenge trading, and emotional decision-making with disciplined strategies.",
  alternates: { canonical: "/modules/trading-psychology" },
};

export default function TradingPsychologyPage() {
  return <TradingPsychologyClient />;
}
