import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCoinDetail, getTopCoins } from "@/lib/coingecko";
import CoinStrategyPrompt from "@/components/coin/CoinStrategyPrompt";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";

export const revalidate = 3600; // ISR: revalidate every 1 hour

// Pre-render top 10 coins at build time to avoid CoinGecko rate limits.
// Remaining coins are generated on-demand via ISR (revalidate: 3600).
export async function generateStaticParams() {
  try {
    const coins = await getTopCoins(10);
    return coins.map((c) => ({ id: c.id }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const coin = await getCoinDetail(id);

  if (!coin) {
    return { title: "Coin Not Found | u2Algo" };
  }

  const sym = coin.symbol?.toUpperCase() ?? "";
  const price = coin.market_data?.current_price?.usd;
  const title = `${coin.name} (${sym}) — AI Trading Bot & Analysis | u2Algo`;
  const description = `Create an AI trading bot for ${coin.name} (${sym}).${price != null ? ` Live price $${price.toLocaleString()},` : ""} backtest strategies, and deploy automated trading on Binance.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/coins/${id}`,
      languages: { en: `/coins/${id}`, tr: `/coins/${id}?lang=tr` },
    },
    openGraph: {
      title,
      description,
      images: coin.image?.large ? [coin.image.large] : [],
      type: "website",
    },
    twitter: {
      card: "summary",
      title: `${coin.name} Trading Bot | u2Algo`,
      description,
    },
  };
}

export default async function CoinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const coin = await getCoinDetail(id);

  if (!coin || !coin.market_data) notFound();

  const sym = coin.symbol?.toUpperCase() ?? "";
  const price = coin.market_data.current_price?.usd ?? 0;
  const change24h = coin.market_data.price_change_percentage_24h ?? 0;
  const change7d = coin.market_data.price_change_percentage_7d ?? 0;
  const change30d = coin.market_data.price_change_percentage_30d ?? 0;
  const mcap = coin.market_data.market_cap?.usd ?? 0;
  const volume = coin.market_data.total_volume?.usd ?? 0;

  // JSON-LD: FinancialProduct + FAQPage schema for rich snippets
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "FinancialProduct",
      name: `${coin.name} (${sym})`,
      description: coin.description?.en?.replace(/<[^>]*>/g, "").slice(0, 300),
      url: `https://u2algo.com/coins/${id}`,
      image: coin.image?.large,
      provider: {
        "@type": "Organization",
        name: "u2Algo",
        url: "https://u2algo.com",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: `How to create a trading bot for ${coin.name}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `With u2Algo, describe your ${sym} trading strategy in plain English. Our AI generates Python code, backtests it against real Binance data, and deploys it as a live trading bot.`,
          },
        },
        {
          "@type": "Question",
          name: `What is the best trading strategy for ${coin.name}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `Popular strategies for ${sym} include RSI mean reversion (buy below 30, sell above 70), EMA crossover (21/55), Bollinger Band squeeze breakout, and SMC order block entries. Use u2Algo's AI to generate and backtest custom strategies.`,
          },
        },
        {
          "@type": "Question",
          name: `Is ${coin.name} a good coin to trade with bots?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `${coin.name} has a 24h trading volume of $${(volume / 1e6).toFixed(0)}M, making it ${volume > 100_000_000 ? "highly liquid and suitable" : "moderately suitable"} for automated trading. Always backtest your strategy before deploying a live bot.`,
          },
        },
      ],
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500 mb-6">
        <Link href="/coins" className="hover:text-slate-300 transition-colors">
          Coins
        </Link>
        <span>/</span>
        <span className="text-slate-300">{coin.name}</span>
      </div>

      {/* Hero */}
      <div className="flex items-center gap-4 mb-8">
        <img
          src={coin.image?.large ?? ""}
          alt={coin.name}
          width={64}
          height={64}
          className="rounded-xl"
        />
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white font-display">
            {coin.name}{" "}
            <span className="text-[#00f0ff]">{sym}</span>
          </h1>
          <div className="flex items-center gap-3 mt-1">
            {coin.market_cap_rank && (
              <span className="text-xs text-slate-400 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06]">
                Rank #{coin.market_cap_rank}
              </span>
            )}
            {coin.categories?.slice(0, 2).map((cat) => (
              <span
                key={cat}
                className="text-[10px] text-slate-500 px-2 py-0.5 rounded-full bg-white/[0.03] border border-white/[0.04]"
              >
                {cat}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Price + Market Data */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <MetricCard label="Price" value={`$${price.toLocaleString(undefined, { maximumFractionDigits: 6 })}`} />
        <MetricCard
          label="24h Change"
          value={`${change24h >= 0 ? "+" : ""}${change24h.toFixed(2)}%`}
          color={change24h >= 0 ? "#00ff88" : "#ff3366"}
        />
        <MetricCard label="Market Cap" value={mcap > 1e9 ? `$${(mcap / 1e9).toFixed(2)}B` : `$${(mcap / 1e6).toFixed(0)}M`} />
        <MetricCard label="Volume (24h)" value={volume > 1e9 ? `$${(volume / 1e9).toFixed(2)}B` : `$${(volume / 1e6).toFixed(0)}M`} />
      </div>

      {/* Extended price data */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <MetricCard label="7d Change" value={`${change7d >= 0 ? "+" : ""}${change7d.toFixed(2)}%`} color={change7d >= 0 ? "#00ff88" : "#ff3366"} />
        <MetricCard label="30d Change" value={`${change30d >= 0 ? "+" : ""}${change30d.toFixed(2)}%`} color={change30d >= 0 ? "#00ff88" : "#ff3366"} />
        <MetricCard label="24h High" value={`$${coin.market_data.high_24h?.usd?.toLocaleString() ?? "—"}`} />
        <MetricCard label="24h Low" value={`$${coin.market_data.low_24h?.usd?.toLocaleString() ?? "—"}`} />
      </div>

      {/* Strategy CTA — THE CONVERSION HOOK */}
      <div className="mb-8">
        <CoinStrategyPrompt symbol={sym} name={coin.name} />
      </div>

      {/* About */}
      {coin.description?.en && (
        <div className={cn(tw.card, "p-6 mb-8")}>
          <h2 className="text-sm font-bold text-white mb-3 font-display">
            About {coin.name}
          </h2>
          <div
            className="text-sm text-slate-400 leading-relaxed prose-invert [&_a]:text-[#00f0ff] [&_a]:no-underline [&_a:hover]:underline"
            dangerouslySetInnerHTML={{
              __html: coin.description.en.slice(0, 1500),
            }}
          />
        </div>
      )}

      {/* Supply info */}
      {(coin.market_data.circulating_supply || coin.market_data.total_supply) && (
        <div className="grid grid-cols-2 gap-3 mb-8">
          {coin.market_data.circulating_supply && (
            <MetricCard label="Circulating Supply" value={`${(coin.market_data.circulating_supply / 1e6).toFixed(2)}M ${sym}`} />
          )}
          {coin.market_data.total_supply && (
            <MetricCard label="Total Supply" value={`${(coin.market_data.total_supply / 1e6).toFixed(2)}M ${sym}`} />
          )}
        </div>
      )}

      {/* Links */}
      {(coin.links?.homepage?.[0] || coin.links?.twitter_screen_name) && (
        <div className={cn(tw.card, "p-4 mb-8")}>
          <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">
            Links
          </h2>
          <div className="flex flex-wrap gap-2">
            {coin.links.homepage?.[0] && (
              <a
                href={coin.links.homepage[0]}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs px-3 py-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] text-slate-300 hover:text-white hover:border-white/[0.12] transition-colors"
              >
                Website
              </a>
            )}
            {coin.links.twitter_screen_name && (
              <a
                href={`https://x.com/${coin.links.twitter_screen_name}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs px-3 py-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] text-slate-300 hover:text-white hover:border-white/[0.12] transition-colors"
              >
                X (Twitter)
              </a>
            )}
            {coin.links.subreddit_url && (
              <a
                href={coin.links.subreddit_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs px-3 py-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] text-slate-300 hover:text-white hover:border-white/[0.12] transition-colors"
              >
                Reddit
              </a>
            )}
          </div>
        </div>
      )}

      {/* FAQ Section — targets featured snippets */}
      <div className="mb-8 space-y-3">
        <h2 className="text-sm font-bold text-white font-display">
          Frequently Asked Questions
        </h2>
        <FAQ
          q={`How to create a trading bot for ${coin.name}?`}
          a={`With u2Algo, describe your ${sym} trading strategy in plain English (e.g., "Buy ${sym} when RSI drops below 30 on 4h chart"). Our AI generates Python code, backtests it against real Binance data, and deploys it as a live trading bot — no coding required.`}
        />
        <FAQ
          q={`What is the best trading strategy for ${coin.name}?`}
          a={`Popular ${sym} strategies include RSI mean reversion, EMA crossover (21/55), Bollinger Band squeeze breakout, and SMC order block entries. The best strategy depends on market conditions — use u2Algo's free backtest to test before going live.`}
        />
        <FAQ
          q={`Is ${coin.name} good for automated trading?`}
          a={`${coin.name} has a 24h volume of $${(volume / 1e6).toFixed(0)}M${volume > 100_000_000 ? ", making it highly liquid and well-suited for automated trading bots" : ". Consider the liquidity when setting position sizes for bot trading"}. Always backtest your strategy with real historical data before deploying live.`}
        />
      </div>

      {/* Bottom CTA */}
      <div className="text-center py-8 border-t border-white/[0.06]">
        <p className="text-sm text-slate-400 mb-4">
          Ready to automate your {coin.name} trading?
        </p>
        <Link
          href={`/strategies/new?prompt=${encodeURIComponent(`Create a trading strategy for ${sym}USDT`)}`}
          className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
        >
          Build Your {sym} Bot — Free
        </Link>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  color = "white",
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className={cn(tw.card, "p-3")}>
      <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
        {label}
      </p>
      <p className="text-lg font-bold tabular-nums font-mono" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

function FAQ({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 hover:border-white/[0.12] transition-colors">
      <summary className="text-sm font-medium text-white cursor-pointer list-none flex items-center justify-between gap-4">
        <span>{q}</span>
        <span className="text-slate-500 group-open:rotate-180 transition-transform flex-shrink-0">
          &#9662;
        </span>
      </summary>
      <p className="text-sm text-slate-400 mt-3 leading-relaxed">{a}</p>
    </details>
  );
}
