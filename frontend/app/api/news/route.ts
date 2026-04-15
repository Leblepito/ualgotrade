import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const FEEDS: Record<string, string> = {
  coindesk: "https://www.coindesk.com/arc/outboundfeeds/rss/",
  cointelegraph: "https://cointelegraph.com/rss",
};

function extractCDATA(xml: string, tag: string): string {
  const cdata = xml.match(new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, "i"));
  if (cdata) return cdata[1].trim();
  const plain = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return plain ? plain[1].replace(/<[^>]+>/g, "").trim() : "";
}

interface RSSItem {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  source: string;
}

function parseRSSItems(xml: string, source: string): RSSItem[] {
  const items: RSSItem[] = [];
  const itemRegex = /<item[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const content = match[1];
    const title = extractCDATA(content, "title");
    // <link> in RSS is sometimes not a proper tag — try both patterns
    const linkFromTag = content.match(/<link[^>]*>([^<]*)<\/link>/i)?.[1]?.trim()
      || content.match(/<link\s*\/?>([^<]+)/i)?.[1]?.trim()
      || "";
    const description = extractCDATA(content, "description").slice(0, 220);
    const pubDate = extractCDATA(content, "pubDate");

    if (title && linkFromTag) {
      items.push({ title, link: linkFromTag, description, pubDate, source });
    }
    if (items.length >= 10) break;
  }
  return items;
}

async function fetchFeed(source: string): Promise<RSSItem[]> {
  const url = FEEDS[source];
  if (!url) return [];
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8_000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; u2algo-rss/1.0)" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRSSItems(xml, source === "coindesk" ? "CoinDesk" : "CoinTelegraph");
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const feed = request.nextUrl.searchParams.get("feed") ?? "all";

  const sources =
    feed === "all"
      ? Object.keys(FEEDS)
      : FEEDS[feed]
      ? [feed]
      : Object.keys(FEEDS);

  const results = await Promise.all(sources.map(fetchFeed));
  const allItems = results.flat();

  // Sort newest-first
  allItems.sort(
    (a, b) =>
      new Date(b.pubDate || 0).getTime() - new Date(a.pubDate || 0).getTime()
  );

  return NextResponse.json({ items: allItems, count: allItems.length });
}
