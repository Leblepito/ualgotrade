import type { Metadata } from "next";
import { PageClient } from "./PageClient";

export const metadata: Metadata = {
  title: "Get Started | u2Algo — Set Up Your Trading in 4 Steps",
  description:
    "Choose your trading style, connect an exchange, pick a strategy, and launch your first bot — all in under 2 minutes.",
  alternates: { canonical: "https://u2algo.com/onboarding" },
  robots: { index: false },
};

export default function OnboardingPage() {
  return <PageClient />;
}
