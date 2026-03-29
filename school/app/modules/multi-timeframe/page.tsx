import type { Metadata } from "next";
import MultiTimeframeClient from "./PageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Multi-Timeframe Analysis | U2Algo School",
  description:
    "Learn top-down multi-timeframe analysis — timeframe selection, alignment scoring, and precision entry timing for crypto trading.",
  alternates: { canonical: "/modules/multi-timeframe" },
};

export default function MultiTimeframePage() {
  return <MultiTimeframeClient />;
}
