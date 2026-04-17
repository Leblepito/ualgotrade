import type { Metadata } from "next";
import Link from "next/link";
import { getAllPosts } from "@/lib/mdx";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Blog — AI Trading Strategies & Guides | u2Algo",
  description:
    "Learn how to create AI trading bots, backtest strategies, and automate your crypto trading. Expert guides on RSI, MACD, Elliott Wave, Smart Money Concepts and more.",
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  const posts = getAllPosts("en");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "u2Algo Blog",
    description: "AI trading strategies, guides, and platform updates",
    url: "https://u2algo.com/blog",
    publisher: {
      "@type": "Organization",
      name: "u2Algo",
      url: "https://u2algo.com",
    },
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Header */}
      <div className="mb-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#a855f7]/20 bg-[#a855f7]/[0.03] px-3 py-1 text-[11px] font-semibold text-[#a855f7] mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a855f7]" />
          Blog
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-display mb-2">
          AI Trading <span className="text-[#00f0ff]">Guides & Insights</span>
        </h1>
        <p className="text-sm text-slate-400 max-w-xl">
          Learn how to create trading bots, backtest strategies, and automate your crypto portfolio with AI.
        </p>
      </div>

      {/* Post List */}
      {posts.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-slate-500 text-sm">Blog posts coming soon. Stay tuned!</p>
        </div>
      ) : (
        <div className="space-y-6">
          {posts.map((post, i) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className={cn(
                tw.card,
                tw.cardHover,
                "block p-6 hover:border-[#00f0ff]/20 transition-all animate-fade-in group",
              )}
              style={{ animationDelay: `${i * 80}ms`, animationFillMode: "backwards" }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-bold text-white group-hover:text-[#00f0ff] transition-colors mb-2">
                    {post.title}
                  </h2>
                  <p className="text-sm text-slate-400 line-clamp-2 mb-3">
                    {post.description}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>{new Date(post.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                    <span>·</span>
                    <span>{post.readingTime} min read</span>
                    <span>·</span>
                    <span>{post.author}</span>
                  </div>
                </div>
              </div>

              {post.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-slate-400"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}

      {/* Bottom CTA */}
      <div className="mt-12 text-center border-t border-white/[0.06] pt-8">
        <p className="text-sm text-slate-400 mb-4">
          Ready to put these strategies into action?
        </p>
        <Link
          href="/strategies/new"
          className="inline-flex px-6 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
        >
          Create Your AI Trading Bot
        </Link>
      </div>
    </div>
  );
}
