"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";

interface SymbolSelectorProps {
  currentSymbol: string;
  onSymbolChange: (symbol: string) => void;
}

interface BinanceSymbolInfo {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  status: string;
}

const DEFAULT_FAVORITES = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"];
const FAVORITES_KEY = "u2algo-favorite-symbols";
const RECENT_KEY = "u2algo-recent-symbols";
const MAX_RECENT = 10;

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export const SymbolSelector: React.FC<SymbolSelectorProps> = ({ currentSymbol, onSymbolChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [allSymbols, setAllSymbols] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>(DEFAULT_FAVORITES);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    setFavorites(loadFromStorage(FAVORITES_KEY, DEFAULT_FAVORITES));
    setRecent(loadFromStorage(RECENT_KEY, []));
  }, []);
  const [loading, setLoading] = useState(false);
  const popupRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch symbols from Binance
  useEffect(() => {
    let cancelled = false;
    const fetchSymbols = async () => {
      setLoading(true);
      try {
        const res = await fetch("https://fapi.binance.com/fapi/v1/exchangeInfo");
        const data = await res.json();
        if (cancelled) return;
        const symbols = (data.symbols as BinanceSymbolInfo[])
          .filter((s) => s.status === "TRADING" && s.quoteAsset === "USDT")
          .map((s) => s.symbol)
          .sort();
        setAllSymbols(symbols);
      } catch {
        // Fallback to defaults
        setAllSymbols(DEFAULT_FAVORITES);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchSymbols();
    return () => { cancelled = true; };
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const onClick = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [isOpen]);

  // Close on escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  // Auto-focus search input
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const toggleFavorite = useCallback((sym: string) => {
    setFavorites((prev) => {
      const next = prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym];
      saveToStorage(FAVORITES_KEY, next);
      return next;
    });
  }, []);

  const selectSymbol = useCallback((sym: string) => {
    onSymbolChange(sym);
    setIsOpen(false);
    setQuery("");
    setRecent((prev) => {
      const next = [sym, ...prev.filter((s) => s !== sym)].slice(0, MAX_RECENT);
      saveToStorage(RECENT_KEY, next);
      return next;
    });
  }, [onSymbolChange]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (!q) return [];
    return allSymbols.filter((s) => s.includes(q)).slice(0, 50);
  }, [query, allSymbols]);

  const baseAsset = currentSymbol.replace("USDT", "");

  return (
    <div className="relative z-[100]" ref={popupRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 pl-4 pr-10 py-3 bg-white/[0.02] hover:bg-white/[0.04] border border-white/[0.06] rounded-2xl backdrop-blur-md transition-all duration-300 w-full sm:w-auto sm:min-w-[180px] group"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-[#00f0ff] to-blue-600 flex items-center justify-center text-white font-bold text-xs shadow-lg shadow-[#00f0ff]/20">
          {baseAsset.slice(0, 4)}
        </div>
        <div className="flex flex-col items-start">
          <span className="text-xs text-slate-400 font-medium tracking-wider">ASSET</span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-100">{currentSymbol}</span>
            <span className="rounded-md border border-white/[0.06] bg-white/[0.02] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-slate-400">
              Binance
            </span>
          </div>
        </div>

        <svg
          className={`absolute right-4 w-5 h-5 text-slate-400 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 w-80 mt-2 bg-[#0d1117]/95 backdrop-blur-xl border border-white/[0.06] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          {/* Search */}
          <div className="p-2 border-b border-white/[0.06]">
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search symbols..."
              className="w-full rounded-lg border border-white/[0.06] bg-black/50 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-400 outline-none focus:border-[#00f0ff]/40"
            />
          </div>

          <div className="max-h-80 overflow-y-auto">
            {loading && (
              <div className="px-3 py-4 text-sm text-slate-400 text-center">Loading symbols...</div>
            )}

            {/* Show search results when typing */}
            {query.trim() ? (
              filtered.length === 0 ? (
                <div className="px-3 py-4 text-sm text-slate-400 text-center">No symbols found</div>
              ) : (
                filtered.map((sym) => (
                  <SymbolRow
                    key={sym}
                    symbol={sym}
                    isActive={sym === currentSymbol}
                    isFavorite={favorites.includes(sym)}
                    onSelect={selectSymbol}
                    onToggleFavorite={toggleFavorite}
                  />
                ))
              )
            ) : (
              <>
                {/* Favorites */}
                {favorites.length > 0 && (
                  <>
                    <div className="px-3 pt-2 pb-1 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                      Favorites
                    </div>
                    {favorites.map((sym) => (
                      <SymbolRow
                        key={sym}
                        symbol={sym}
                        isActive={sym === currentSymbol}
                        isFavorite={true}
                        onSelect={selectSymbol}
                        onToggleFavorite={toggleFavorite}
                      />
                    ))}
                  </>
                )}

                {/* Recent */}
                {recent.length > 0 && (
                  <>
                    <div className="px-3 pt-2 pb-1 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                      Recent
                    </div>
                    {recent.filter((s) => !favorites.includes(s)).map((sym) => (
                      <SymbolRow
                        key={sym}
                        symbol={sym}
                        isActive={sym === currentSymbol}
                        isFavorite={false}
                        onSelect={selectSymbol}
                        onToggleFavorite={toggleFavorite}
                      />
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

function SymbolRow({
  symbol,
  isActive,
  isFavorite,
  onSelect,
  onToggleFavorite,
}: {
  symbol: string;
  isActive: boolean;
  isFavorite: boolean;
  onSelect: (s: string) => void;
  onToggleFavorite: (s: string) => void;
}) {
  const base = symbol.replace("USDT", "");
  return (
    <div
      className={`flex items-center px-2 py-1.5 mx-1 rounded-lg transition-all ${
        isActive
          ? "bg-gradient-to-r from-[#00f0ff]/10 to-blue-500/10 border border-[#00f0ff]/20"
          : "hover:bg-white/[0.02] border border-transparent"
      }`}
    >
      <button
        onClick={() => onSelect(symbol)}
        className="flex-1 flex items-center gap-2.5 text-left"
      >
        <div
          className={`w-7 h-7 rounded-md flex items-center justify-center font-bold text-[10px] transition-colors ${
            isActive
              ? "bg-[#00f0ff] text-white shadow-lg shadow-[#00f0ff]/30"
              : "bg-[#0d1117] text-slate-400"
          }`}
        >
          {base.slice(0, 3)}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-sm font-bold ${isActive ? "text-white" : "text-slate-400 hover:text-white"}`}>
            {symbol}
          </span>
        </div>
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(symbol);
        }}
        className={`p-1.5 rounded-md transition-colors ${
          isFavorite ? "text-yellow-400 hover:text-yellow-300" : "text-slate-500 hover:text-slate-400"
        }`}
        title={isFavorite ? "Remove from favorites" : "Add to favorites"}
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2}>
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      </button>
    </div>
  );
}
