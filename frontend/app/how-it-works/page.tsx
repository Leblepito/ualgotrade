import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { Twitter, Instagram, Facebook, ArrowRight, ChevronDown } from "lucide-react";
import { SITE_NAME } from "@/lib/site";
import { Navbar } from "@/components/layout/Navbar";
import { SocialFollowCTA } from "@/components/marketing/SocialFollowCTA";
import { HowItWorksClient } from "./HowItWorksClient";

export const metadata: Metadata = {
  title: `How u2Algo Works — AI Trading Platform | ${SITE_NAME}`,
  description:
    "Discover how u2Algo's AI-powered multi-agent trading system works. Learn about AI signal generation, risk assessment, Elliott Wave analysis, SMC detection, and crypto trading automation.",
  keywords: [
    "u2algo how it works",
    "AI trading signals",
    "Elliott Wave AI",
    "Smart Money Concepts",
    "crypto trading automation",
    "algorithmic trading platform",
  ],
  openGraph: {
    title: `How u2Algo Works — AI Multi-Agent Trading | ${SITE_NAME}`,
    description:
      "AI-powered multi-agent trading analysis. Signal generation, risk assessment, and crypto trading automation — explained.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `How u2Algo Works | ${SITE_NAME}`,
    description: "5 AI agents scanning crypto markets 24/7. Elliott Wave, SMC, Order Blocks auto-detected.",
  },
  alternates: {
    canonical: "/how-it-works",
  },
};

export default function HowItWorksPage() {
  return <HowItWorksClient />;
}
