import type { Metadata } from "next";
import BotPageClient from "./BotPageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trading Bots | u2Algo",
  description:
    "AI-powered trading bots. EW-SMC Trader and Hedge Bot with real-time performance tracking.",
};

export default function BotPage() {
  return <BotPageClient />;
}
