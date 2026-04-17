import type { Metadata } from "next";
import Link from "next/link";
import { getTopCoins } from "@/lib/coingecko";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";

export const revalidate = 3600; // ISR: revalidate every 1 hour

export const metadata: Metadata = {
  title: "Cryptocurrency Directory — 3000+ Coins | u2Algo",
  description:
    "Browse cryptocurrencies by market cap. View live prices, 24h changes, and create AI trading bots for any coin. Bitcoin, Ethereum, Solana and more.",
  alternates: { canonical: "/coins" },
  openGraph: {
    title: "Cryptocurrency Directory | u2Algo",
    description: "Browse 3000+ cryptocurrencies. Create AI trading bots for any coin.",
  },
};

export default async function CoinsPage() {
  const coins = await getTopCoins(100);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Cryptocurrency Directory",
    description: "Browse cryptocurrencies and create AI trading bots",
    url: "https://u2algo.com/coins",
    numberOfItems: coins.length,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#00f0ff]/20 bg-[#00f0ff]/[0.03] px-3 py-1 text-[11px] font-semibold text-[#00f0ff] mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00f0ff] animate-live-dot" />
          Live Market Data
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-display mb-2">
          Cryptocurrency <span className="text-[#00f0ff]">Directory</span>
        </h1>
        <p className="text-sm text-slate-400 max-w-xl">
          Browse top cryptocurrencies by market cap. Click any coin to view detailed analysis
          and create an AI-powered trading bot.
        </p>
      </div>

      {/* Coin Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {coins.map((coin, i) => {
          const change = coin.price_change_percentage_24h ?? 0;
          const isPositive = change >= 0;

          return (
            <Link
              key={coin.id}
              href={`/coins/${coin.id}`}
              className={cn(
                tw.card,
                tw.cardHover,
                "p-4 hover:border-[#00f0ff]/20 transition-all animate-fade-in group",
              )}
              style={{
                animationDelay: `${Math.min(i * 30, 300)}ms`,
                animationFillMode: "backwards",
              }}
            >
              <div className="flex items-center gap-3 mb-3">
                {coin.image && (
                  <img
                    src={coin.image}
                    alt={coin.name}
                    width={32}
                    height={32}
                    className="rounded-full"
                    loading="lazy"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h2 className="text-sm font-bold text-white group-hover:text-[#00f0ff] transition-colors truncate">
                    {coin.name}
                  </h2>
                  <span className="text-[10px] text-slate-500 uppercase font-mono">
                    {coin.symbol}
                    {coin.market_cap_rank && (
                      <span className="ml-1 text-slate-600">#{coin.market_cap_rank}</span>
                    )}
                  </span>
                </div>
              </div>

              <div className="flex items-end justify-between">
                <span className="text-sm font-bold text-white tabular-nums font-mono">
                  ${coin.current_price?.toLocaleString(undefined, { maximumFractionDigits: 6 }) ?? "—"}
                </span>
                <span
                  className={`text-xs font-bold tabular-nums ${
                    isPositive ? "text-[#00ff88]" : "text-[#ff3366]"
                  }`}
                >
                  {isPositive ? "+" : ""}
                  {change.toFixed(2)}%
                </span>
              </div>

              {coin.market_cap > 0 && (
                <div className="mt-2 text-[10px] text-slate-500 tabular-nums">
                  MCap: ${(coin.market_cap / 1e9).toFixed(2)}B
                </div>
              )}
            </Link>
          );
        })}
      </div>

      {/* Bottom CTA */}
      <div className="mt-12 text-center">
        <p className="text-sm text-slate-400 mb-4">
          Can&apos;t find your coin? Use our Strategy Builder to create bots for any trading pair.
        </p>
        <Link
          href="/strategies/new"
          className="inline-flex px-6 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
        >
          Create AI Trading Bot
        </Link>
      </div>
    </div>
  );
}
