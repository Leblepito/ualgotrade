import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/lib/site";
import { getTopCoins } from "@/lib/coingecko";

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
  { path: "/coins", changeFrequency: "daily" as const, priority: 0.85 },
  { path: "/blog", changeFrequency: "weekly" as const, priority: 0.8 },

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

  // ─── Static pages ───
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

  // ─── Dynamic coin pages (top 500 by market cap) ───
  try {
    const coins = await getTopCoins(250);
    for (const coin of coins) {
      entries.push({
        url: `${siteUrl}/coins/${coin.id}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.6,
        alternates: {
          languages: {
            en: `${siteUrl}/coins/${coin.id}`,
            tr: `${siteUrl}/coins/${coin.id}?lang=tr`,
            "x-default": `${siteUrl}/coins/${coin.id}`,
          },
        },
      });
    }
  } catch {
    // CoinGecko unavailable — skip coin URLs, static pages still generated
  }

  // ─── Blog posts (file-system based) ───
  try {
    const fs = await import("fs");
    const path = await import("path");
    const blogDir = path.join(process.cwd(), "content/blog/en");
    if (fs.existsSync(blogDir)) {
      const files = fs.readdirSync(blogDir).filter((f: string) => f.endsWith(".mdx"));
      for (const file of files) {
        const slug = file.replace(/\.mdx$/, "");
        entries.push({
          url: `${siteUrl}/blog/${slug}`,
          lastModified: now,
          changeFrequency: "weekly",
          priority: 0.7,
          alternates: {
            languages: {
              en: `${siteUrl}/blog/${slug}`,
              tr: `${siteUrl}/blog/${slug}?lang=tr`,
              "x-default": `${siteUrl}/blog/${slug}`,
            },
          },
        });
      }
    }
  } catch {
    // Blog directory doesn't exist yet — skip
  }

  return entries;
}
