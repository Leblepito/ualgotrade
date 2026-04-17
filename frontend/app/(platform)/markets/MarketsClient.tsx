"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useBinanceStream } from "@/hooks/useBinanceStream";

/* ── Types ─────────────────────────────────────────────── */

type SortKey = "rank" | "price" | "priceChangePct24h" | "volume24h";
type SortDir = "asc" | "desc";
type Category = "all" | "top20" | "layer1" | "defi" | "meme";

interface Coin {
  rank: number;
  symbol: string;
  baseAsset: string;
  price: number;
  priceChangePct24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  trades24h: number;
  isLayer1: boolean;
  isDefi: boolean;
  isMeme: boolean;
}

interface Overview {
  totalVolume24h: number;
  btcDominance: number;
  gainers: number;
  losers: number;
  totalPairs: number;
}

/* ── Formatters ─────────────────────────────────────────── */

function fmtUsd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

function fmtPrice(p: number): string {
  if (p >= 10_000) return p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (p >= 100) return p.toFixed(2);
  if (p >= 1) return p.toFixed(4);
  if (p >= 0.001) return p.toFixed(6);
  return p.toFixed(8);
}

/* ── Sub-components ─────────────────────────────────────── */

function StatCard({
  label,
  value,
  sub,
  color = "text-white",
}: {
  label: string;
  value: string;
  sub: string;
  color?: string;
}) {
  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 py-3">
      <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-xl font-bold font-mono ${color}`}>{value}</p>
      <p className="text-xs text-slate-600 mt-0.5">{sub}</p>
    </div>
  );
}

function ChangeCell({ pct }: { pct: number }) {
  const pos = pct >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums ${
        pos ? "text-emerald-400" : "text-rose-400"
      }`}
    >
      {pos ? "↑" : "↓"}
      {pos ? "+" : ""}
      {pct.toFixed(2)}%
    </span>
  );
}

function SortBtn({
  col,
  label,
  sortKey,
  sortDir,
  onSort,
  className = "",
}: {
  col: SortKey;
  label: string;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (k: SortKey) => void;
  className?: string;
}) {
  const active = sortKey === col;
  return (
    <button
      type="button"
      onClick={() => onSort(col)}
      className={`inline-flex items-center gap-1 hover:text-white transition-colors ${className}`}
    >
      {label}
      {active ? (
        sortDir === "asc" ? (
          <span className="text-cyan-400 text-xs">↑</span>
        ) : (
          <span className="text-cyan-400 text-xs">↓</span>
        )
      ) : (
        <span className="opacity-30 text-xs">⇅</span>
      )}
    </button>
  );
}

function CoinRow({
  coin,
  livePrice,
  liveChangePct,
}: {
  coin: Coin;
  livePrice?: number;
  liveChangePct?: number;
}) {
  const price = livePrice ?? coin.price;
  const pct = liveChangePct ?? coin.priceChangePct24h;

  return (
    <tr className="hover:bg-white/[0.02] transition-colors group">
      <td className="px-4 py-3 text-slate-500 font-mono text-xs w-10">{coin.rank}</td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-white">{coin.baseAsset}</span>
          <span className="text-slate-600 text-xs">/USDT</span>
        </div>
      </td>
      <td className="px-4 py-3 text-right font-mono text-sm text-white tabular-nums">
        ${fmtPrice(price)}
      </td>
      <td className="px-4 py-3 text-right">
        <ChangeCell pct={pct} />
      </td>
      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
        ${fmtPrice(coin.high24h)}
      </td>
      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
        ${fmtPrice(coin.low24h)}
      </td>
      <td className="px-4 py-3 text-right font-mono text-xs text-slate-400 tabular-nums">
        {fmtUsd(coin.volume24h)}
      </td>
      <td className="px-4 py-3 text-right">
        <Link
          href={`/indicators?symbol=${coin.symbol}`}
          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-cyan-500/30 bg-cyan-500/[0.08] text-cyan-400 hover:bg-cyan-500/20 hover:border-cyan-500/50 transition-colors opacity-0 group-hover:opacity-100"
        >
          Analyze
        </Link>
      </td>
    </tr>
  );
}

function CoinCard({
  coin,
  livePrice,
  liveChangePct,
}: {
  coin: Coin;
  livePrice?: number;
  liveChangePct?: number;
}) {
  const price = livePrice ?? coin.price;
  const pct = liveChangePct ?? coin.priceChangePct24h;

  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-600 font-mono tabular-nums">#{coin.rank}</span>
          <span className="font-semibold text-white">{coin.baseAsset}</span>
          <span className="text-slate-600 text-xs">/USDT</span>
        </div>
        <div className="flex items-center gap-3 mt-1">
          <span className="font-mono text-sm text-white tabular-nums">${fmtPrice(price)}</span>
          <ChangeCell pct={pct} />
        </div>
        <div className="text-xs text-slate-600 mt-1">Vol {fmtUsd(coin.volume24h)}</div>
      </div>
      <Link
        href={`/indicators?symbol=${coin.symbol}`}
        className="shrink-0 px-3 py-1.5 text-xs font-semibold rounded-lg border border-cyan-500/30 bg-cyan-500/[0.08] text-cyan-400 hover:bg-cyan-500/20 transition-colors"
      >
        Analyze
      </Link>
    </div>
  );
}

/* ── Main Component ─────────────────────────────────────── */

const CATEGORIES: { key: Category; label: string }[] = [
  { key: "all", label: "All" },
  { key: "top20", label: "Top 20" },
  { key: "layer1", label: "Layer 1" },
  { key: "defi", label: "DeFi" },
  { key: "meme", label: "Meme" },
];

export default function MarketsClient() {
  const [coins, setCoins] = useState<Coin[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  /* ── Data fetch ── */
  const fetchMarkets = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true);
    try {
      const res = await fetch("/api/markets", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setCoins(data.coins ?? []);
      setOverview(data.overview ?? null);
      setLastRefresh(new Date());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMarkets();
    const interval = setInterval(() => fetchMarkets(), 60_000);
    return () => clearInterval(interval);
  }, [fetchMarkets]);

  /* ── Live prices via WebSocket (top 20 only) ── */
  const top20Symbols = useMemo(() => coins.slice(0, 20).map((c) => c.symbol), [coins]);
  const { tickers } = useBinanceStream(top20Symbols);

  /* ── Sort toggle ── */
  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "rank" ? "asc" : "desc");
    }
  }

  /* ── Filter → Sort pipeline ── */
  const displayed = useMemo(() => {
    let list = coins;

    // Category filter
    if (category === "top20") list = list.slice(0, 20);
    else if (category === "layer1") list = list.filter((c) => c.isLayer1);
    else if (category === "defi") list = list.filter((c) => c.isDefi);
    else if (category === "meme") list = list.filter((c) => c.isMeme);

    // Search
    if (search.trim()) {
      const q = search.trim().toUpperCase();
      list = list.filter((c) => c.baseAsset.includes(q) || c.symbol.includes(q));
    }

    // Sort
    return [...list].sort((a, b) => {
      const mul = sortDir === "asc" ? 1 : -1;
      return (a[sortKey] - b[sortKey]) * mul;
    });
  }, [coins, category, search, sortKey, sortDir]);

  /* ── Render ── */
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">

        {/* Page header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white font-display">Markets</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Live Binance data
              {overview && ` · ${overview.totalPairs} USDT pairs`}
              {lastRefresh && (
                <span className="ml-2">· {lastRefresh.toLocaleTimeString()}</span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchMarkets(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors disabled:opacity-50"
          >
            <span>↻</span>
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Stats cards */}
        {overview && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="24h Volume"
              value={fmtUsd(overview.totalVolume24h)}
              sub="All USDT pairs"
            />
            <StatCard
              label="BTC Vol Share"
              value={`${overview.btcDominance.toFixed(1)}%`}
              sub="of total USDT volume"
            />
            <StatCard
              label="Gainers"
              value={String(overview.gainers)}
              sub="24h positive"
              color="text-emerald-400"
            />
            <StatCard
              label="Losers"
              value={String(overview.losers)}
              sub="24h negative"
              color="text-rose-400"
            />
          </div>
        )}

        {/* Filters row */}
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative max-w-xs w-full sm:w-auto">
            <input
              type="text"
              placeholder="Search symbol..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-3 py-2 bg-white/[0.04] border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/40 focus:ring-1 focus:ring-cyan-500/20 transition-colors"
            />
          </div>

          {/* Category tabs */}
          <div className="flex gap-1 bg-white/[0.02] rounded-xl p-1 border border-white/[0.05] overflow-x-auto">
            {CATEGORIES.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-all ${
                  category === key
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Loading skeleton */}
        {loading && (
          <div className="space-y-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="h-12 bg-white/[0.03] rounded-xl animate-pulse"
                style={{ opacity: 1 - i * 0.06 }}
              />
            ))}
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-sm text-rose-400">
            {error}
            <button
              type="button"
              onClick={() => fetchMarkets(true)}
              className="ml-3 underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Desktop table */}
        {!loading && !error && (
          <>
            <div className="hidden md:block overflow-hidden rounded-xl border border-white/[0.06]">
              <table className="w-full text-sm">
                <thead className="bg-white/[0.02]">
                  <tr className="border-b border-white/[0.06] text-slate-500 text-xs">
                    <th className="px-4 py-3 text-left font-medium w-12">
                      <SortBtn col="rank" label="#" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                    </th>
                    <th className="px-4 py-3 text-left font-medium">Symbol</th>
                    <th className="px-4 py-3 text-right font-medium">
                      <SortBtn col="price" label="Price" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="ml-auto" />
                    </th>
                    <th className="px-4 py-3 text-right font-medium">
                      <SortBtn col="priceChangePct24h" label="24h %" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="ml-auto" />
                    </th>
                    <th className="px-4 py-3 text-right font-medium text-slate-500">24h High</th>
                    <th className="px-4 py-3 text-right font-medium text-slate-500">24h Low</th>
                    <th className="px-4 py-3 text-right font-medium">
                      <SortBtn col="volume24h" label="24h Volume" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="ml-auto" />
                    </th>
                    <th className="px-4 py-3 text-right font-medium w-24" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.03]">
                  {displayed.map((coin) => {
                    const live = tickers[coin.symbol];
                    return (
                      <CoinRow
                        key={coin.symbol}
                        coin={coin}
                        livePrice={live?.price}
                        liveChangePct={live?.priceChangePct24h}
                      />
                    );
                  })}
                  {displayed.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-16 text-center text-slate-600">
                        No coins match your filter
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden space-y-2">
              {displayed.map((coin) => {
                const live = tickers[coin.symbol];
                return (
                  <CoinCard
                    key={coin.symbol}
                    coin={coin}
                    livePrice={live?.price}
                    liveChangePct={live?.priceChangePct24h}
                  />
                );
              })}
              {displayed.length === 0 && (
                <p className="text-center text-slate-600 py-16 text-sm">No coins match your filter</p>
              )}
            </div>
          </>
        )}

        {/* Footer note */}
        {!loading && !error && (
          <p className="text-xs text-slate-700 pb-2">
            Data sourced from Binance public API. Volume figures are 24h USDT quote volume.
            BTC Vol Share reflects Binance USDT pair volume, not global market cap dominance.
          </p>
        )}
      </div>
    </div>
  );
}
