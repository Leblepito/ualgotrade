import type { Metadata } from "next";
import { PageClient } from "./PageClient";

export const metadata: Metadata = {
  title: "Blog | u2Algo — Trading Insights, Guides & Education",
  description: "Learn crypto trading with AI-powered analysis, strategy guides, risk management tutorials, and platform updates from the u2Algo team.",
  alternates: { canonical: "https://u2algo.com/blog" },
  openGraph: {
    title: "Blog | u2Algo",
    description: "Trading insights, education guides, and AI analysis from the u2Algo team.",
    url: "https://u2algo.com/blog",
  },
};

export default function BlogPage() {
  return <PageClient />;
}
