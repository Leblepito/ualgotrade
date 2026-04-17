import type { Metadata } from "next";
import MarketplaceDetailClient from "./MarketplaceDetailClient";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_URL || "http://localhost:8080";

interface MarketplaceItem {
  name: string;
  slug: string;
  description: string | null;
  category: string;
  provider: string;
  priceUsd: number;
  isFree: boolean;
  isSubscription: boolean;
  iconEmoji: string;
  ratingAvg: number;
  ratingCount: number;
  downloadCount: number;
  creatorDisplayName?: string;
  winRate?: number | null;
  riskScore?: number | null;
}

async function fetchItem(slug: string): Promise<MarketplaceItem | null> {
  try {
    const res = await fetch(
      `${BACKEND_URL}/api/marketplace/indicators/${slug}`,
      {
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10_000),
        next: { revalidate: 3600 },
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as MarketplaceItem;
  } catch {
    return null;
  }
}

function categoryLabel(cat: string): string {
  switch (cat) {
    case "bot":
      return "Algo Bot";
    case "strategy":
      return "Strategy";
    case "education":
      return "Education";
    default:
      return "Indicator";
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await fetchItem(slug);

  if (!item) {
    return { title: "Product Not Found | u2Algo" };
  }

  const type = categoryLabel(item.category);
  const title = `${item.name} — ${type} | u2Algo Marketplace`;
  const description =
    item.description?.slice(0, 160) ||
    `${item.name} ${type.toLowerCase()} on u2Algo Marketplace. ${item.isFree ? "Free" : `$${item.priceUsd}`} — ${item.downloadCount.toLocaleString()} users.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/marketplace/${slug}`,
      languages: {
        en: `/marketplace/${slug}?lang=en`,
        tr: `/marketplace/${slug}?lang=tr`,
        "x-default": `/marketplace/${slug}`,
      },
    },
    openGraph: {
      title,
      description,
      type: "website",
      url: `/marketplace/${slug}`,
    },
    twitter: {
      card: "summary",
      title: `${item.name} | u2Algo Marketplace`,
      description,
    },
  };
}

export default async function MarketplaceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await fetchItem(slug);

  const jsonLd = item
    ? {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: item.name,
        description:
          item.description?.slice(0, 300) ||
          `${item.name} ${categoryLabel(item.category).toLowerCase()} for algorithmic trading.`,
        url: `https://u2algo.com/marketplace/${slug}`,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web, Windows, macOS, Linux",
        author: {
          "@type": "Organization",
          name: "u2Algo",
          url: "https://u2algo.com",
        },
        offers: {
          "@type": "Offer",
          price: item.isFree ? "0" : String(item.priceUsd),
          priceCurrency: "USD",
          availability: "https://schema.org/InStock",
          seller: {
            "@type": "Person",
            name: item.creatorDisplayName || item.provider,
          },
        },
        ...(item.ratingAvg > 0 && {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: item.ratingAvg.toFixed(1),
            ratingCount: item.ratingCount,
            bestRating: "5",
            worstRating: "1",
          },
        }),
        additionalProperty: [
          ...(item.winRate !== undefined && item.winRate !== null
            ? [
                {
                  "@type": "PropertyValue",
                  name: "Win Rate",
                  value: `${item.winRate.toFixed(1)}%`,
                },
              ]
            : []),
          ...(item.riskScore !== undefined && item.riskScore !== null
            ? [
                {
                  "@type": "PropertyValue",
                  name: "Risk Score",
                  value: item.riskScore.toFixed(1),
                },
              ]
            : []),
        ],
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <MarketplaceDetailClient params={params} />
    </>
  );
}
