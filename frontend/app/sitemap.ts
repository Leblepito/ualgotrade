import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/lib/site";

const LOCALES = ["en", "tr", "th", "ar", "ru", "zh"] as const;

const PAGES = [
  // Core — highest traffic and conversion value
  { path: "/", changeFrequency: "weekly" as const, priority: 1.0 },
  { path: "/indicators", changeFrequency: "daily" as const, priority: 1.0 },
  { path: "/pricing", changeFrequency: "weekly" as const, priority: 0.95 },
  { path: "/auth/register", changeFrequency: "yearly" as const, priority: 0.9 },
  { path: "/features", changeFrequency: "weekly" as const, priority: 0.9 },
  { path: "/demo", changeFrequency: "weekly" as const, priority: 0.8 },

  // App pages — logged-in but publicly crawlable
  { path: "/signals", changeFrequency: "daily" as const, priority: 0.9 },
  { path: "/swarm", changeFrequency: "daily" as const, priority: 0.85 },
  { path: "/backtest", changeFrequency: "daily" as const, priority: 0.85 },
  { path: "/marketplace", changeFrequency: "weekly" as const, priority: 0.8 },
  { path: "/performance", changeFrequency: "daily" as const, priority: 0.75 },

  // Content
  { path: "/how-it-works", changeFrequency: "weekly" as const, priority: 0.7 },

  // Dashboard & Portfolio
  { path: "/dashboard", changeFrequency: "daily" as const, priority: 0.75 },
  { path: "/portfolio", changeFrequency: "daily" as const, priority: 0.7 },

  // Auth
  { path: "/auth/signin", changeFrequency: "yearly" as const, priority: 0.4 },

  // Misc
  { path: "/status", changeFrequency: "daily" as const, priority: 0.3 },
  { path: "/onboarding", changeFrequency: "yearly" as const, priority: 0.3 },

  // Strategies
  { path: "/strategies", changeFrequency: "daily" as const, priority: 0.8 },

  // Legal — low priority
  { path: "/privacy-policy", changeFrequency: "yearly" as const, priority: 0.2 },
  { path: "/terms-of-service", changeFrequency: "yearly" as const, priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [];

  // Static pages
  for (const page of PAGES) {
    const alternates: Record<string, string> = {};
    for (const locale of LOCALES) {
      alternates[locale] = `${siteUrl}${page.path}?lang=${locale}`;
    }
    alternates["x-default"] = `${siteUrl}${page.path}`;

    entries.push({
      url: `${siteUrl}${page.path}`,
      lastModified: now,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
      alternates: { languages: alternates },
    });
  }

  return entries;
}
