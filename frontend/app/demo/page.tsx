import type { Metadata } from "next";
import { PageClient } from "./PageClient";

export const metadata: Metadata = {
  title: "Demo Trading | u2Algo — Practice with $10,000 Virtual Balance",
  description:
    "Practice trading with a $10,000 virtual balance. No risk, full features. Test strategies before going live.",
  alternates: { canonical: "https://u2algo.com/demo" },
  openGraph: {
    title: "Demo Trading | u2Algo",
    description:
      "Practice trading with a $10,000 virtual balance. No risk, full features.",
    url: "https://u2algo.com/demo",
  },
};

export default function DemoPage() {
  return <PageClient />;
}
