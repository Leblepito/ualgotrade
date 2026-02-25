"use client";

import React, { useState, useEffect, useCallback } from "react";

/* ------------------------------------------------------------------ */
/*  Watchlist — user's favorite coins with quick access                 */
/* ------------------------------------------------------------------ */

const WATCHLIST_KEY = "u2algo_watchlist";

const POPULAR_COINS = [
  "BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT", "BNBUSDT",
  "DOGEUSDT", "ADAUSDT", "AVAXUSDT", "DOTUSDT", "LINKUSDT",
  "MATICUSDT", "ATOMUSDT", "NEARUSDT", "ARBUSDT", "OPUSDT",
];

interface WatchlistProps {
  onSelect?: (symbol: string) => void;
  className?: string;
}

export function Watchlist({ onSelect, className = "" }: WatchlistProps) {
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(WATCHLIST_KEY) || "[]");
      setWatchlist(saved);
    } catch {
      setWatchlist([]);
    }
  }, []);

  const save = useCallback((list: string[]) => {
    setWatchlist(list);
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
  }, []);

  const add = useCallback((symbol: string) => {
    if (!watchlist.includes(symbol)) {
      save([...watchlist, symbol]);
    }
    setShowAdd(false);
    setSearch("");
  }, [watchlist, save]);

  const remove = useCallback((symbol: string) => {
    save(watchlist.filter((s) => s !== symbol));
  }, [watchlist, save]);

  const filtered = POPULAR_COINS.filter(
    (c) => !watchlist.includes(c) && c.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={`rounded-2xl border border-white/5 bg-slate-900/60 backdrop-blur-xl overflow-hidden ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <span className="text-sm">⭐</span>
          <span className="text-sm font-semibold text-white">Watchlist</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400">{watchlist.length}</span>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-cyan-500/10 text-slate-400 hover:text-cyan-400 transition-colors text-lg"
        >
          {showAdd ? "×" : "+"}
        </button>
      </div>

      {/* Add panel */}
      {showAdd && (
        <div className="px-3 py-2 border-b border-white/5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search coin..."
            className="w-full px-3 py-1.5 text-xs rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 outline-none focus:border-cyan-500/30"
          />
          <div className="flex flex-wrap gap-1 mt-2 max-h-24 overflow-y-auto">
            {filtered.slice(0, 10).map((c) => (
              <button
                key={c}
                onClick={() => add(c)}
                className="px-2 py-1 text-[10px] font-medium rounded-md bg-white/5 border border-white/10 text-slate-300 hover:bg-cyan-500/10 hover:border-cyan-500/30 hover:text-cyan-300 transition-colors"
              >
                + {c.replace("USDT", "")}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Watchlist items */}
      <div className="divide-y divide-white/[0.03]">
        {watchlist.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <p className="text-xs text-slate-500">No coins yet. Click + to add.</p>
          </div>
        ) : (
          watchlist.map((sym) => (
            <div
              key={sym}
              className="flex items-center justify-between px-4 py-2.5 hover:bg-white/[0.02] transition-colors group"
            >
              <button
                onClick={() => onSelect?.(sym)}
                className="flex items-center gap-2 text-left flex-1"
              >
                <span className="text-xs font-bold text-white">{sym.replace("USDT", "")}</span>
                <span className="text-[10px] text-slate-500">USDT</span>
              </button>
              <button
                onClick={() => remove(sym)}
                className="w-5 h-5 flex items-center justify-center rounded text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100 text-xs"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
