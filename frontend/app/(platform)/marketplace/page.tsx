import type { Metadata } from "next";
import MarketplaceClient from "./MarketplaceClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Strategy Marketplace | U2Algo",
  description: "Discover, compare, and deploy community-built trading strategies, bots, and indicators.",
  alternates: { canonical: "/marketplace" },
};

export default function MarketplacePage() {
  return <MarketplaceClient />;
}
