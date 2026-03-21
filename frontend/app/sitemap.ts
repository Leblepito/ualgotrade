import type { MetadataRoute } from "next";

import { getSiteUrl, LOCALE_META } from "@/lib/site";
import { getBlogPosts } from "@/lib/blog";

const LOCALES = ["en", "tr", "th", "ar", "ru", "zh"] as const;

const PAGES = [
  // Core — highest traffic and conversion value
  { path: "/", changeFrequency: "weekly" as const, priority: 1.0 },
  { path: "/indicators", changeFrequency: "daily" as const, priority: 1.0 },
  { path: "/pricing", changeFrequency: "weekly" as const, priority: 0.95 },
  { path: "/auth/register", changeFrequency: "yearly" as const, priority: 0.9 },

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

  // Dynamic blog posts
  try {
    const posts = await getBlogPosts("en");
    for (const post of posts) {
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
  } catch {
    // Blog content not yet generated — skip
  }

  return entries;
}
