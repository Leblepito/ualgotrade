import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/health", "/settings/", "/admin/", "/strategies/*/deploy/", "/onboarding/"],
      },
      {
        userAgent: "Googlebot",
        allow: "/",
        disallow: ["/api/", "/health", "/settings/", "/admin/", "/strategies/*/deploy/", "/onboarding/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
