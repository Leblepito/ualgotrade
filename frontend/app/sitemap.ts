import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/lib/site";
import { getAllPosts } from "@/lib/blog-data";

// Legacy import fallback
let getBlogPosts: ((lang: string) => Promise<Array<{ slug: string; date?: string }>>) | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  getBlogPosts = require("@/lib/blog").getBlogPosts;
} catch { /* blog module not available */ }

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

  // Blog and content
  { path: "/blog", changeFrequency: "daily" as const, priority: 0.85 },
  { path: "/how-it-works", changeFrequency: "weekly" as const, priority: 0.7 },

  // Education
  { path: "/education", changeFrequency: "weekly" as const, priority: 0.75 },
  { path: "/education/academy", changeFrequency: "weekly" as const, priority: 0.7 },
  { path: "/education/academy/correlation-matrix", changeFrequency: "monthly" as const, priority: 0.6 },
  { path: "/education/academy/risk-reward", changeFrequency: "monthly" as const, priority: 0.6 },
  { path: "/education/academy/probability", changeFrequency: "monthly" as const, priority: 0.6 },
  { path: "/education/academy/volatility", changeFrequency: "monthly" as const, priority: 0.6 },
  { path: "/education/academy/portfolio", changeFrequency: "monthly" as const, priority: 0.6 },
  { path: "/education/arena", changeFrequency: "daily" as const, priority: 0.65 },
  { path: "/education/games", changeFrequency: "weekly" as const, priority: 0.6 },

  // Education games
  { path: "/education/games/rooster-world", changeFrequency: "weekly" as const, priority: 0.65 },
  { path: "/education/games/market-pacman", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/bollinger-storm", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/block-master", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/shinobi-temple", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/predict", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/bot-bet", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/school", changeFrequency: "weekly" as const, priority: 0.6 },
  { path: "/education/wallet", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/kids", changeFrequency: "monthly" as const, priority: 0.45 },

  // Games (standalone service pages)
  { path: "/education/games/trading-arena", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/candle-quiz", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/entry-sniper", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/risk-roulette", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/education/games/wallet", changeFrequency: "monthly" as const, priority: 0.4 },

  // School modules
  { path: "/education/school/candle-quiz", changeFrequency: "monthly" as const, priority: 0.5 },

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

  // Dynamic blog posts — from mock data
  const mockPosts = getAllPosts();
  for (const post of mockPosts) {
    const alternates: Record<string, string> = {};
    for (const locale of LOCALES) {
      alternates[locale] = `${siteUrl}/blog/${post.slug}?lang=${locale}`;
    }
    alternates["x-default"] = `${siteUrl}/blog/${post.slug}`;

    entries.push({
      url: `${siteUrl}/blog/${post.slug}`,
      lastModified: post.date ? new Date(post.date) : now,
      changeFrequency: "monthly",
      priority: 0.7,
      alternates: { languages: alternates },
    });
  }

  // Additional blog posts from CMS (if available)
  if (getBlogPosts) {
    try {
      const cmsPosts = await getBlogPosts("en");
      for (const post of cmsPosts) {
        if (mockPosts.some(m => m.slug === post.slug)) continue;
        entries.push({
          url: `${siteUrl}/blog/${post.slug}`,
          lastModified: post.date ? new Date(post.date) : now,
          changeFrequency: "monthly",
          priority: 0.7,
        });
      }
    } catch { /* CMS not available */ }
  }

  return entries;
}
