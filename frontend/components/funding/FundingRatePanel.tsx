"use client";

import { useState, useEffect, useCallback } from "react";

/** Single exchange entry returned by the AI engine CCXT endpoint. */
interface ExchangeEntry {
  exchange: string;
  symbol?: string;
  funding_rate?: number | null;
  next_funding_rate?: number | null;
  next_funding_time?: string | null;
  mark_price?: number | null;
  error?: string;
}

interface FundingRatesResponse {
  symbol: string;
  exchanges: ExchangeEntry[];
  average_funding_rate: number | null;
  exchange_count: number;
  cached: boolean;
}

// ── helpers ──────────────────────────────────────────────────────────────────

function fmtRate(rate: number | null | undefined): string {
  if (rate == null) return "n/a";
  const sign = rate >= 0 ? "+" : "";
  return `${sign}${(rate * 100).toFixed(4)}%`;
}

function rateColor(rate: number | null | undefined): string {
  if (rate == null) return "text-slate-400";
  if (rate > 0) return "text-[#00ff88]";
  if (rate < 0) return "text-[#ff3366]";
  return "text-slate-400";
}

function Skeleton({ className }: { className?: string }) {
  return (
    <div className={`rounded bg-white/[0.02] animate-pulse ${className ?? ""}`} />
  );
}

// ── component ─────────────────────────────────────────────────────────────────

export default function FundingRatePanel() {
  const [data, setData] = useState<FundingRatesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/funding-rates?action=all", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: FundingRatesResponse = await res.json();
      setData(json);
      setLastUpdate(new Date());
      setError(null);
    } catch (e) {
      setError("Funding rate data unavailable");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 30_000);
    return () => clearInterval(id);
  }, [fetchData]);

  if (error) {
    return (
      <div className="rounded-lg p-4 mb-4 border border-white/[0.06] bg-[#0d0d1a]">
        <div className="text-center py-4 flex flex-col items-center gap-2">
          <span className="text-sm text-slate-400">Funding rate data unavailable</span>
          <button
            onClick={fetchData}
            className="text-xs text-[#00f0ff] hover:underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const entries = data?.exchanges ?? [];

  return (
    <div className="bg-[#0d0d1a] rounded-lg p-4 mb-4 border border-white/[0.06]">
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold font-display text-white">
          BTC Funding Rate —{" "}
          <span className="text-[#00f0ff]">Multi-Exchange</span>
        </h2>
        <div className="flex items-center gap-3">
          {data?.cached && (
            <span className="text-[10px] text-slate-500 italic">cached</span>
          )}
          {lastUpdate && (
            <span className="text-xs text-slate-500">
              {lastUpdate.toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>

      {/* ── OI-Weighted Average ── */}
      <div className="mb-3 bg-[#12121f] rounded-lg p-2.5 flex items-center justify-between">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Avg ({data?.exchange_count ?? "—"} exchanges)
        </span>
        {loading ? (
          <Skeleton className="h-4 w-24" />
        ) : (
          <span className={`text-sm font-mono font-bold ${rateColor(data?.average_funding_rate)}`}>
            {fmtRate(data?.average_funding_rate)}
          </span>
        )}
      </div>

      {/* ── Per-exchange table ── */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-slate-500 border-b border-white/[0.04]">
              <th className="text-left py-1.5 pr-4 font-medium uppercase tracking-wider">Exchange</th>
              <th className="text-right py-1.5 px-3 font-medium uppercase tracking-wider">Current</th>
              <th className="text-right py-1.5 px-3 font-medium uppercase tracking-wider">Predicted</th>
              <th className="text-right py-1.5 pl-3 font-medium uppercase tracking-wider">Mark Price</th>
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-white/[0.02]">
                    <td className="py-2 pr-4"><Skeleton className="h-3 w-16" /></td>
                    <td className="py-2 px-3 text-right"><Skeleton className="h-3 w-16 ml-auto" /></td>
                    <td className="py-2 px-3 text-right"><Skeleton className="h-3 w-16 ml-auto" /></td>
                    <td className="py-2 pl-3 text-right"><Skeleton className="h-3 w-20 ml-auto" /></td>
                  </tr>
                ))
              : entries.map((ex) => (
                  <tr
                    key={ex.exchange}
                    className="border-b border-white/[0.02] hover:bg-white/[0.01] transition-colors"
                  >
                    <td className="py-2 pr-4 font-medium text-slate-300 uppercase">
                      {ex.exchange}
                    </td>
                    <td className={`py-2 px-3 text-right font-mono ${rateColor(ex.funding_rate)}`}>
                      {ex.error ? (
                        <span className="text-slate-600 text-[10px]" title={ex.error}>n/a</span>
                      ) : (
                        fmtRate(ex.funding_rate)
                      )}
                    </td>
                    <td className={`py-2 px-3 text-right font-mono ${rateColor(ex.next_funding_rate)}`}>
                      {ex.error ? (
                        <span className="text-slate-600 text-[10px]">n/a</span>
                      ) : (
                        fmtRate(ex.next_funding_rate)
                      )}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-300">
                      {ex.mark_price != null
                        ? ex.mark_price.toLocaleString(undefined, { maximumFractionDigits: 2 })
                        : "—"}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[10px] text-slate-500 italic">
        * Rates normalised to 8 hours. Data via CCXT.
      </p>
    </div>
  );
}
