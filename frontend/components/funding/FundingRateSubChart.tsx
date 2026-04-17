"use client";

import type { IChartApi, Time } from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { fetcher } from "@/lib/fetcher";

interface FundingRateSubChartProps {
  symbol: string;
  interval: string;
  candleTimes: number[];
  mainChart: IChartApi | null;
  smaPeriod: number;
  visible: boolean;
}

type FundingRateHistoryItem = {
  time: number;
  rate: number;
  ratePercent: number;
};

interface AggregatedData {
  oiWeightedCurrent: number;
  oiWeightedPredicted: number;
  oiWeightedCurrentFormatted: string;
  oiWeightedPredictedFormatted: string;
}

interface DebugResponse {
  current: { count: number; exchanges: { exchange: string; rate: number; openInterest: number }[] };
  predicted: { count: number; exchanges: { exchange: string; rate: number; openInterest: number }[] };
  aggregated: AggregatedData;
}

function computeSMA(data: { time: Time; value: number }[], period: number) {
  const result: { time: Time; value: number }[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) continue;
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += data[j].value;
    }
    result.push({ time: data[i].time, value: sum / period });
  }
  return result;
}

/** Gradient opacity: more intense color for higher absolute values */
function fundingBarColor(value: number): string {
  const opacity = Math.min(1, 0.3 + Math.min(0.7, Math.abs(value) * 10));
  return value >= 0
    ? `rgba(0, 255, 136, ${opacity.toFixed(2)})`
    : `rgba(255, 51, 102, ${opacity.toFixed(2)})`;
}

/**
 * Align 8h funding rate data to candle timestamps (Coinalyze-style).
 * Each candle inherits the funding rate of its enclosing 8h period.
 * For daily+ timeframes, average the rates in that period.
 */
function alignFundingToCandles(
  fundingData: { time: number; ratePercent: number }[],
  candleTimes: number[],
  intervalSeconds: number,
): { time: Time; value: number; color: string }[] {
  if (!fundingData.length || !candleTimes.length) return [];

  const sorted = [...fundingData].sort((a, b) => a.time - b.time);

  if (intervalSeconds >= 86400) {
    return candleTimes.map((ct) => {
      const periodEnd = ct + intervalSeconds;
      const ratesInPeriod = sorted.filter((d) => d.time >= ct && d.time < periodEnd);
      let value = 0;
      if (ratesInPeriod.length > 0) {
        value = ratesInPeriod.reduce((s, r) => s + r.ratePercent, 0) / ratesInPeriod.length;
      } else {
        for (let i = sorted.length - 1; i >= 0; i--) {
          if (sorted[i].time <= ct) { value = sorted[i].ratePercent; break; }
        }
      }
      return {
        time: ct as unknown as Time,
        value,
        color: fundingBarColor(value),
      };
    });
  }

  return candleTimes.map((ct) => {
    let value = 0;
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (sorted[i].time <= ct) { value = sorted[i].ratePercent; break; }
    }
    return {
      time: ct as unknown as Time,
      value,
      color: fundingBarColor(value),
    };
  });
}

function intervalToSeconds(interval: string): number {
  const match = interval.match(/^(\d+)(m|h|d|w|M)$/);
  if (!match) return 3600;
  const n = parseInt(match[1], 10);
  switch (match[2]) {
    case "m": return n * 60;
    case "h": return n * 3600;
    case "d": return n * 86400;
    case "w": return n * 604800;
    case "M": return n * 2592000;
    default: return 3600;
  }
}

function rateColor(v: number): string {
  if (v > 0) return "text-[#00ff88]";
  if (v < 0) return "text-[#ff3366]";
  return "text-slate-400";
}

const CHART_HEIGHT = 180;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 3000;

export default function FundingRateSubChart({
  symbol,
  interval,
  candleTimes,
  mainChart,
  smaPeriod,
  visible,
}: FundingRateSubChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const isSyncingRef = useRef(false);
  const histogramSeriesRef = useRef<ReturnType<IChartApi["addSeries"]> | null>(null);
  const smaSeriesRef = useRef<ReturnType<IChartApi["addSeries"]> | null>(null);
  const rawFundingRef = useRef<FundingRateHistoryItem[]>([]);
  const rawAlignedRef = useRef<{ time: Time; value: number }[]>([]);

  const [aggregated, setAggregated] = useState<AggregatedData | null>(null);
  const [exchangeCount, setExchangeCount] = useState(0);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [emptyData, setEmptyData] = useState(false);

  // Create chart
  useEffect(() => {
    if (!visible || !containerRef.current) return;
    let disposed = false;

    (async () => {
      const { createChart, ColorType, HistogramSeries, LineSeries } = await import("lightweight-charts");
      if (disposed || !containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "var(--u2-surface-base, #0a0a0a)" as string },
        textColor: "#94a3b8",
        fontSize: 10,
      },
      width: containerRef.current.clientWidth,
      height: CHART_HEIGHT,
      grid: {
        vertLines: { visible: false },
        horzLines: { color: "rgba(148,163,184,0.06)", style: 1 },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 10,
        borderColor: "rgba(148,163,184,0.1)",
      },
      rightPriceScale: {
        borderColor: "rgba(148,163,184,0.1)",
        scaleMargins: { top: 0.15, bottom: 0.1 },
      },
      crosshair: {
        horzLine: { color: "rgba(148,163,184,0.2)", width: 1, style: 2 },
        vertLine: { color: "rgba(148,163,184,0.2)", width: 1, style: 2 },
      },
    });

    chartRef.current = chart;

    const histogramSeries = chart.addSeries(HistogramSeries, {
      priceFormat: {
        type: "custom",
        formatter: (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(4)}%`,
      },
      priceLineVisible: false,
      lastValueVisible: true,
    });
    histogramSeriesRef.current = histogramSeries;

    const smaSeries = chart.addSeries(LineSeries, {
      color: "#00f0ff",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      lineWidth: 1.5 as any,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    smaSeriesRef.current = smaSeries;

    // Zero baseline
    histogramSeries.createPriceLine({
      price: 0,
      color: "rgba(148, 163, 184, 0.25)",
      lineWidth: 1,
      lineStyle: 2,
      axisLabelVisible: false,
    });

    const observer = new ResizeObserver(() => {
      if (!containerRef.current) return;
      chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    observer.observe(containerRef.current);
    observerRef.current = observer;

    })();

    return () => {
      disposed = true;
      observerRef.current?.disconnect();
      observerRef.current = null;
      try { if (chartRef.current) chartRef.current.remove(); } catch {}
      chartRef.current = null;
      histogramSeriesRef.current = null;
      smaSeriesRef.current = null;
    };
  }, [visible]);

  // Bidirectional time sync with main chart
  useEffect(() => {
    if (!visible || !mainChart || !chartRef.current) return;
    const subChart = chartRef.current;

    const onMainRangeChange = () => {
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      try {
        const range = mainChart.timeScale().getVisibleLogicalRange();
        if (range) subChart.timeScale().setVisibleLogicalRange(range);
      } catch {}
      isSyncingRef.current = false;
    };
    const onSubRangeChange = () => {
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      try {
        const range = subChart.timeScale().getVisibleLogicalRange();
        if (range) mainChart.timeScale().setVisibleLogicalRange(range);
      } catch {}
      isSyncingRef.current = false;
    };

    mainChart.timeScale().subscribeVisibleLogicalRangeChange(onMainRangeChange);
    subChart.timeScale().subscribeVisibleLogicalRangeChange(onSubRangeChange);

    try {
      const range = mainChart.timeScale().getVisibleLogicalRange();
      if (range) subChart.timeScale().setVisibleLogicalRange(range);
    } catch {}

    return () => {
      try { mainChart.timeScale().unsubscribeVisibleLogicalRangeChange(onMainRangeChange); } catch {}
      try { subChart.timeScale().unsubscribeVisibleLogicalRangeChange(onSubRangeChange); } catch {}
    };
  }, [visible, mainChart]);

  // Fetch funding rate history with retry
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const ac = new AbortController();

    const fetchData = async (isInitial = false) => {
      let lastError: string | null = null;
      const attempts = isInitial ? MAX_RETRIES + 1 : 1;

      for (let attempt = 0; attempt < attempts; attempt++) {
        if (cancelled) return;
        // Wait before retry (skip first attempt)
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
          if (cancelled) return;
        }

        try {
          if (isInitial && attempt === 0) setDataLoading(true);
          const normalizedSymbol = symbol.replace(/USDT$/, "").replace(/BUSD$/, "") + "USDT";
          const data = await fetcher<FundingRateHistoryItem[]>(
            `/api/FundingRate/btc/history?symbol=${normalizedSymbol}&limit=200`,
            { signal: ac.signal },
          );
          if (cancelled) return;
          if (!data.length) {
            setEmptyData(true);
            setDataError(null);
            rawFundingRef.current = [];
            if (isInitial) setDataLoading(false);
            return;
          }
          rawFundingRef.current = [...data].sort((a, b) => a.time - b.time);
          setDataError(null);
          setEmptyData(false);
          if (isInitial) setDataLoading(false);
          return; // success, stop retrying
        } catch {
          if (cancelled) return;
          lastError = "Failed to load funding rate data";
        }
      }

      // All retries exhausted
      if (!cancelled && isInitial) {
        setDataError(lastError);
        setDataLoading(false);
      }
    };

    fetchData(true);
    const pollId = window.setInterval(() => fetchData(false), 5 * 60 * 1000);
    return () => { cancelled = true; ac.abort(); window.clearInterval(pollId); };
  }, [visible, symbol]);

  // Fetch aggregated (OI-weighted) real-time data
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;

    const fetchAggregated = async () => {
      try {
        const json = await fetcher<DebugResponse>("/api/FundingRate/btc/debug");
        if (cancelled) return;
        setAggregated(json.aggregated);
        setExchangeCount(json.current.count);
      } catch {}
    };

    fetchAggregated();
    const pollId = window.setInterval(fetchAggregated, 30_000);
    return () => { cancelled = true; window.clearInterval(pollId); };
  }, [visible]);

  // Render aligned data when candleTimes or funding data changes
  useEffect(() => {
    if (
      !visible || !chartRef.current ||
      !histogramSeriesRef.current || !smaSeriesRef.current ||
      !rawFundingRef.current.length || !candleTimes.length
    ) return;

    const intervalSec = intervalToSeconds(interval);
    const aligned = alignFundingToCandles(rawFundingRef.current, candleTimes, intervalSec);

    histogramSeriesRef.current.setData(aligned);

    const rawValues = aligned.map((d) => ({ time: d.time, value: d.value }));
    rawAlignedRef.current = rawValues;

    const smaData = computeSMA(rawValues, smaPeriod);
    smaSeriesRef.current.setData(smaData);
  }, [visible, candleTimes, interval, smaPeriod]);

  // SMA period change
  useEffect(() => {
    if (!visible || !smaSeriesRef.current || !rawAlignedRef.current.length) return;
    smaSeriesRef.current.setData(computeSMA(rawAlignedRef.current, smaPeriod));
  }, [smaPeriod, visible]);

  if (!visible) return null;

  const currentRate = aggregated?.oiWeightedCurrent ?? 0;
  const predictedRate = aggregated?.oiWeightedPredicted ?? 0;
  const displaySymbol = symbol.replace(/USDT$/, "").replace(/BUSD$/, "");

  return (
    <div className="w-full" style={{ borderTop: "1px solid var(--u2-border-subtle, rgba(255,255,255,0.06))" }}>
      {/* Loading overlay */}
      {dataLoading && (
        <div className="flex items-center justify-center gap-2" style={{ height: CHART_HEIGHT, background: "var(--u2-surface-base, #0a0a0a)" }}>
          <span className="text-xs" style={{ color: "var(--u2-text-muted)" }}>Loading funding rate data...</span>
        </div>
      )}
      {/* Error overlay */}
      {dataError && !dataLoading && (
        <div className="flex items-center justify-center gap-2" style={{ height: CHART_HEIGHT, background: "var(--u2-surface-base, #0a0a0a)" }}>
          <span className="text-xs" style={{ color: "var(--u2-text-muted)" }}>{dataError}</span>
          <button onClick={() => { setDataError(null); setDataLoading(true); }} className="text-xs text-[#00f0ff] hover:underline">Retry</button>
        </div>
      )}
      {/* Empty data overlay */}
      {emptyData && !dataLoading && !dataError && (
        <div className="flex items-center justify-center gap-2" style={{ height: CHART_HEIGHT, background: "var(--u2-surface-base, #0a0a0a)" }}>
          <span className="text-xs" style={{ color: "var(--u2-text-muted)" }}>No funding rate data available for {displaySymbol}</span>
        </div>
      )}
      {/* Coinalyze-style header */}
      <div className="flex items-center justify-between px-3 py-1.5" style={{ background: "var(--u2-surface-base, #0a0a0a)" }}>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Aggregated Funding Rate
          </span>
          <span className="text-[10px] text-slate-400">|</span>
          <span className="text-[10px] text-[#00f0ff]/80 font-medium">SMA({smaPeriod})</span>
          {exchangeCount > 0 && (
            <>
              <span className="text-[10px] text-slate-400">|</span>
              <span className="text-[10px] text-slate-500 font-medium">{exchangeCount} exchanges</span>
            </>
          )}
        </div>
        {aggregated && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <span className="text-[9px] text-slate-400 uppercase">Current</span>
              <span className={`text-[11px] font-mono font-bold ${rateColor(currentRate)}`}>
                {currentRate >= 0 ? "+" : ""}{currentRate.toFixed(4)}%
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[9px] text-slate-400 uppercase">Predicted</span>
              <span className={`text-[11px] font-mono font-bold ${rateColor(predictedRate)}`}>
                {predictedRate >= 0 ? "+" : ""}{predictedRate.toFixed(4)}%
              </span>
            </div>
            <span className="text-[9px] text-slate-400 italic">OI-Weighted</span>
            <span className="text-[10px] text-slate-400">|</span>
            {currentRate >= 0 ? (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#00ff88]/10 text-[#00ff88] uppercase tracking-wide">
                Bullish
              </span>
            ) : (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#ff3366]/10 text-[#ff3366] uppercase tracking-wide">
                Bearish
              </span>
            )}
          </div>
        )}
      </div>
      <div ref={containerRef} className="w-full" style={{ height: CHART_HEIGHT, display: dataLoading || dataError || emptyData ? "none" : "block" }} />
    </div>
  );
}
