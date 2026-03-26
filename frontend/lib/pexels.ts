// ============================================================
// PEXELS — Query catalogs and client-side fetch helper
// ============================================================

export interface PexelsResult {
  id: number;
  url: string;
  thumbnail: string;
  alt: string;
  photographer: string;
  avgColor?: string;
  videoUrl?: string;
}

// ── Query Catalogs ──

export const TRADING_QUERIES: Record<string, string> = {
  hero: "cryptocurrency trading dark screen",
  dashboard: "financial dashboard dark analytics",
  bot: "robot automation technology dark",
  signals: "stock market chart green red candles",
  backtest: "financial analysis data chart",
  performance: "trading profit growth chart",
  indicators: "technical analysis candlestick chart dark",
  marketplace: "digital marketplace technology",
};

export const EDUCATION_QUERIES: Record<string, string> = {
  hero: "online learning education technology",
  games: "gaming controller neon dark",
  academy: "math formulas chalkboard",
  arena: "esports competition arena dark",
  school: "online course laptop study",
};

export const BLOG_QUERIES: Record<string, string> = {
  trading: "cryptocurrency bitcoin trading",
  education: "financial education learning",
  news: "breaking news technology",
  tutorials: "tutorial guide step by step",
};

export const LANDING_QUERIES: Record<string, string> = {
  hero: "cryptocurrency trading platform dark futuristic",
  features: "technology features grid dark",
  testimonial: "business professional portrait",
  partners: "stock exchange trading floor",
};

export const ROOSTER_QUERIES: Record<string, string> = {
  shamo: "Japanese fighting rooster Shamo",
  aseel: "Indian Aseel rooster strong",
  thai_game: "Thai golden rooster",
  silkie: "Chinese Silkie chicken fluffy white",
  ogye: "black Korean chicken Ogye",
  arena: "cockfighting arena traditional asian",
  village: "Japanese village cherry blossom",
  temple: "Asian dark temple dragon",
  market: "Chinese night market lanterns",
  forge: "blacksmith forge fire dark",
  springs: "hot spring onsen steam",
  mountain: "Asian mountain peak clouds dragon",
};

// ── Client-side fetch with caching ──

const cache = new Map<string, { data: PexelsResult[]; ts: number }>();
const CACHE_TTL = 3600_000; // 1 hour

export async function fetchPexels(
  query: string,
  type: "photos" | "videos" = "photos",
  perPage = 5,
  orientation: "landscape" | "portrait" | "square" = "landscape"
): Promise<PexelsResult[]> {
  const key = `${type}:${query}:${perPage}:${orientation}`;

  // Check in-memory cache
  const cached = cache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.data;
  }

  try {
    const params = new URLSearchParams({
      q: query,
      type,
      per_page: String(perPage),
      orientation,
    });

    const res = await fetch(`/api/images?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) return [];

    const data: PexelsResult[] = await res.json();
    cache.set(key, { data, ts: Date.now() });
    return data;
  } catch {
    return [];
  }
}

// Get a single random image from results
export async function fetchPexelsOne(
  query: string,
  type: "photos" | "videos" = "photos",
  orientation: "landscape" | "portrait" | "square" = "landscape"
): Promise<PexelsResult | null> {
  const results = await fetchPexels(query, type, 5, orientation);
  if (results.length === 0) return null;
  // Pick a consistent one based on query hash (not truly random — stable per query)
  const idx = Math.abs(hashCode(query)) % results.length;
  return results[idx];
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return hash;
}
