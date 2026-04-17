"use client";

import { useCallback, useRef } from "react";
import {
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from "lightweight-charts";
import type { IndicatorParameters } from "@/types/indicators";
import type { EnabledIndicators } from "@/components/FinancialChart";
import {
  type SupportResistanceResponse,
  type MarketStructureResponse,
  type ElliottWaveResponse,
  timeAsUnixSeconds,
  unixSecondsAsTime,
} from "@/components/chart/IndicatorOverlays";
import { mapVolumeData } from "@/components/indicators/volume";
import { computeSMA, computeEMA } from "@/components/indicators/moving-average";
import { computeRSI } from "@/components/indicators/rsi";
import { computeBollingerBands } from "@/components/indicators/bollinger";
import { fetcher } from "@/lib/fetcher";
import type { MappedCandle } from "@/components/chart/ChartCore";

export interface IndicatorRefs {
  srRef: React.RefObject<SupportResistanceResponse | null>;
  msRef: React.RefObject<MarketStructureResponse | null>;
  ewRef: React.RefObject<ElliottWaveResponse | null>;
}

export function useIndicators(
  chartRef: React.RefObject<IChartApi | null>,
  volumeSeriesRef: React.RefObject<ISeriesApi<"Histogram"> | null>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- lightweight-charts series type is generic
  indicatorSeriesRef: React.MutableRefObject<ISeriesApi<any>[]>,
  allCandlesRef: React.RefObject<MappedCandle[]>,
  enabledIndicatorsRef: React.RefObject<EnabledIndicators>,
  indicatorParamsRef: React.RefObject<IndicatorParameters>,
  symbolRef: React.RefObject<string>,
  intervalRef: React.RefObject<string>,
) {
  const srRef = useRef<SupportResistanceResponse | null>(null);
  const msRef = useRef<MarketStructureResponse | null>(null);
  const ewRef = useRef<ElliottWaveResponse | null>(null);

  const fetchIndicatorsShared = useCallback(async (
    signal: AbortSignal,
    limit: number,
    clearFirst: boolean,
    onCancelled: () => boolean
  ) => {
    const currentEnabled = enabledIndicatorsRef.current;
    const currentParams = indicatorParamsRef.current;
    const sym = symbolRef.current;
    const int = intervalRef.current;

    if (clearFirst) {
      srRef.current = null;
      msRef.current = null;
      ewRef.current = null;
    }

    const tasks: Array<Promise<void>> = [];

    if (currentEnabled["support-resistance"]) {
      const srParams = currentParams["support-resistance"] ?? {};
      const atrLength = srParams.atrLength ?? 50;
      const multiplicativeFactor = srParams.multiplicativeFactor ?? 8;
      const extendLast = srParams.extendLast ?? 6;
      tasks.push(
        fetcher<SupportResistanceResponse>(
          `/api/Indicators/support-resistance/${sym}?interval=${encodeURIComponent(int)}&extendLast=${extendLast}&atrLength=${atrLength}&multiplicativeFactor=${multiplicativeFactor}&limit=${limit}`,
          { signal }
        ).then((data) => {
          if (!onCancelled()) srRef.current = data;
        }).catch((e) => { if (signal.aborted) return; console.warn("[SR] Fetch failed:", e); })
      );
    }

    if (currentEnabled["market-structure"]) {
      const msParams = currentParams["market-structure"] ?? {};
      const zigZagLength = msParams.zigZagLength ?? 7;
      const fibFactor = msParams.fibFactor ?? 0.33;
      tasks.push(
        fetcher<MarketStructureResponse>(
          `/api/Indicators/market-structure/${sym}?timeframe=${encodeURIComponent(int)}&limit=${limit}&zigZagLength=${zigZagLength}&fibFactor=${fibFactor}`,
          { signal }
        ).then((data) => {
          if (!onCancelled()) msRef.current = data;
        }).catch((e) => { if (signal.aborted) return; console.warn("[MS] Fetch failed:", e); })
      );
    }

    if (currentEnabled["elliott-wave"]) {
      const ewParams = currentParams["elliott-wave"] ?? {};
      const length1 = ewParams.length1 ?? 4;
      const length2 = ewParams.length2 ?? 8;
      const length3 = ewParams.length3 ?? 16;
      const useLength1 = ewParams.useLength1 ?? true;
      const useLength2 = ewParams.useLength2 ?? true;
      const useLength3 = ewParams.useLength3 ?? false;
      tasks.push(
        fetcher<ElliottWaveResponse>(
          `/api/Indicators/elliott-wave/${sym}?timeframe=${encodeURIComponent(int)}&limit=${Math.max(limit, 1000)}&length1=${length1}&length2=${length2}&length3=${length3}&useLength1=${useLength1}&useLength2=${useLength2}&useLength3=${useLength3}`,
          { signal }
        ).then((data) => {
          if (!onCancelled()) {
            ewRef.current = data;
          }
        }).catch((e) => { if (signal.aborted) return; console.warn("[EW] Fetch failed:", e); })
      );
    }

    await Promise.allSettled(tasks);
  }, [enabledIndicatorsRef, indicatorParamsRef, symbolRef, intervalRef]);

  const updateFrontendIndicators = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;

    // Remove old indicator series
    for (const s of indicatorSeriesRef.current) {
      try { chart.removeSeries(s); } catch { /* already removed */ }
    }
    indicatorSeriesRef.current = [];

    const candles = allCandlesRef.current;
    if (!candles || candles.length < 2) return;

    const closes = candles.map((c) => c.close);
    const times = candles.map((c) => c.time);
    const currentEnabled = enabledIndicatorsRef.current;
    const currentParams = indicatorParamsRef.current;

    // Volume data
    const volumeSeries = volumeSeriesRef.current;
    if (volumeSeries) {
      const volData = mapVolumeData(candles.map((c) => ({
        time: timeAsUnixSeconds(c.time),
        open: c.open,
        close: c.close,
        volume: c.volume,
      })));
      volumeSeries.setData(volData.map((v) => ({ time: unixSecondsAsTime(v.time), value: v.value, color: v.color })));
    }

    // Moving Average
    if (currentEnabled["moving-average"]) {
      const maParams = currentParams["moving-average"] ?? {};
      const period = (maParams.period as number) ?? 20;
      const maType = (maParams.maType as string) ?? "SMA";
      const maData = maType === "EMA" ? computeEMA(closes, period) : computeSMA(closes, period);
      const maSeries = chart.addSeries(LineSeries, {
        color: "#f59e0b",
        lineWidth: 2,
        priceScaleId: "right",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      const maSeriesData = maData
        .map((v, i) => (v !== null ? { time: times[i], value: v } : null))
        .filter(Boolean) as { time: Time; value: number }[];
      maSeries.setData(maSeriesData);
      indicatorSeriesRef.current.push(maSeries);
    }

    // Bollinger Bands
    if (currentEnabled["bollinger-bands"]) {
      const bbParams = currentParams["bollinger-bands"] ?? {};
      const period = (bbParams.period as number) ?? 20;
      const stdDev = (bbParams.stdDev as number) ?? 2;
      const bb = computeBollingerBands(closes, period, stdDev);

      const upperSeries = chart.addSeries(LineSeries, {
        color: "rgba(239,68,68,0.6)",
        lineWidth: 1,
        priceScaleId: "right",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      const middleSeries = chart.addSeries(LineSeries, {
        color: "rgba(255,255,255,0.4)",
        lineWidth: 1,
        priceScaleId: "right",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      const lowerSeries = chart.addSeries(LineSeries, {
        color: "rgba(34,197,94,0.6)",
        lineWidth: 1,
        priceScaleId: "right",
        lastValueVisible: false,
        priceLineVisible: false,
      });

      const mkData = (arr: (number | null)[]) =>
        arr
          .map((v, i) => (v !== null ? { time: times[i], value: v } : null))
          .filter(Boolean) as { time: Time; value: number }[];

      upperSeries.setData(mkData(bb.upper));
      middleSeries.setData(mkData(bb.middle));
      lowerSeries.setData(mkData(bb.lower));
      indicatorSeriesRef.current.push(upperSeries, middleSeries, lowerSeries);
    }

    // RSI
    if (currentEnabled["rsi"]) {
      const rsiParams = currentParams["rsi"] ?? {};
      const period = (rsiParams.period as number) ?? 14;
      const rsiData = computeRSI(closes, period);

      const rsiSeries = chart.addSeries(LineSeries, {
        color: "#8b5cf6",
        lineWidth: 2,
        priceScaleId: "rsi",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      chart.priceScale("rsi").applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
        autoScale: true,
      });

      const rsiSeriesData = rsiData
        .map((v, i) => (v !== null ? { time: times[i], value: v } : null))
        .filter(Boolean) as { time: Time; value: number }[];
      rsiSeries.setData(rsiSeriesData);

      // Add overbought/oversold reference lines
      rsiSeries.createPriceLine({ price: 70, color: "rgba(239,68,68,0.4)", lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: "" });
      rsiSeries.createPriceLine({ price: 30, color: "rgba(34,197,94,0.4)", lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: "" });

      indicatorSeriesRef.current.push(rsiSeries);
    }
  }, [chartRef, volumeSeriesRef, indicatorSeriesRef, allCandlesRef, enabledIndicatorsRef, indicatorParamsRef]);

  return {
    srRef,
    msRef,
    ewRef,
    fetchIndicatorsShared,
    updateFrontendIndicators,
  };
}
