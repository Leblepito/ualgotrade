import type { Metadata } from "next";
import { MarketingAnalyticsClient } from "./MarketingAnalyticsClient";

export const metadata: Metadata = {
  title: "Marketing Dashboard | Admin — u2Algo",
  description: "SEO metrics, traffic analytics, campaign performance, and site health",
};

export default function AdminMarketingPage() {
  return <MarketingAnalyticsClient />;
}
