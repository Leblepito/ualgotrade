"use client";

import {
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type Time,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";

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
        color: value >= 0
          ? `rgba(34,197,94,${Math.min(0.9, 0.3 + Math.abs(value) * 8)})`
          : `rgba(239,68,68,${Math.min(0.9, 0.3 + Math.abs(value) * 8)})`,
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
      color: value >= 0
        ? `rgba(34,197,94,${Math.min(0.9, 0.3 + Math.abs(value) * 8)})`
        : `rgba(239,68,68,${Math.min(0.9, 0.3 + Math.abs(value) * 8)})`,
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
  const isSyncingRef = useRef(false);
  const histogramSeriesRef = useRef<ReturnType<IChartApi["addSeries"]> | null>(null);
  const smaSeriesRef = useRef<ReturnType<IChartApi["addSeries"]> | null>(null);
  const rawFundingRef = useRef<FundingRateHistoryItem[]>([]);
  const rawAlignedRef = useRef<{ time: Time; value: number }[]>([]);

  const [aggregated, setAggregated] = useState<AggregatedData | null>(null);
  const [exchangeCount, setExchangeCount] = useState(0);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  // Create chart
  useEffect(() => {
    if (!visible || !containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "#0a0a0a" },
        textColor: "#94a3b8",
        fontSize: 10,
      },
      width: containerRef.current.clientWidth,
      height: 150,
      grid: {
        vertLines: { visible: false },
        horzLines: { color: "rgba(148,163,184,0.04)", style: 1 },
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
      color: "#f59e0b",
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    smaSeriesRef.current = smaSeries;

    // Zero baseline
    histogramSeries.createPriceLine({
      price: 0,
      color: "rgba(148,163,184,0.15)",
      lineWidth: 1,
      lineStyle: 2,
      axisLabelVisible: false,
    });

    const observer = new ResizeObserver(() => {
      if (!containerRef.current) return;
      chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      try { chart.remove(); } catch {}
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

  // Fetch funding rate history
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const ac = new AbortController();

    const fetchData = async (isInitial = false) => {
      try {
        if (isInitial) setDataLoading(true);
        const base = apiBaseUrl();
        const normalizedSymbol = symbol.replace(/USDT$/, "").replace(/BUSD$/, "") + "USDT";
        const res = await fetch(
          `${base}/api/FundingRate/btc/history?symbol=${normalizedSymbol}&limit=200`,
          { signal: ac.signal, cache: "no-store" },
        );
        if (cancelled) return;
        if (!res.ok) {
          if (isInitial) setDataError(`Funding rate API error: ${res.status}`);
          return;
        }
        const data = (await res.json()) as FundingRateHistoryItem[];
        if (cancelled) return;
        if (!data.length) {
          if (isInitial) setDataError("No funding rate history available for this symbol");
          return;
        }
        rawFundingRef.current = [...data].sort((a, b) => a.time - b.time);
        setDataError(null);
      } catch (e) {
        if (!cancelled && isInitial) {
          setDataError("Failed to load funding rate data");
        }
      } finally {
        if (!cancelled && isInitial) setDataLoading(false);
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
        const base = apiBaseUrl();
        const res = await fetch(`${base}/api/FundingRate/btc/debug`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as DebugResponse;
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

  return (
    <div className="w-full border-t border-white/[0.06]">
      {/* Loading / Error overlay */}
      {dataLoading && (
        <div className="flex items-center justify-center h-[150px]" style={{ background: "var(--u2-surface-base, #0a0a0a)" }}>
          <span className="text-xs" style={{ color: "var(--u2-text-muted)" }}>Loading funding rate data...</span>
        </div>
      )}
      {dataError && !dataLoading && (
        <div className="flex items-center justify-center h-[150px] gap-2" style={{ background: "var(--u2-surface-base, #0a0a0a)" }}>
          <span className="text-xs" style={{ color: "var(--u2-text-muted)" }}>{dataError}</span>
          <button onClick={() => { setDataError(null); setDataLoading(true); }} className="text-xs text-[#00f0ff] hover:underline">Retry</button>
        </div>
      )}
      {/* Coinalyze-style header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#0a0a0a]">
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Aggregated Funding Rate
          </span>
          <span className="text-[10px] text-slate-600">|</span>
          <span className="text-[10px] text-[#ffaa00]/80 font-medium">SMA({smaPeriod})</span>
          {exchangeCount > 0 && (
            <>
              <span className="text-[10px] text-slate-600">|</span>
              <span className="text-[10px] text-slate-600">{exchangeCount} exchanges</span>
            </>
          )}
        </div>
        {aggregated && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <span className="text-[9px] text-slate-600 uppercase">Current</span>
              <span className={`text-[11px] font-mono font-bold ${rateColor(currentRate)}`}>
                {currentRate >= 0 ? "+" : ""}{currentRate.toFixed(4)}%
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[9px] text-slate-600 uppercase">Predicted</span>
              <span className={`text-[11px] font-mono font-bold ${rateColor(predictedRate)}`}>
                {predictedRate >= 0 ? "+" : ""}{predictedRate.toFixed(4)}%
              </span>
            </div>
            <span className="text-[8px] text-slate-600 italic">OI-weighted</span>
          </div>
        )}
      </div>
      <div ref={containerRef} className="w-full" style={{ height: 150, display: dataLoading || dataError ? "none" : "block" }} />
    </div>
  );
}
