import type { Metadata } from "next";
import { NewsClient } from "./NewsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Crypto News & Feed | U2Algo",
  description:
    "Live crypto news from CoinDesk and CoinTelegraph, top trader feeds, and AI market analysis signals — all in one place.",
  alternates: { canonical: "/news" },
};

export default function NewsPage() {
  return <NewsClient />;
}
