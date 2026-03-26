import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: "u2Algo",
    description: SITE_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#00f0ff",
    orientation: "any",
    categories: ["finance", "education", "productivity"],
    icons: [
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { src: "/brand/logo-mark.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/brand/logo-mark.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" },
    ],
    screenshots: [],
    prefer_related_applications: false,
  };
}

