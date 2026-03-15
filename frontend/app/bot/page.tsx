import type { Metadata } from "next";
import BotPageClient from "./BotPageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "EW+SMC Trading Bot | U2Algo",
  description:
    "Elliott Wave + Smart Money Concepts algorithmic trading bot. Paper and live trading with optimized parameters.",
};

export default function BotPage() {
  return <BotPageClient />;
}
