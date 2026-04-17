"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";

export type TradeSetupData = {
  symbol: string;
  htfTimeframe: string;
  ltfTimeframe: string;
  direction: string;
  fundingRate: number;
  fundingSignalTime: string;
  msbType: string;
  msbTime: string;
  msbBreakPrice: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  riskRewardRatio: number;
  riskPercent: number;
  swingHighPrice: number;
  swingHighTime: string;
  lowestWickPrice: number;
  lowestWickTime: string;
  createdAt: string;
  status: string;
};

type ScanResponse = {
  symbol: string;
  htfTimeframe: string;
  ltfTimeframe: string;
  fundingRateStatus: string;
  lastFundingRate: number;
  setupPhaseActive: boolean;
  setups: TradeSetupData[];
  scannedAt: string;
};

const HTF_OPTIONS = ["8h", "1d", "1w", "1M"];
const LTF_OPTIONS = ["5m", "15m", "1h", "4h"];

export default function FundingMsbSetupPanel({
  symbol,
  onSetupSelect,
}: {
  symbol: string;
  onSetupSelect?: (setup: TradeSetupData | null) => void;
}) {
  const [htf, setHtf] = useState("1d");
  const [ltf, setLtf] = useState("1h");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const scan = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const base = apiBaseUrl();
      const res = await fetch(
        `${base}/api/TradeSetup/funding-msb?symbol=${symbol}&htf=${htf}&ltf=${ltf}&lookback=200`,
        { cache: "no-store", signal: AbortSignal.timeout(10000) }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ScanResponse;
      setResult(data);

      // Auto-select first setup
      if (data.setups.length > 0) {
        setSelectedIdx(0);
        onSetupSelect?.(data.setups[0]);
      } else {
        setSelectedIdx(null);
        onSetupSelect?.(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed");
      setResult(null);
      setSelectedIdx(null);
      onSetupSelect?.(null);
    } finally {
      setLoading(false);
    }
  }, [symbol, htf, ltf, onSetupSelect]);

  // Auto-scan on mount and every 5 minutes
  useEffect(() => {
    scan();
    intervalRef.current = setInterval(scan, 5 * 60 * 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [scan]);

  const formatPrice = (price: number) => {
    if (price >= 1000) return price.toFixed(2);
    if (price >= 1) return price.toFixed(4);
    return price.toFixed(6);
  };

  const selectSetup = (idx: number) => {
    setSelectedIdx(idx);
    if (result?.setups[idx]) {
      onSetupSelect?.(result.setups[idx]);
    }
  };

  return (
    <div className="border-t border-white/[0.06] bg-[#050505]">
      {/* Header Bar */}
      <div className="flex items-center gap-2 px-3 py-2 flex-wrap">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Funding + MSB Setup
        </span>

        <div className="flex items-center gap-1 ml-auto">
          {/* HTF selector */}
          <span className="text-[10px] text-slate-400">HTF:</span>
          {HTF_OPTIONS.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setHtf(tf)}
              className={`px-1.5 py-0.5 text-[10px] rounded ${
                htf === tf
                  ? "bg-[#00f0ff]/20 text-[#00f0ff] font-semibold"
                  : "text-slate-400 hover:text-slate-300"
              }`}
            >
              {tf}
            </button>
          ))}

          <span className="text-slate-400 mx-1">|</span>

          {/* LTF selector */}
          <span className="text-[10px] text-slate-400">LTF:</span>
          {LTF_OPTIONS.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setLtf(tf)}
              className={`px-1.5 py-0.5 text-[10px] rounded ${
                ltf === tf
                  ? "bg-[#00f0ff]/20 text-[#00f0ff] font-semibold"
                  : "text-slate-400 hover:text-slate-300"
              }`}
            >
              {tf}
            </button>
          ))}

          <button
            type="button"
            onClick={scan}
            disabled={loading}
            className="ml-2 px-2 py-0.5 text-[10px] font-semibold rounded bg-[#00f0ff]/15 text-[#00f0ff] hover:bg-[#00f0ff]/25 disabled:opacity-40 transition-colors"
          >
            {loading ? "Scanning..." : "Scan"}
          </button>
        </div>
      </div>

      {/* Status + Results */}
      {result && (
        <div className="px-3 pb-2 space-y-1.5">
          {/* Funding Status Badge */}
          <div className="flex items-center gap-2 text-[10px]">
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-semibold ${
                result.setupPhaseActive
                  ? "bg-[#00ff88]/15 text-[#00ff88]"
                  : "bg-[#0d1117] text-slate-400"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  result.setupPhaseActive ? "bg-[#00ff88] animate-pulse" : "bg-slate-500"
                }`}
              />
              {result.setupPhaseActive ? "BUY PHASE ACTIVE" : "NO SETUP PHASE"}
            </span>
            <span className="text-slate-400">
              Funding: {" "}
              <span className={(result.lastFundingRate ?? 0) < 0 ? "text-[#ff3366]" : "text-[#00ff88]"}>
                {(result.lastFundingRate ?? 0) >= 0 ? "+" : ""}
                {(result.lastFundingRate ?? 0).toFixed(4)}%
              </span>
            </span>
          </div>

          {/* Setup Cards */}
          {result.setups.length > 0 ? (
            <div className="space-y-1.5">
              {result.setups.map((setup, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => selectSetup(i)}
                  className={`w-full text-left rounded-md border px-2.5 py-2 transition-colors ${
                    selectedIdx === i
                      ? "border-[#00f0ff]/30 bg-[#00f0ff]/5"
                      : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.02]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        setup.direction === "SHORT"
                          ? "text-[#ff3366] bg-[#ff3366]/10"
                          : "text-[#00ff88] bg-[#00ff88]/10"
                      }`}>
                        {setup.direction || "LONG"}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {setup.msbType} MSB on {setup.ltfTimeframe}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      R:R 1:{(setup.riskRewardRatio ?? 0).toFixed(0)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[10px]">
                    <div>
                      <span className="text-slate-400">Entry</span>
                      <div className="text-blue-400 font-mono font-semibold">
                        {formatPrice(setup.entryPrice)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400">Stop Loss</span>
                      <div className="text-red-400 font-mono font-semibold">
                        {formatPrice(setup.stopLoss)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400">Take Profit</span>
                      <div className="text-emerald-400 font-mono font-semibold">
                        {formatPrice(setup.takeProfit)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-1 text-[9px] text-slate-400">
                    Risk: {(setup.riskPercent ?? 0).toFixed(2)}% | Funding: {(setup.fundingRate ?? 0).toFixed(4)}%
                  </div>
                </button>
              ))}
            </div>
          ) : result.setupPhaseActive ? (
            <div className="text-[10px] text-slate-400 text-center py-2">
              Buy phase active but no bullish MSB found on {ltf}
            </div>
          ) : null}
        </div>
      )}

      {error && (
        <div className="px-3 pb-2 text-[10px] text-red-400">{error}</div>
      )}
    </div>
  );
}
