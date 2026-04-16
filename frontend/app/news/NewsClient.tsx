"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";

const Footer = dynamic(
  () => import("@/components/Footer").then((m) => m.Footer),
  { ssr: true }
);

/* ── Types ───────────────────────────────────────────────── */
type Tab = "feed" | "news" | "analysis";

interface NewsArticle {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  source: string;
}

interface Signal {
  symbol: string;
  direction: string;
  confidence: number;
  timestamp?: string;
  timeframe?: string;
  entry_price?: number;
  rsi?: number;
}

/* ── Config ──────────────────────────────────────────────── */
const TABS: { id: Tab; label: string }[] = [
  { id: "feed", label: "Feed" },
  { id: "news", label: "News" },
  { id: "analysis", label: "Analysis" },
];

const TRADERS = [
  { handle: "efloud", name: "eFloud" },
  { handle: "CryptoCobain", name: "CryptoCobain" },
  { handle: "lookonchain", name: "Lookonchain" },
  { handle: "WatcherGuru", name: "Watcher Guru" },
  { handle: "PeterLBrandt", name: "Peter Brandt" },
  { handle: "WhalePanda", name: "WhalePanda" },
];

const ANALYSIS_SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT"];

/* ── Twitter widgets loader ──────────────────────────────── */
function useTwitterWidgets(active: boolean) {
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const existing = document.getElementById("twitter-wjs");
    if (existing) {
      (window as typeof window & { twttr?: { widgets?: { load: () => void } } })
        .twttr?.widgets?.load();
      return;
    }
    const script = document.createElement("script");
    script.id = "twitter-wjs";
    script.src = "https://platform.twitter.com/widgets.js";
    script.async = true;
    document.body.appendChild(script);
  }, [active]);
}

/* ── Feed Tab ────────────────────────────────────────────── */
function FeedTab() {
  useTwitterWidgets(true);

  return (
    <div>
      <p className="text-sm text-slate-500 mb-6">
        Latest posts from top crypto traders — powered by Twitter.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {TRADERS.map((trader) => (
          <div
            key={trader.handle}
            className="rounded-xl border border-white/[0.06] bg-white/[0.02] overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <span className="text-sm font-semibold text-white">{trader.name}</span>
                <span className="ml-2 text-xs text-slate-500">@{trader.handle}</span>
              </div>
              <a
                href={`https://twitter.com/${trader.handle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[#00f0ff] hover:text-white transition-colors"
              >
                Follow
              </a>
            </div>
            <div className="p-3 min-h-[320px] bg-black/20">
              {/* Twitter timeline widget — renders via widgets.js */}
              <a
                className="twitter-timeline"
                data-theme="dark"
                data-tweet-limit="3"
                data-chrome="noheader nofooter noborders transparent"
                href={`https://twitter.com/${trader.handle}`}
              >
                Tweets by @{trader.handle}
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── News Card ───────────────────────────────────────────── */
function NewsCard({ article }: { article: NewsArticle }) {
  const date = article.pubDate
    ? new Date(article.pubDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const sourceColor =
    article.source === "CoinDesk" ? "text-[#00f0ff]" : "text-[#a855f7]";

  return (
    <a
      href={article.link}
      target="_blank"
      rel="noopener noreferrer"
      className="group block rounded-xl border border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12] hover:bg-white/[0.04] transition-all duration-200 p-4"
    >
      <div className="flex items-center gap-2 mb-2">
        <span className={`text-[11px] font-bold uppercase tracking-widest ${sourceColor}`}>
          {article.source}
        </span>
        {date && (
          <span className="text-[11px] text-slate-600">{date}</span>
        )}
      </div>
      <h3 className="text-sm font-semibold text-white leading-snug group-hover:text-[#00f0ff] transition-colors line-clamp-2 mb-2">
        {article.title}
      </h3>
      {article.description && (
        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
          {article.description}
        </p>
      )}
    </a>
  );
}

/* ── News Tab ────────────────────────────────────────────── */
function NewsTab() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<"all" | "coindesk" | "cointelegraph">("all");

  const load = useCallback(async (feed: string) => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`/api/news?feed=${feed}`, {
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) throw new Error("Feed error");
      const data = await res.json();
      setArticles(data.items ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(filter);
  }, [filter, load]);

  const SOURCES: { id: "all" | "coindesk" | "cointelegraph"; label: string }[] = [
    { id: "all", label: "All Sources" },
    { id: "coindesk", label: "CoinDesk" },
    { id: "cointelegraph", label: "CoinTelegraph" },
  ];

  return (
    <div>
      {/* Source filter */}
      <div className="flex items-center gap-2 mb-6">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setFilter(s.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
              filter === s.id
                ? "bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/25"
                : "border border-white/[0.06] bg-white/[0.02] text-slate-400 hover:text-white hover:border-white/[0.12]"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-white/[0.05] bg-white/[0.02] animate-pulse"
            />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="text-center py-16 text-slate-500">
          <p className="text-sm">Unable to load news feed.</p>
          <button
            type="button"
            onClick={() => load(filter)}
            className="mt-3 text-xs text-[#00f0ff] hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && articles.length === 0 && (
        <p className="text-center py-16 text-sm text-slate-500">No articles available.</p>
      )}

      {!loading && !error && articles.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {articles.map((article, i) => (
            <NewsCard key={`${article.link}-${i}`} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Signal Card ─────────────────────────────────────────── */
function SignalCard({ signal }: { signal: Signal }) {
  const isLong = signal.direction?.toUpperCase().includes("LONG") || signal.direction?.toUpperCase() === "BUY";
  const dirColor = isLong ? "text-[#00ff88]" : "text-[#ff3366]";
  const dirBg = isLong ? "bg-[#00ff88]/10 border-[#00ff88]/20" : "bg-[#ff3366]/10 border-[#ff3366]/20";

  const confidence = typeof signal.confidence === "number"
    ? Math.round(signal.confidence * (signal.confidence <= 1 ? 100 : 1))
    : null;

  const symbol = signal.symbol?.replace("USDT", "") ?? signal.symbol;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 hover:border-white/[0.10] transition-all duration-200">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <span className="text-base font-bold text-white font-display">{symbol}</span>
          {signal.timeframe && (
            <span className="ml-2 text-[11px] text-slate-500">{signal.timeframe}</span>
          )}
        </div>
        <span
          className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-bold border ${dirBg} ${dirColor}`}
        >
          {signal.direction?.toUpperCase()}
        </span>
      </div>

      {confidence !== null && (
        <div className="mb-3">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-slate-500">Confidence</span>
            <span className={dirColor}>{confidence}%</span>
          </div>
          <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${isLong ? "bg-[#00ff88]" : "bg-[#ff3366]"}`}
              style={{ width: `${confidence}%` }}
            />
          </div>
        </div>
      )}

      {signal.entry_price && (
        <div className="text-xs text-slate-500">
          Entry <span className="text-slate-300 font-mono-nums">${signal.entry_price.toLocaleString()}</span>
        </div>
      )}
    </div>
  );
}

/* ── Analysis Tab ────────────────────────────────────────── */
function AnalysisTab() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadSignals = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const results = await Promise.allSettled(
        ANALYSIS_SYMBOLS.map((symbol) =>
          fetch(`/api/signals-v2?symbol=${symbol}`, {
            signal: AbortSignal.timeout(10_000),
          }).then((r) => (r.ok ? r.json() : null))
        )
      );
      const loaded: Signal[] = results.flatMap((r) =>
        r.status === "fulfilled" && r.value ? [r.value as Signal] : []
      );
      setSignals(loaded);
      if (loaded.length === 0) setError(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSignals();
  }, [loadSignals]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-slate-500">AI consensus signals for top pairs.</p>
        <Link
          href="/signals"
          className="text-xs text-[#00f0ff] hover:text-white transition-colors"
        >
          Full signals →
        </Link>
      </div>

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ANALYSIS_SYMBOLS.map((s) => (
            <div key={s} className="h-28 rounded-xl border border-white/[0.05] bg-white/[0.02] animate-pulse" />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="text-center py-16">
          <p className="text-sm text-slate-500 mb-3">Signals unavailable — AI Engine may be offline.</p>
          <button
            type="button"
            onClick={loadSignals}
            className="text-xs text-[#00f0ff] hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && signals.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {signals.map((sig) => (
            <SignalCard key={sig.symbol} signal={sig} />
          ))}
        </div>
      )}

      <p className="mt-8 text-[11px] text-slate-600 text-center">
        Signals are for informational purposes only and do not constitute financial advice.
      </p>
    </div>
  );
}

/* ── NewsClient ──────────────────────────────────────────── */
export function NewsClient() {
  const [activeTab, setActiveTab] = useState<Tab>("feed");

  return (
    <div className="min-h-screen flex flex-col bg-black">
      <Navbar />

      <main className="flex-grow">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {/* Page header */}
          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">
              Crypto News &amp; Feed
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Trader feeds, live crypto news, and AI market analysis in one place.
            </p>
          </div>

          {/* Tab bar */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.02] border border-white/[0.05] mb-8">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                  activeTab === tab.id
                    ? "bg-[#00f0ff]/15 text-[#00f0ff] shadow-sm border border-[#00f0ff]/20"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          {activeTab === "feed" && <FeedTab />}
          {activeTab === "news" && <NewsTab />}
          {activeTab === "analysis" && <AnalysisTab />}
        </div>
      </main>

      <Footer />
    </div>
  );
}
