import type { Metadata } from "next";
import { LandingPageClient } from "./LandingPageClient";

export const metadata: Metadata = {
  title: "u2Algo — AI-Powered Crypto Trading & Education Platform",
  description:
    "Trade smarter with AI-powered signals, automated bots, and professional backtesting. 5 AI agents analyze markets 24/7. Free education hub with interactive games.",
  keywords: [
    "crypto trading bot",
    "AI trading signals",
    "algorithmic trading",
    "backtest crypto",
    "trading education",
    "Elliott Wave",
    "SMC trading",
    "crypto bot",
    "u2Algo",
  ],
  openGraph: {
    title: "u2Algo — AI-Powered Crypto Trading Platform",
    description:
      "5 AI agents analyze crypto markets 24/7. Get consensus signals, deploy automated bots, and backtest strategies. Free plan available.",
    url: "https://u2algo.com",
    siteName: "u2Algo",
    type: "website",
    images: [
      {
        url: "https://u2algo.com/og-image.png",
        width: 1200,
        height: 630,
        alt: "u2Algo AI Trading Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "u2Algo — AI-Powered Crypto Trading",
    description: "Trade smarter with 5 AI agents. Signals, bots, backtesting, education.",
  },
  alternates: {
    canonical: "https://u2algo.com",
    languages: {
      "en": "https://u2algo.com",
      "tr": "https://u2algo.com/tr",
      "ru": "https://u2algo.com/ru",
      "th": "https://u2algo.com/th",
      "ar": "https://u2algo.com/ar",
      "zh": "https://u2algo.com/zh",
    },
  },
};

export default function Page() {
  return <LandingPageClient />;
}
