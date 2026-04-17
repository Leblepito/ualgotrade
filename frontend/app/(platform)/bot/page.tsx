import BotPageClient from "./BotPageClient";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Trading Bots",
  description:
    "AI-powered trading bots. EW-SMC Trader and Hedge Bot with real-time performance tracking.",
  path: "/bot",
});

export default function BotPage() {
  return <BotPageClient />;
}
