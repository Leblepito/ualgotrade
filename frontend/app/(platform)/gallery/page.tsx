import type { Metadata } from "next";
import GalleryClient from "./GalleryClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chart Gallery & Trading Insights | U2Algo",
  description:
    "Explore real trading chart examples, indicator overlays, strategy results, and community testimonials from U2Algo traders.",
  alternates: { canonical: "/gallery" },
};

export default function GalleryPage() {
  return <GalleryClient />;
}
