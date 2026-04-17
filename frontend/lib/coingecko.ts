/**
 * CoinGecko API client for programmatic SEO coin pages.
 *
 * Free tier: 30 req/min. All responses cached via Next.js ISR (revalidate: 3600).
 * Used for: coin metadata, market data, descriptions, logos, categories.
 * Live price/kline data continues to come from Binance (already integrated).
 */

const COINGECKO_BASE = "https://api.coingecko.com/api/v3";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface CoinListItem {
  id: string;
  symbol: string;
  name: string;
}

export interface CoinMarketItem {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number | null;
  total_volume: number;
  price_change_percentage_24h: number | null;
  price_change_percentage_7d_in_currency?: number | null;
}

export interface CoinDetail {
  id: string;
  symbol: string;
  name: string;
  description: { en: string; tr?: string };
  image: { thumb: string; small: string; large: string };
  market_cap_rank: number | null;
  market_data: {
    current_price: { usd: number };
    market_cap: { usd: number };
    total_volume: { usd: number };
    price_change_percentage_24h: number | null;
    price_change_percentage_7d: number | null;
    price_change_percentage_30d: number | null;
    high_24h: { usd: number };
    low_24h: { usd: number };
    circulating_supply: number | null;
    total_supply: number | null;
  };
  links: {
    homepage: string[];
    blockchain_site: string[];
    twitter_screen_name: string;
    subreddit_url: string;
  };
  categories: string[];
  genesis_date: string | null;
}

/* ------------------------------------------------------------------ */
/*  In-memory cache (server-side, survives ISR revalidation cycle)     */
/* ------------------------------------------------------------------ */

let coinListCache: { data: CoinListItem[]; ts: number } | null = null;
const CACHE_TTL = 3600_000; // 1 hour

/* ------------------------------------------------------------------ */
/*  API Functions                                                      */
/* ------------------------------------------------------------------ */

/**
 * Fetch the full coin list (id, symbol, name only — lightweight).
 * Cached for 1 hour in memory + ISR.
 */
export async function getCoinList(): Promise<CoinListItem[]> {
  if (coinListCache && Date.now() - coinListCache.ts < CACHE_TTL) {
    return coinListCache.data;
  }

  const res = await fetch(`${COINGECKO_BASE}/coins/list`, {
    signal: AbortSignal.timeout(15_000),
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    console.error(`CoinGecko /coins/list failed: ${res.status}`);
    return coinListCache?.data ?? [];
  }

  const data: CoinListItem[] = await res.json();
  coinListCache = { data, ts: Date.now() };
  return data;
}

/**
 * Fetch top coins by market cap with price data (for directory page).
 * Each item includes: price, market cap, volume, 24h change, image.
 */
export async function getTopCoins(limit: number = 100): Promise<CoinMarketItem[]> {
  const res = await fetch(
    `${COINGECKO_BASE}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=${limit}&page=1&price_change_percentage=7d`,
    {
      signal: AbortSignal.timeout(15_000),
      next: { revalidate: 3600 },
    },
  );

  if (!res.ok) {
    console.error(`CoinGecko /coins/markets failed: ${res.status}`);
    return [];
  }

  return await res.json();
}

/**
 * Fetch detailed coin data for individual coin page.
 * Includes: description, links, categories, full market data.
 */
export async function getCoinDetail(id: string): Promise<CoinDetail | null> {
  try {
    const res = await fetch(
      `${COINGECKO_BASE}/coins/${id}?localization=true&tickers=false&community_data=false&developer_data=false`,
      {
        signal: AbortSignal.timeout(15_000),
        next: { revalidate: 3600 },
      },
    );

    if (!res.ok) {
      console.error(`CoinGecko /coins/${id} failed: ${res.status}`);
      return null;
    }

    return await res.json();
  } catch (err) {
    console.error(`CoinGecko /coins/${id} error:`, err);
    return null;
  }
}

/**
 * Search coins by query string (for autocomplete/search).
 */
export async function searchCoins(query: string): Promise<CoinListItem[]> {
  if (!query || query.length < 2) return [];

  const list = await getCoinList();
  const q = query.toLowerCase();

  return list
    .filter(
      (c) =>
        c.symbol.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.id.includes(q),
    )
    .slice(0, 20);
}
