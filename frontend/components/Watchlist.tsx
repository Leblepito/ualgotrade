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
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWatchlist(saved);
    } catch {
       
      setWatchlist([]);
    }
  }, []);


  const add = useCallback((symbol: string) => {
    setWatchlist((prev) => {
      if (prev.includes(symbol)) return prev;
      const next = [...prev, symbol];
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      return next;
    });
    setShowAdd(false);
    setSearch("");
  }, []);

  const remove = useCallback((symbol: string) => {
    setWatchlist((prev) => {
      const next = prev.filter((s) => s !== symbol);
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const filtered = POPULAR_COINS.filter(
    (c) => !watchlist.includes(c) && c.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div
      className={`rounded-2xl backdrop-blur-xl overflow-hidden ${className}`}
      style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}
      >
        <div className="flex items-center gap-2">
          <span className="text-sm">⭐</span>
          <span className="text-sm font-semibold font-display" style={{ color: "var(--u2-text-primary)" }}>Watchlist</span>
          <span
            className="text-[10px] px-1.5 py-0.5 rounded font-mono-nums"
            style={{ background: "var(--u2-surface-hover)", color: "var(--u2-text-muted)" }}
          >
            {watchlist.length}
          </span>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#00f0ff]/10 hover:text-[#00f0ff] transition-colors text-lg"
          style={{ background: "var(--u2-surface-hover)", color: "var(--u2-text-muted)" }}
        >
          {showAdd ? "×" : "+"}
        </button>
      </div>

      {/* Add panel */}
      {showAdd && (
        <div className="px-3 py-2" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search coin..."
            className="w-full px-3 py-1.5 text-xs rounded-lg outline-none focus:border-[#00f0ff]/30"
            style={{
              background: "var(--u2-surface-hover)",
              border: "1px solid var(--u2-border-subtle)",
              color: "var(--u2-text-primary)",
            }}
          />
          <div className="flex flex-wrap gap-1 mt-2 max-h-24 overflow-y-auto">
            {filtered.slice(0, 10).map((c) => (
              <button
                key={c}
                onClick={() => add(c)}
                className="px-2 py-1 text-[10px] font-medium rounded-md hover:bg-[#00f0ff]/10 hover:border-[#00f0ff]/30 hover:text-[#00f0ff] transition-colors"
                style={{
                  background: "var(--u2-surface-hover)",
                  border: "1px solid var(--u2-border-subtle)",
                  color: "var(--u2-text-muted)",
                }}
              >
                + {c.replace("USDT", "")}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Watchlist items */}
      <div>
        {watchlist.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>No coins yet. Click + to add.</p>
          </div>
        ) : (
          watchlist.map((sym, idx) => (
            <div
              key={sym}
              className="flex items-center justify-between px-4 py-2.5 transition-colors group"
              style={{
                borderTop: idx > 0 ? "1px solid var(--u2-border-subtle)" : undefined,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--u2-surface-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <button
                onClick={() => onSelect?.(sym)}
                className="flex items-center gap-2 text-left flex-1"
              >
                <span className="text-xs font-bold" style={{ color: "var(--u2-text-primary)" }}>{sym.replace("USDT", "")}</span>
                <span className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>USDT</span>
              </button>
              <button
                onClick={() => remove(sym)}
                className="w-5 h-5 flex items-center justify-center rounded hover:text-[#ff3366] hover:bg-[#ff3366]/10 transition-colors opacity-0 group-hover:opacity-100 text-xs"
                style={{ color: "var(--u2-text-muted)" }}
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
