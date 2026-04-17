import SignalsClient from "./SignalsClient";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "AI Signals",
  description:
    "Real-time AI-powered trading signals with multi-agent consensus. Filter by direction, timeframe, and confidence to find high-probability setups.",
  path: "/signals",
  keywords: [
    "ai signals",
    "crypto signals",
    "trading signals",
    "bitcoin",
    "ethereum",
    "technical analysis",
    "ai trading",
  ],
});

export default function SignalsPage() {
  return <SignalsClient />;
}
