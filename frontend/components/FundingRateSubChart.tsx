"use client";

import {
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type Time,
} from "lightweight-charts";
import { useEffect, useRef } from "react";

interface FundingRateSubChartProps {
  symbol: string;
  mainChart: IChartApi | null;
  smaPeriod: number;
  visible: boolean;
}

type FundingRateHistoryItem = {
  time: number;
  rate: number;
  ratePercent: number;
};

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

function apiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";
}

export default function FundingRateSubChart({
  symbol,
  mainChart,
  smaPeriod,
  visible,
}: FundingRateSubChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const isSyncingRef = useRef(false);
  const histogramSeriesRef = useRef<ReturnType<IChartApi["addSeries"]> | null>(null);
  const smaSeriesRef = useRef<ReturnType<IChartApi["addSeries"]> | null>(null);
  const rawDataRef = useRef<{ time: Time; value: number }[]>([]);

  // Create chart
  useEffect(() => {
    if (!visible || !containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "#000000" },
        textColor: "#94a3b8",
        fontSize: 10,
      },
      width: containerRef.current.clientWidth,
      height: 150,
      grid: {
        vertLines: { visible: false },
        horzLines: { color: "rgba(148,163,184,0.06)", style: 1 },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 10,
        borderColor: "rgba(148,163,184,0.15)",
      },
      rightPriceScale: {
        borderColor: "rgba(148,163,184,0.15)",
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      crosshair: {
        horzLine: { color: "rgba(148,163,184,0.3)", width: 1, style: 2 },
        vertLine: { color: "rgba(148,163,184,0.3)", width: 1, style: 2 },
      },
    });

    chartRef.current = chart;

    const histogramSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "custom", formatter: (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(4)}%` },
      priceLineVisible: false,
      lastValueVisible: true,
    });
    histogramSeriesRef.current = histogramSeries;

    const smaSeries = chart.addSeries(LineSeries, {
      color: "#facc15",
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    smaSeriesRef.current = smaSeries;

    // Zero line
    histogramSeries.createPriceLine({
      price: 0,
      color: "rgba(148,163,184,0.25)",
      lineWidth: 1,
      lineStyle: 2,
      axisLabelVisible: false,
    });

    // Resize observer
    const observer = new ResizeObserver(() => {
      if (!containerRef.current) return;
      chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      try {
        chart.remove();
      } catch {}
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

    // Initial sync
    try {
      const range = mainChart.timeScale().getVisibleLogicalRange();
      if (range) subChart.timeScale().setVisibleLogicalRange(range);
    } catch {}

    return () => {
      try {
        mainChart.timeScale().unsubscribeVisibleLogicalRangeChange(onMainRangeChange);
      } catch {}
      try {
        subChart.timeScale().unsubscribeVisibleLogicalRangeChange(onSubRangeChange);
      } catch {}
    };
  }, [visible, mainChart]);

  // Fetch data & render
  useEffect(() => {
    if (!visible || !chartRef.current || !histogramSeriesRef.current || !smaSeriesRef.current) return;

    let cancelled = false;
    const ac = new AbortController();

    const fetchAndRender = async () => {
      try {
        const base = apiBaseUrl();
        const normalizedSymbol = symbol.replace(/USDT$/, "").replace(/BUSD$/, "") + "USDT";
        const res = await fetch(
          `${base}/api/FundingRate/btc/history?symbol=${normalizedSymbol}&limit=500`,
          { signal: ac.signal, cache: "no-store" }
        );
        if (!res.ok || cancelled) return;

        const data = (await res.json()) as FundingRateHistoryItem[];
        if (cancelled || !data.length) return;

        // Sort ascending by time
        const sorted = [...data].sort((a, b) => a.time - b.time);

        // Build histogram data with colors
        const histData = sorted.map((d) => ({
          time: d.time as Time,
          value: d.ratePercent,
          color: d.ratePercent >= 0 ? "rgba(34,197,94,0.7)" : "rgba(239,68,68,0.7)",
        }));

        // Build raw value array for SMA
        const rawValues = sorted.map((d) => ({
          time: d.time as Time,
          value: d.ratePercent,
        }));
        rawDataRef.current = rawValues;

        const smaData = computeSMA(rawValues, smaPeriod);

        histogramSeriesRef.current?.setData(histData);
        smaSeriesRef.current?.setData(smaData);
      } catch {}
    };

    fetchAndRender();

    // Poll every 5 minutes
    const pollId = window.setInterval(fetchAndRender, 5 * 60 * 1000);

    return () => {
      cancelled = true;
      ac.abort();
      window.clearInterval(pollId);
    };
  }, [visible, symbol]);

  // Update SMA when period changes
  useEffect(() => {
    if (!visible || !smaSeriesRef.current || !rawDataRef.current.length) return;
    const smaData = computeSMA(rawDataRef.current, smaPeriod);
    smaSeriesRef.current.setData(smaData);
  }, [smaPeriod, visible]);

  if (!visible) return null;

  return (
    <div className="w-full border-t border-white/5">
      {/* Sub-chart header */}
      <div className="flex items-center gap-2 px-3 py-1.5 bg-black/50">
        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
          Aggregated Funding Rate
        </span>
        <span className="text-[10px] text-slate-600">|</span>
        <span className="text-[10px] text-yellow-400/80">SMA({smaPeriod})</span>
      </div>
      <div ref={containerRef} className="w-full" style={{ height: 150 }} />
    </div>
  );
}
