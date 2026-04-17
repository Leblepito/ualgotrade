import type { Metadata } from "next";
import { SITE_NAME, OG_IMAGE_PATH } from "@/lib/site";

interface PageMetadataOptions {
  /** Page title (without site name suffix) */
  title: string;
  /** Page description for SEO */
  description: string;
  /** Canonical path, e.g. "/analysis" */
  path: string;
  /** Optional keywords array */
  keywords?: string[];
  /** Override OG image path (defaults to site OG image) */
  ogImage?: string;
}

const SUPPORTED_LOCALES = ["en", "tr", "th", "ar", "ru", "zh"] as const;

/**
 * Factory function to create consistent Metadata objects for pages.
 *
 * Generates title, description, canonical URL, alternate language URLs,
 * OpenGraph, and Twitter card metadata from minimal input.
 *
 * @example
 * ```ts
 * export const metadata = createPageMetadata({
 *   title: "Trading Bots",
 *   description: "AI-powered trading bots with real-time performance tracking.",
 *   path: "/bot",
 * });
 * ```
 */
export function createPageMetadata(options: PageMetadataOptions): Metadata {
  const { title, description, path, keywords, ogImage } = options;

  const languageAlternates: Record<string, string> = {};
  for (const locale of SUPPORTED_LOCALES) {
    languageAlternates[locale] = `${path}?lang=${locale}`;
  }
  languageAlternates["x-default"] = path;

  return {
    title,
    description,
    ...(keywords && { keywords }),
    alternates: {
      canonical: path,
      languages: languageAlternates,
    },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      type: "website",
      url: path,
      images: [
        {
          url: ogImage || OG_IMAGE_PATH,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
    },
  };
}
