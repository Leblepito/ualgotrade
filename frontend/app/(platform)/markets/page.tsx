import { createPageMetadata } from "@/lib/metadata";
import MarketsClient from "./MarketsClient";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Markets",
  description:
    "Live crypto market overview. Real-time prices, 24h changes, and volume data for the top 50 Binance USDT trading pairs.",
  path: "/markets",
  keywords: [
    "crypto markets",
    "bitcoin price",
    "ethereum price",
    "trading pairs",
    "market overview",
    "binance",
    "crypto prices",
    "24h volume",
  ],
});

export default function MarketsPage() {
  return <MarketsClient />;
}
