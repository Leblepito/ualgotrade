import type { Metadata } from "next";
import { HowItWorksClient } from "./HowItWorksClient";

export const metadata: Metadata = {
  title: "How It Works | u2Algo — From Signup to Profit in 5 Minutes",
  description:
    "5 simple steps: sign up, connect exchange, choose strategy, backtest, deploy. AI-powered trading made easy.",
  alternates: { canonical: "https://u2algo.com/how-it-works" },
};

export default function HowItWorksPage() {
  return <HowItWorksClient />;
}
