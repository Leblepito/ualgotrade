"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EnabledIndicators } from "@/components/FinancialChart";
import { INDICATOR_CONFIGS, type IndicatorParameters, type ParameterDefinition } from "@/types/indicators";

const LS_FAVORITES = "u2_indicator_favorites";
const LS_RECENTS = "u2_indicator_recents";
const MAX_RECENTS = 5;

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

type IndicatorDefinition = {
  id: string;
  name: string;
  kind?: "overlay" | "oscillator" | "pattern" | string;
};

const INDICATORS: IndicatorDefinition[] = [
  { id: "support-resistance", name: "Support / Resistance", kind: "overlay" },
  { id: "market-structure", name: "Order Block / Breaker Block", kind: "pattern" },
  { id: "elliott-wave", name: "Elliott Wave", kind: "pattern" },
  { id: "funding-rate", name: "Aggregated Funding Rate", kind: "sub-panel" },
  { id: "moving-average", name: "Moving Average", kind: "overlay" },
  { id: "bollinger-bands", name: "Bollinger Bands", kind: "overlay" },
  { id: "rsi", name: "RSI", kind: "oscillator" },
];

function ParameterInput({
  param,
  value,
  onChange,
}: {
  param: ParameterDefinition;
  value: number | boolean | string;
  onChange: (value: number | boolean | string) => void;
}) {
  if (param.type === "boolean") {
    return (
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={value as boolean}
          onChange={(e) => onChange(e.target.checked)}
          className="w-3.5 h-3.5 rounded border-white/20 bg-black/50 text-[#00f0ff] focus:ring-[#00f0ff]/30"
        />
        <span className="text-xs text-slate-400">{param.label}</span>
      </label>
    );
  }

  if (param.type === "number") {
    const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const rawValue = e.target.value;
      if (rawValue === "" || rawValue === "-") return;
      
      const parsed = parseFloat(rawValue);
      if (!Number.isNaN(parsed)) {
        onChange(parsed);
      }
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      const parsed = parseFloat(e.target.value);
      if (Number.isNaN(parsed)) {
        onChange(param.default as number);
      }
    };

    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-400 min-w-[80px]">{param.label}</span>
        <input
          type="number"
          defaultValue={value as number}
          key={`${param.key}-${value}`}
          min={param.min}
          max={param.max}
          step={param.step}
          onChange={handleNumberChange}
          onBlur={handleBlur}
          className="flex-1 w-16 rounded border border-white/[0.06] bg-black/50 px-2 py-1 text-xs text-slate-200 outline-none focus:border-[#00f0ff]/40"
        />
      </div>
    );
  }

  if (param.type === "select" && param.options) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-400 min-w-[80px]">{param.label}</span>
        <select
          value={value as string}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 rounded border border-white/[0.06] bg-black/50 px-2 py-1 text-xs text-slate-200 outline-none focus:border-[#00f0ff]/40"
        >
          {param.options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
    );
  }

  return null;
}

export function IndicatorPopup({
  open,
  enabled,
  onToggle,
  onClose,
  lockedIds,
  indicatorParams,
  onParamChange,
}: {
  open: boolean;
  enabled: EnabledIndicators;
  onToggle: (id: string) => void;
  onClose: () => void;
  lockedIds?: Set<string>;
  indicatorParams?: IndicatorParameters;
  onParamChange?: (indicatorId: string, paramKey: string, value: number | boolean | string) => void;
}) {
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFavorites(readLS<string[]>(LS_FAVORITES, []));
    setRecents(readLS<string[]>(LS_RECENTS, []));
  }, []);

  const toggleFavorite = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id];
      writeLS(LS_FAVORITES, next);
      return next;
    });
  }, []);

  const handleToggle = useCallback((id: string) => {
    // Track as recently used when enabling
    const isCurrentlyOn = Boolean(enabled[id]);
    if (!isCurrentlyOn) {
      setRecents((prev) => {
        const filtered = prev.filter((r) => r !== id);
        const next = [id, ...filtered].slice(0, MAX_RECENTS);
        writeLS(LS_RECENTS, next);
        return next;
      });
    }
    onToggle(id);
  }, [enabled, onToggle]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open, onClose]);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setExpandedId(null);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INDICATORS;
    return INDICATORS.filter(
      (ind) =>
        ind.name.toLowerCase().includes(q) ||
        ind.id.toLowerCase().includes(q)
    );
  }, [query]);

  const favoriteIndicators = useMemo(
    () => INDICATORS.filter((ind) => favorites.includes(ind.id)),
    [favorites]
  );

  const recentIndicators = useMemo(
    () => recents.map((id) => INDICATORS.find((ind) => ind.id === id)).filter(Boolean) as typeof INDICATORS,
    [recents]
  );

  const activeCount = useMemo(
    () => Object.values(enabled).filter(Boolean).length,
    [enabled]
  );

  const isSearching = query.trim().length > 0;

  if (!open) return null;

  const renderIndicatorRow = (ind: IndicatorDefinition, _isFavSection: boolean) => {
    const isOn = Boolean(enabled[ind.id]);
    const isExpanded = expandedId === ind.id;
    const isLocked = lockedIds?.has(ind.id) ?? false;
    const config = INDICATOR_CONFIGS[ind.id];
    const params = indicatorParams?.[ind.id] ?? {};
    const isFav = favorites.includes(ind.id);

    return (
      <div key={`${_isFavSection ? "fav" : "row"}-${ind.id}`} className={`border-b border-white/[0.06] last:border-0 ${isOn ? "bg-[#00f0ff]/5" : ""}`}>
        <div className="flex items-center">
          {/* Star / favorite button */}
          <button
            type="button"
            onClick={(e) => toggleFavorite(ind.id, e)}
            className="pl-2 pr-1 py-2 text-slate-500 hover:text-yellow-400 transition-colors flex-shrink-0"
            aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
          >
            {isFav ? (
              <svg className="w-3.5 h-3.5 text-yellow-400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleToggle(ind.id)}
            className={`flex-1 text-left px-2 py-2 flex items-center gap-2 hover:bg-white/[0.02] transition-colors ${isLocked && !isOn ? "opacity-80" : ""}`}
          >
            <span
              className={`w-4 h-4 rounded border flex items-center justify-center text-xs flex-shrink-0 ${
                isOn
                  ? "bg-[#00f0ff] border-[#00f0ff] text-white"
                  : isLocked
                    ? "border-white/15 text-transparent"
                    : "border-white/20 text-transparent"
              }`}
            >
              {"\u2713"}
            </span>
            <span className={`text-sm ${isOn ? "text-white font-medium" : "text-slate-400"}`}>
              {ind.name}
            </span>
            {isLocked && !isOn && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#00f0ff]/20 bg-[#00f0ff]/10 px-2 py-0.5 text-[10px] font-semibold text-[#00f0ff]">
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11V7a4 4 0 00-8 0v4m0 0h8m-8 0v8a2 2 0 002 2h4a2 2 0 002-2v-8" />
                </svg>
                PRO
              </span>
            )}
          </button>

          {config && config.parameters.length > 0 && (
            <button
              type="button"
              onClick={() => setExpandedId(isExpanded ? null : ind.id)}
              className={`px-3 py-2 text-slate-400 hover:text-white transition-colors ${isExpanded ? "text-[#00f0ff]" : ""} ${isLocked && !isOn ? "opacity-50 pointer-events-none" : ""}`}
              title="Settings"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          )}
        </div>

        {isExpanded && config && (
          <div className="px-3 pb-3 pt-1 bg-black/30 border-t border-white/[0.06]">
            <div className="space-y-2">
              {config.parameters.map((param) => (
                <ParameterInput
                  key={param.key}
                  param={param}
                  value={params[param.key] ?? param.default}
                  onChange={(val) => onParamChange?.(ind.id, param.key, val)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={popupRef}
      className="absolute top-full left-0 mt-1 z-50 w-72 sm:w-80 max-w-[calc(100vw-0.75rem)] bg-[#0a0a0a] border border-white/[0.06] rounded-lg shadow-2xl shadow-black/50 overflow-hidden"
    >
      <div className="px-3 py-2 border-b border-white/[0.06] flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-400">
          Indicators {activeCount > 0 && <span className="text-[#00f0ff]">({activeCount})</span>}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white text-lg leading-none"
          aria-label="Close"
        >
          {"\u00D7"}
        </button>
      </div>

      <div className="p-2 border-b border-white/[0.06]">
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search..."
          className="w-full rounded-md border border-white/[0.06] bg-black/50 px-2.5 py-1.5 text-sm text-slate-200 placeholder:text-slate-500 outline-none focus:border-[#00f0ff]/40"
        />
      </div>

      <div className="max-h-80 overflow-y-auto">
        {/* Favorites section — hidden while searching */}
        {!isSearching && favoriteIndicators.length > 0 && (
          <div>
            <div className="px-3 pt-2 pb-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Favorites</span>
            </div>
            {favoriteIndicators.map((ind) => renderIndicatorRow(ind, true))}
            <div className="border-b border-white/[0.06] mx-3 my-1" />
          </div>
        )}

        {/* Recently used section — hidden while searching */}
        {!isSearching && recentIndicators.length > 0 && (
          <div>
            <div className="px-3 pt-2 pb-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Recently Used</span>
            </div>
            {recentIndicators.map((ind) => renderIndicatorRow(ind, false))}
            <div className="border-b border-white/[0.06] mx-3 my-1" />
          </div>
        )}

        {/* All indicators */}
        {!isSearching && (favoriteIndicators.length > 0 || recentIndicators.length > 0) && (
          <div className="px-3 pt-2 pb-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">All</span>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="px-3 py-4 text-sm text-slate-400 text-center">
            No indicators found
          </div>
        ) : (
          filtered.map((ind) => renderIndicatorRow(ind, false))
        )}
      </div>
    </div>
  );
}
