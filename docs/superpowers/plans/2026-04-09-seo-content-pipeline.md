# SEO Content Pipeline — Programmatic Coin Pages + Blog

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a programmatic SEO system that generates 3000+ coin pages (ISR) and a blog infrastructure (MDX) to capture long-tail organic traffic from Product Hunt and beyond.

**Architecture:** CoinGecko API provides coin metadata (name, description, logo, social links). Binance API provides live price/kline data for listed pairs. Next.js ISR (Incremental Static Regeneration) renders coin pages on-demand with 1h revalidation. Blog uses local MDX files with frontmatter. Dynamic sitemap includes all coin + blog pages. Two languages: English (primary) + Turkish.

**Tech Stack:** Next.js 16 ISR, CoinGecko API (free tier), Binance REST (existing proxy), MDX (@next/mdx + gray-matter), generateMetadata, JSON-LD (Cryptocurrency schema), dynamic sitemap.ts

---

## Scope: 3 Independent Sub-Plans

This plan covers 3 subsystems that can be implemented independently:

| Sub-Plan | Pages | SEO Impact | Priority |
|----------|-------|-----------|----------|
| A. Coin Pages (Programmatic SEO) | 3000+ ISR pages | Highest — long-tail keywords | 1 |
| B. Blog Infrastructure (MDX) | ~20 initial articles | Medium — thought leadership | 2 |
| C. Sitemap + Metadata Expansion | 0 new pages | Foundation — indexation | 3 (do first, fastest) |

Execute order: C → A → B (C is a dependency for A and B)

---

## Sub-Plan C: Dynamic Sitemap + Metadata Expansion

### File Structure

```
frontend/
  app/
    sitemap.ts              # MODIFY — add coin + blog URLs dynamically
    robots.ts               # MODIFY — add coin/blog allow rules
  lib/
    coingecko.ts            # CREATE — CoinGecko API client (coin list + metadata)
    metadata.ts             # MODIFY — add generateCoinMetadata helper
```

### Task C1: CoinGecko API Client

**Files:**
- Create: `frontend/lib/coingecko.ts`

- [ ] **Step 1: Create CoinGecko client with rate-limited fetcher**

```typescript
// frontend/lib/coingecko.ts
const COINGECKO_BASE = "https://api.coingecko.com/api/v3";
const CACHE_TTL = 3600_000; // 1 hour

interface CoinListItem {
  id: string;
  symbol: string;
  name: string;
}

interface CoinDetail {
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
    price_change_percentage_24h: number;
    price_change_percentage_7d: number;
    price_change_percentage_30d: number;
  };
  links: { homepage: string[]; blockchain_site: string[]; twitter_screen_name: string };
  categories: string[];
  genesis_date: string | null;
}

let coinListCache: { data: CoinListItem[]; ts: number } | null = null;

export async function getCoinList(): Promise<CoinListItem[]> {
  if (coinListCache && Date.now() - coinListCache.ts < CACHE_TTL) {
    return coinListCache.data;
  }
  const res = await fetch(`${COINGECKO_BASE}/coins/list`, {
    signal: AbortSignal.timeout(10_000),
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error(`CoinGecko list failed: ${res.status}`);
  const data: CoinListItem[] = await res.json();
  coinListCache = { data, ts: Date.now() };
  return data;
}

export async function getCoinDetail(id: string): Promise<CoinDetail | null> {
  try {
    const res = await fetch(
      `${COINGECKO_BASE}/coins/${id}?localization=true&tickers=false&community_data=false&developer_data=false`,
      { signal: AbortSignal.timeout(10_000), next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function getTopCoins(limit: number = 100): Promise<CoinListItem[]> {
  const res = await fetch(
    `${COINGECKO_BASE}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=${limit}&page=1`,
    { signal: AbortSignal.timeout(10_000), next: { revalidate: 3600 } }
  );
  if (!res.ok) return [];
  return await res.json();
}
```

- [ ] **Step 2: Verify CoinGecko client compiles**

Run: `cd frontend && npx tsc --noEmit lib/coingecko.ts`

- [ ] **Step 3: Commit**

```bash
git add frontend/lib/coingecko.ts
git commit -m "feat(seo): add CoinGecko API client with caching"
```

### Task C2: Expand Dynamic Sitemap

**Files:**
- Modify: `frontend/app/sitemap.ts`

- [ ] **Step 1: Update sitemap.ts to include coin pages dynamically**

The existing sitemap.ts generates ~24 static URLs. Expand it to fetch top 500 coins from CoinGecko and include `/coins/{id}` URLs.

```typescript
// Add to existing sitemap.ts
import { getTopCoins } from "@/lib/coingecko";

// Inside the sitemap() function, after existing URLs:
// Coin pages — top 500 by market cap
try {
  const coins = await getTopCoins(500);
  for (const coin of coins) {
    urls.push({
      url: `${BASE}/coins/${coin.id}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.6,
      alternates: { languages: { en: `${BASE}/coins/${coin.id}`, tr: `${BASE}/coins/${coin.id}?lang=tr` } },
    });
  }
} catch { /* CoinGecko unavailable — skip coin URLs */ }
```

- [ ] **Step 2: Build to verify sitemap generation**

Run: `cd frontend && npx next build`

- [ ] **Step 3: Commit**

```bash
git add frontend/app/sitemap.ts
git commit -m "feat(seo): expand sitemap with top 500 coin pages"
```

---

## Sub-Plan A: Programmatic Coin Pages (ISR)

### File Structure

```
frontend/
  app/
    coins/
      page.tsx              # CREATE — coin directory listing (/coins)
      [id]/
        page.tsx            # CREATE — individual coin page with ISR (/coins/bitcoin)
  components/
    coin/
      CoinPriceCard.tsx     # CREATE — live price display with Binance data
      CoinMetaCard.tsx      # CREATE — description, links, categories
      CoinStrategyPrompt.tsx # CREATE — "Create a bot for this coin" CTA
```

### Task A1: Coin Directory Page

**Files:**
- Create: `frontend/app/coins/page.tsx`

- [ ] **Step 1: Create coin directory page with metadata**

```typescript
// frontend/app/coins/page.tsx
import type { Metadata } from "next";
import { getTopCoins } from "@/lib/coingecko";
import Link from "next/link";

export const revalidate = 3600; // ISR: 1 hour

export const metadata: Metadata = {
  title: "Cryptocurrency Directory | u2Algo",
  description: "Browse 3000+ cryptocurrencies. View live prices, market data, and create AI trading bots for any coin.",
  alternates: { canonical: "/coins" },
};

export default async function CoinsPage() {
  const coins = await getTopCoins(100);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-white font-display mb-2">
        Cryptocurrency <span className="text-[#00f0ff]">Directory</span>
      </h1>
      <p className="text-sm text-slate-400 mb-8">
        Browse {coins.length}+ cryptocurrencies. Create AI trading bots for any coin.
      </p>
      {/* Grid of coin cards with links to /coins/[id] */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {coins.map((coin) => (
          <Link key={coin.id} href={`/coins/${coin.id}`}
            className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-[#00f0ff]/20 transition-all">
            <div className="flex items-center gap-3">
              <span className="text-lg font-bold text-white uppercase">{coin.symbol}</span>
              <span className="text-sm text-slate-400">{coin.name}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Build and verify**

Run: `cd frontend && npx next build`

- [ ] **Step 3: Commit**

### Task A2: Individual Coin Page with generateMetadata

**Files:**
- Create: `frontend/app/coins/[id]/page.tsx`
- Create: `frontend/components/coin/CoinStrategyPrompt.tsx`

- [ ] **Step 1: Create coin detail page with ISR + dynamic metadata**

```typescript
// frontend/app/coins/[id]/page.tsx
import type { Metadata } from "next";
import { getCoinDetail, getCoinList } from "@/lib/coingecko";
import { notFound } from "next/navigation";
import CoinStrategyPrompt from "@/components/coin/CoinStrategyPrompt";

export const revalidate = 3600; // ISR: revalidate every 1 hour

// Pre-render top 100 coins at build time, rest on-demand
export async function generateStaticParams() {
  try {
    const coins = await getTopCoins(100);
    return coins.map((c) => ({ id: c.id }));
  } catch { return []; }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const coin = await getCoinDetail(id);
  if (!coin) return { title: "Coin Not Found | u2Algo" };

  const title = `${coin.name} (${coin.symbol.toUpperCase()}) Trading Bot & Analysis | u2Algo`;
  const description = `Create an AI trading bot for ${coin.name}. Live ${coin.symbol.toUpperCase()} price, backtest strategies, and deploy automated trading.`;

  return {
    title,
    description,
    alternates: { canonical: `/coins/${id}` },
    openGraph: { title, description, images: [coin.image.large] },
  };
}

export default async function CoinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const coin = await getCoinDetail(id);
  if (!coin) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FinancialProduct",
    name: `${coin.name} (${coin.symbol.toUpperCase()})`,
    description: coin.description?.en?.slice(0, 300),
    url: `https://u2algo.com/coins/${id}`,
    image: coin.image.large,
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <div className="flex items-center gap-4 mb-8">
        <img src={coin.image.large} alt={coin.name} width={64} height={64} className="rounded-xl" />
        <div>
          <h1 className="text-2xl font-bold text-white font-display">
            {coin.name} <span className="text-[#00f0ff]">{coin.symbol.toUpperCase()}</span>
          </h1>
          {coin.market_cap_rank && (
            <span className="text-xs text-slate-400">Rank #{coin.market_cap_rank}</span>
          )}
        </div>
      </div>

      {/* Price + Market Data (from CoinGecko, revalidated hourly) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <PriceCard label="Price" value={`$${coin.market_data.current_price.usd.toLocaleString()}`} />
        <PriceCard label="24h Change"
          value={`${coin.market_data.price_change_percentage_24h?.toFixed(2)}%`}
          color={coin.market_data.price_change_percentage_24h >= 0 ? "#00ff88" : "#ff3366"} />
        <PriceCard label="Market Cap" value={`$${(coin.market_data.market_cap.usd / 1e9).toFixed(2)}B`} />
        <PriceCard label="Volume (24h)" value={`$${(coin.market_data.total_volume.usd / 1e6).toFixed(0)}M`} />
      </div>

      {/* Description */}
      {coin.description?.en && (
        <div className="mb-8 rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
          <h2 className="text-sm font-bold text-white mb-3">About {coin.name}</h2>
          <div className="text-sm text-slate-400 leading-relaxed prose-invert"
            dangerouslySetInnerHTML={{ __html: coin.description.en.slice(0, 1000) }} />
        </div>
      )}

      {/* Strategy CTA — the conversion hook */}
      <CoinStrategyPrompt symbol={coin.symbol.toUpperCase()} name={coin.name} />

      {/* FAQ Schema for featured snippets */}
      <div className="mt-8 space-y-4">
        <h2 className="text-sm font-bold text-white">Frequently Asked Questions</h2>
        <FAQ q={`How to create a trading bot for ${coin.name}?`}
          a={`With u2Algo, describe your ${coin.symbol.toUpperCase()} trading strategy in plain English. Our AI generates the code, backtests it against real data, and deploys it as a live bot on Binance.`} />
        <FAQ q={`What is the best strategy for ${coin.name}?`}
          a={`Popular strategies for ${coin.symbol.toUpperCase()} include RSI mean reversion, EMA crossover, and SMC order block entries. Use u2Algo's AI to generate and backtest custom strategies.`} />
      </div>
    </div>
  );
}

function PriceCard({ label, value, color = "white" }: { label: string; value: string; color?: string }) {
  return (
    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
      <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{label}</p>
      <p className="text-lg font-bold tabular-nums" style={{ color }}>{value}</p>
    </div>
  );
}

function FAQ({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
      <summary className="text-sm font-medium text-white cursor-pointer list-none flex items-center justify-between">
        {q}
        <span className="text-slate-500 group-open:rotate-180 transition-transform">&#9662;</span>
      </summary>
      <p className="text-sm text-slate-400 mt-3 leading-relaxed">{a}</p>
    </details>
  );
}
```

- [ ] **Step 2: Create CoinStrategyPrompt CTA component**

```typescript
// frontend/components/coin/CoinStrategyPrompt.tsx
"use client";
import Link from "next/link";

export default function CoinStrategyPrompt({ symbol, name }: { symbol: string; name: string }) {
  const prompt = `Create an RSI mean reversion strategy for ${symbol}USDT on 4h timeframe with ATR-based stop loss`;

  return (
    <div className="rounded-xl bg-gradient-to-r from-[#00f0ff]/10 to-[#0080ff]/10 border border-[#00f0ff]/20 p-6">
      <h3 className="text-lg font-bold text-white font-display mb-2">
        Create an AI Trading Bot for {name}
      </h3>
      <p className="text-sm text-slate-400 mb-4">
        Describe your strategy in plain English. AI codes, tests & deploys your {symbol} bot.
      </p>
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 mb-4">
        <p className="text-xs text-slate-500 font-mono">{prompt}</p>
      </div>
      <Link
        href={`/strategies/new?prompt=${encodeURIComponent(prompt)}`}
        className="inline-flex px-6 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
      >
        Try This Strategy Free
      </Link>
    </div>
  );
}
```

- [ ] **Step 3: Build and verify**

Run: `cd frontend && npx next build`

- [ ] **Step 4: Commit**

```bash
git add frontend/app/coins/ frontend/components/coin/
git commit -m "feat(seo): add programmatic coin pages with ISR + strategy CTA"
```

---

## Sub-Plan B: Blog Infrastructure (MDX)

### File Structure

```
frontend/
  app/
    blog/
      page.tsx              # CREATE — blog index
      [slug]/
        page.tsx            # CREATE — individual blog post
  content/
    blog/
      en/
        getting-started-ai-trading-bot.mdx   # CREATE — first article
        rsi-strategy-guide.mdx               # CREATE — SEO article
      tr/
        ai-trading-bot-nasil-olusturulur.mdx # CREATE — Turkish article
  lib/
    mdx.ts                  # CREATE — MDX parser + frontmatter reader
  package.json              # MODIFY — add gray-matter, @next/mdx
```

### Task B1: Install MDX Dependencies

**Files:**
- Modify: `frontend/package.json`

- [ ] **Step 1: Install gray-matter and next-mdx-remote**

Run: `cd frontend && npm install gray-matter next-mdx-remote`

- [ ] **Step 2: Commit**

```bash
git add frontend/package.json frontend/package-lock.json
git commit -m "deps: add gray-matter + next-mdx-remote for blog"
```

### Task B2: MDX Parser Utility

**Files:**
- Create: `frontend/lib/mdx.ts`

- [ ] **Step 1: Create MDX reader with frontmatter**

```typescript
// frontend/lib/mdx.ts
import fs from "fs";
import path from "path";
import matter from "gray-matter";

const CONTENT_DIR = path.join(process.cwd(), "content/blog");

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  date: string;
  author: string;
  tags: string[];
  locale: string;
  content: string;
  readingTime: number;
}

export function getAllPosts(locale: string = "en"): BlogPost[] {
  const dir = path.join(CONTENT_DIR, locale);
  if (!fs.existsSync(dir)) return [];

  return fs.readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((filename) => {
      const slug = filename.replace(/\.mdx$/, "");
      return getPostBySlug(slug, locale);
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b!.date).getTime() - new Date(a!.date).getTime()) as BlogPost[];
}

export function getPostBySlug(slug: string, locale: string = "en"): BlogPost | null {
  const filePath = path.join(CONTENT_DIR, locale, `${slug}.mdx`);
  if (!fs.existsSync(filePath)) return null;

  const raw = fs.readFileSync(filePath, "utf-8");
  const { data, content } = matter(raw);
  const wordCount = content.split(/\s+/).length;
  const readingTime = Math.ceil(wordCount / 200);

  return {
    slug,
    title: data.title || slug,
    description: data.description || "",
    date: data.date || new Date().toISOString(),
    author: data.author || "u2Algo Team",
    tags: data.tags || [],
    locale,
    content,
    readingTime,
  };
}
```

- [ ] **Step 2: Commit**

### Task B3: Blog Index + Post Pages

**Files:**
- Create: `frontend/app/blog/page.tsx`
- Create: `frontend/app/blog/[slug]/page.tsx`

- [ ] **Step 1: Create blog index page**

Server component that lists all posts, with metadata for SEO.

- [ ] **Step 2: Create blog post page with generateMetadata**

Server component that renders MDX content with Article JSON-LD schema.

- [ ] **Step 3: Create first 3 seed articles**

```
content/blog/en/getting-started-ai-trading-bot.mdx
content/blog/en/rsi-strategy-guide.mdx
content/blog/en/prompt-to-bot-tutorial.mdx
content/blog/tr/ai-trading-bot-nasil-olusturulur.mdx
```

Each article includes:
- Frontmatter: title, description, date, author, tags
- Internal links to `/strategies/new` (conversion hook)
- FAQ section for featured snippets

- [ ] **Step 4: Update sitemap.ts to include blog posts**

- [ ] **Step 5: Build and verify**

- [ ] **Step 6: Commit**

```bash
git add frontend/app/blog/ frontend/content/blog/ frontend/lib/mdx.ts
git commit -m "feat(seo): add blog infrastructure with MDX + seed articles"
```

---

## Execution Order

```
C1 → C2 → A1 → A2 → B1 → B2 → B3
```

Total estimated tasks: 7 (each with 3-6 steps)
Total new files: ~15
Total new pages: 3000+ coin pages (ISR) + blog index + blog posts

## Dependencies

- CoinGecko API: Free tier (30 req/min) — sufficient for ISR with 1h revalidation
- Binance API: Already integrated — no changes needed
- gray-matter + next-mdx-remote: New npm dependencies
- No backend changes required — all frontend/Next.js

## SEO Impact Projection

| Source | Estimated Pages | Target Keywords | Monthly Impressions (6mo) |
|--------|----------------|----------------|--------------------------|
| Coin pages | 3000+ | "{coin} trading bot", "how to trade {coin}" | 50K-200K |
| Blog posts | 20-50 | "AI trading bot", "RSI strategy", "backtest tutorial" | 10K-50K |
| Existing pages | 27 | "crypto trading platform", "algorithmic trading" | 5K-20K |
