"use client";

import { useState, useEffect } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";

interface ExchangeRate {
  exchange: string;
  rate: number;
  rateFormatted: string;
}

interface FundingData {
  current: { count: number; exchanges: ExchangeRate[] };
  predicted: { count: number; exchanges: ExchangeRate[] };
  aggregated?: {
    oiWeightedCurrent: number;
    oiWeightedPredicted: number;
    oiWeightedCurrentFormatted: string;
    oiWeightedPredictedFormatted: string;
  };
}

const STABLECOIN_EXCHANGES = [
  { key: "Binance-USDT", label: "BINANCE" },
  { key: "BitMEX-XBTUSDT", label: "BITMEX" },
  { key: "Bybit-USDT", label: "BYBIT" },
  { key: "Huobi-USDT", label: "HUOBI" },
  { key: "Hyperliquid", label: "HYPERLIQUID" },
  { key: "Kraken-PF", label: "KRAKEN" },
  { key: "OKX-USDT", label: "OKX" },
  { key: "WooX", label: "WOO X" },
];

const COIN_MARGINED_EXCHANGES = [
  { key: "Binance-USD", label: "BINANCE" },
  { key: "BitMEX-XBTUSD", label: "BITMEX" },
  { key: "Bybit-USD", label: "BYBIT" },
  { key: "Deribit", label: "DERIBIT" },
  { key: "Huobi-USD", label: "HUOBI" },
  { key: "Kraken-PI", label: "KRAKEN" },
  { key: "OKX-USD", label: "OKX" },
];

function formatRate(rate: number | undefined): string {
  if (rate === undefined || rate === null) return "n/a";
  const sign = rate >= 0 ? "+" : "";
  return `${sign}${rate.toFixed(4)}%`;
}

function getRateColor(rate: number | undefined): string {
  if (rate === undefined || rate === null) return "text-slate-600";
  if (rate > 0) return "text-[#00ff88]";
  if (rate < 0) return "text-[#ff3366]";
  return "text-slate-400";
}

function ValueSkeleton({ className }: { className: string }) {
  return <div className={`mx-auto rounded bg-white/[0.02] animate-pulse ${className}`} />;
}

export default function FundingRatePanel() {
  const [data, setData] = useState<FundingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const fetchData = async () => {
    try {
      const base = apiBaseUrl();
      const res = await fetch(`${base}/api/FundingRate/btc/debug`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error("Failed to fetch");
      const json = await res.json();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setData(json);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLastUpdate(new Date());
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError(null);
    } catch (err) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("Failed to load funding rates");
    } finally {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  const getRate = (exchanges: ExchangeRate[] | undefined, key: string): number | undefined => {
    if (!exchanges) return undefined;
    const found = exchanges.find((e) => e.exchange === key);
    return found?.rate;
  };

  if (error) {
    return (
      <div className="rounded-lg p-4 mb-4 border border-[var(--u2-border-subtle)]" style={{ background: "var(--u2-surface-raised)" }}>
        <div className="text-center py-4 flex flex-col items-center gap-2">
          <span className="text-sm" style={{ color: "var(--u2-text-muted)" }}>Funding rate data unavailable</span>
          <button onClick={fetchData} className="text-xs text-[#00f0ff] hover:underline font-display">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#0d0d1a] rounded-lg p-4 mb-4 border border-white/[0.06] min-h-[360px]">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold font-display text-white">
          BTC Funding Rate and <span className="text-[#00f0ff]">Predicted</span> Funding Rate
        </h2>
        {lastUpdate && (
          <span className="text-xs text-slate-600">
            Updated: {lastUpdate.toLocaleTimeString()}
          </span>
        )}
      </div>

      {/* OI-Weighted Aggregated Rate */}
      {data?.aggregated && (
        <div className="mb-4 bg-[#12121f] rounded-lg p-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">OI-Weighted Avg</span>
            <span className="text-[9px] text-slate-600 italic">({data.current.count} exchanges)</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-600">Current:</span>
              <span className={`text-sm font-mono font-bold ${getRateColor(data.aggregated.oiWeightedCurrent)}`}>
                {data.aggregated.oiWeightedCurrentFormatted}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#00f0ff]/70">Predicted:</span>
              <span className={`text-sm font-mono font-bold ${getRateColor(data.aggregated.oiWeightedPredicted)}`}>
                {data.aggregated.oiWeightedPredictedFormatted}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="mb-6">
        <div className="bg-[#12121f] rounded-lg p-3 mb-3">
          <h3 className="text-center text-sm text-slate-400 font-medium">STABLECOIN MARGINED</h3>
        </div>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-20 text-right">
            <span className="text-xs text-slate-600">CURRENT:</span>
          </div>
          <div className="flex-1 overflow-x-auto">
            <div className="min-w-[720px] grid grid-cols-8 gap-2">
              {STABLECOIN_EXCHANGES.map((ex) => (
                <div key={ex.key} className="text-center">
                  <div className="text-xs text-slate-400 font-medium mb-1">{ex.label}</div>
                  {loading ? (
                    <ValueSkeleton className="h-4 w-16" />
                  ) : (
                    <div className={`text-sm font-mono ${getRateColor(getRate(data?.current.exchanges, ex.key))}`}>
                      {formatRate(getRate(data?.current.exchanges, ex.key))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-20 text-right">
            <span className="text-xs text-slate-600">PREDICTED:</span>
          </div>
          <div className="flex-1 overflow-x-auto">
            <div className="min-w-[720px] grid grid-cols-8 gap-2">
              {STABLECOIN_EXCHANGES.map((ex) => {
                const predicted = getRate(data?.predicted.exchanges, ex.key);
                const isNA = ex.key === "Huobi-USDT" || ex.key === "OKX-USDT";
                return (
                  <div key={ex.key} className="text-center">
                    {loading ? (
                      <ValueSkeleton className="h-4 w-16" />
                    ) : (
                      <div className={`text-sm font-mono ${isNA ? "text-slate-600" : getRateColor(predicted)}`}>
                        {isNA ? "n/a" : formatRate(predicted)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="bg-[#12121f] rounded-lg p-3 mb-3">
          <h3 className="text-center text-sm text-slate-400 font-medium">COIN MARGINED</h3>
        </div>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-20 text-right">
            <span className="text-xs text-slate-600">CURRENT:</span>
          </div>
          <div className="flex-1 overflow-x-auto">
            <div className="min-w-[620px] grid grid-cols-7 gap-2">
              {COIN_MARGINED_EXCHANGES.map((ex) => (
                <div key={ex.key} className="text-center">
                  <div className="text-xs text-slate-400 font-medium mb-1">{ex.label}</div>
                  {loading ? (
                    <ValueSkeleton className="h-4 w-16" />
                  ) : (
                    <div className={`text-sm font-mono ${getRateColor(getRate(data?.current.exchanges, ex.key))}`}>
                      {formatRate(getRate(data?.current.exchanges, ex.key))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-20 text-right">
            <span className="text-xs text-slate-600">PREDICTED:</span>
          </div>
          <div className="flex-1 overflow-x-auto">
            <div className="min-w-[620px] grid grid-cols-7 gap-2">
              {COIN_MARGINED_EXCHANGES.map((ex) => {
                const predicted = getRate(data?.predicted.exchanges, ex.key);
                const isNA = ex.key === "Deribit" || ex.key === "Huobi-USD" || ex.key === "OKX-USD";
                return (
                  <div key={ex.key} className="text-center">
                    {loading ? (
                      <ValueSkeleton className="h-4 w-16" />
                    ) : (
                      <div className={`text-sm font-mono ${isNA ? "text-slate-600" : getRateColor(predicted)}`}>
                        {isNA ? "n/a" : formatRate(predicted)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 text-xs text-slate-600 italic">
        * All funding rates normalized to 8 hours
      </div>
    </div>
  );
}
