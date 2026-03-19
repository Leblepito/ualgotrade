"use client";

import {
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type IPriceLine,
  type Time,
} from "lightweight-charts";
import React, { useCallback, useEffect, useRef, useState } from "react";

import type { SealedOrderData } from "@/app/bot/bot-types";
import type { ScanZone } from "@/app/analysis/page";
import { addPositionOverlay, removePositionOverlay } from "./chart/PositionOverlay";
import { applyTradeHistoryOverlay, type ClosedTrade } from "./chart/TradeHistoryOverlay";
import type { IndicatorParameters } from "@/types/indicators";
import type { DrawingTool } from "@/components/DrawingToolbar";
import { type Drawing, type DrawingState, generateDrawingId, nextDrawingColor, createDrawingState } from "@/lib/drawings";
import { fetcher } from "@/lib/fetcher";
import type { TradeSetupData } from "@/components/FundingMsbSetupPanel";
import { mapVolumeData } from "@/components/indicators/volume";
import { computeSMA, computeEMA } from "@/components/indicators/moving-average";
import { computeRSI } from "@/components/indicators/rsi";
import { computeBollingerBands } from "@/components/indicators/bollinger";
import { useKlineWebSocket, type KlineUpdate } from "@/components/chart/useWebSocket";
import PositionInfoCard from "./chart/PositionInfoCard";

import {
  type SupportResistanceResponse,
  type MarketStructureResponse,
  type ElliottWaveResponse,
  drawIndicatorOverlays,
  unixSecondsAsTime,
  timeAsUnixSeconds,
} from "@/components/chart/IndicatorOverlays";
import { ChartControls, type OHLCData } from "@/components/chart/ChartControls";
import {
  type CandleDto,
  type MappedCandle,
  createChartSetup,
  mapCandles,
  fetchCandles,
  fetchLatestPrice,
  CANDLE_POLL_MS,
  PRICE_POLL_MS,
} from "@/components/chart/ChartCore";

export type IndicatorId = string;
export type EnabledIndicators = Record<IndicatorId, boolean>;

interface FinancialChartProps {
  symbol: string;
  interval: string;
  enabledIndicators: EnabledIndicators;
  indicatorParams?: IndicatorParameters;
  activeTool?: DrawingTool;
  drawingState?: DrawingState;
  onDrawingComplete?: (drawing: Drawing) => void;
  onChartReady?: (chart: IChartApi) => void;
  onCandleTimesReady?: (times: number[]) => void;
  activeSetup?: TradeSetupData | null;
  sealedOrders?: SealedOrderData[] | null;
  tradeHistory?: ClosedTrade[];
  scanZones?: ScanZone[];
}

export const FinancialChart: React.FC<FinancialChartProps> = ({ symbol, interval, enabledIndicators, indicatorParams = {}, activeTool = "cursor", drawingState, onDrawingComplete, onChartReady, onCandleTimesReady, activeSetup, sealedOrders, tradeHistory, scanZones }) => {
  const drawingStateRef = useRef<DrawingState>(drawingState ?? createDrawingState());
  const activeToolRef = useRef(activeTool);
  // eslint-disable-next-line react-hooks/immutability
  activeToolRef.current = activeTool;
  // eslint-disable-next-line react-hooks/immutability
  if (drawingState) drawingStateRef.current = drawingState;
  const tempDrawingRef = useRef<Drawing | null>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
  const chartHostRef = useRef<HTMLDivElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const candleTimesRef = useRef<number[]>([]);
  const currentCandleRef = useRef<{ time: Time; open: number; high: number; low: number; close: number } | null>(null);
  const isHoveringRef = useRef(false);

  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const positionLinesRef = useRef<IPriceLine[]>([]);
  const lastCandleTimeRef = useRef<Time | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const indicatorSeriesRef = useRef<ISeriesApi<any>[]>([]);

  const [ohlcData, setOhlcData] = useState<OHLCData>(null);
  const [chartError, setChartError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [latestPrice, setLatestPrice] = useState<number | undefined>();

  const allCandlesRef = useRef<MappedCandle[]>([]);
  const isLoadingHistoryRef = useRef(false);
  const earliestTimestampRef = useRef<number | null>(null);
  const hasMoreHistoryRef = useRef(true);
  const lastFetchedKeyRef = useRef<string>("");


  const srRef = useRef<SupportResistanceResponse | null>(null);
  const msRef = useRef<MarketStructureResponse | null>(null);
  const ewRef = useRef<ElliottWaveResponse | null>(null);

  const indicatorFetchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const enabledIndicatorsRef = useRef(enabledIndicators);
  // eslint-disable-next-line react-hooks/immutability
  enabledIndicatorsRef.current = enabledIndicators;

  const indicatorParamsRef = useRef(indicatorParams);
  // eslint-disable-next-line react-hooks/immutability
  indicatorParamsRef.current = indicatorParams;

  const activeSetupRef = useRef(activeSetup);
  // eslint-disable-next-line react-hooks/immutability
  activeSetupRef.current = activeSetup;

  const scanZonesRef = useRef(scanZones);
  // eslint-disable-next-line react-hooks/immutability
  scanZonesRef.current = scanZones;

  const symbolRef = useRef(symbol);
  // eslint-disable-next-line react-hooks/immutability
  symbolRef.current = symbol;
  const intervalRef = useRef(interval);
  // eslint-disable-next-line react-hooks/immutability
  intervalRef.current = interval;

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
        }).catch(() => { })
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
        }).catch(() => { })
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
        }).catch((e) => { console.warn("[EW] Fetch failed:", e); })
      );
    }

    await Promise.allSettled(tasks);
  }, []);

  const updateFrontendIndicators = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;

    // Remove old indicator series
    for (const s of indicatorSeriesRef.current) {
      try { chart.removeSeries(s); } catch { /* already removed */ }
    }
    indicatorSeriesRef.current = [];

    const candles = allCandlesRef.current;
    if (candles.length < 2) return;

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
  }, []);

  const toOhlcData = (candle: { open: number; high: number; low: number; close: number } | null): OHLCData => {
    if (!candle) return null;
    const change = candle.close - candle.open;
    const changePercent = candle.open !== 0 ? (change / candle.open) * 100 : 0;
    return {
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      change,
      changePercent: Number.isFinite(changePercent) ? changePercent : 0,
    };
  };

  const drawOverlay = useCallback(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    const canvas = overlayCanvasRef.current;
    const host = chartHostRef.current;
    const lastTime = lastCandleTimeRef.current;
    const candleTimes = candleTimesRef.current;

    if (!chart || !candleSeries || !canvas || !host || !lastTime) return;
    if (!candleTimes.length) return;

    const { clientWidth: width, clientHeight: height } = host;
    if (width <= 0 || height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    drawIndicatorOverlays(
      { chart, candleSeries, candleTimes },
      {
        enabledIndicators: enabledIndicatorsRef.current,
        sr: srRef.current,
        ms: msRef.current,
        ew: ewRef.current,
        activeSetup: activeSetupRef.current,
        drawingState: drawingStateRef.current,
        tempDrawing: tempDrawingRef.current,
        scanZones: scanZonesRef.current || [],
      },
      { ctx, width, height, dpr },
    );
  }, []);

  const scheduleDraw = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      drawOverlay();
    });
  }, [drawOverlay]);

  useEffect(() => {
    if (!chartHostRef.current) return;

    let disposed = false;

    const { chart, candleSeries, volumeSeries } = createChartSetup(chartHostRef.current);

    chartRef.current = chart;
    onChartReady?.(chart);

    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    const handleResize = () => {
      if (disposed || !chartHostRef.current) return;
      const width = chartHostRef.current.clientWidth;
      const height = chartHostRef.current.clientHeight;
      const dpr = window.devicePixelRatio || 1;

      try {
        chart.applyOptions({ width, height });

        if (overlayCanvasRef.current) {
          overlayCanvasRef.current.width = width * dpr;
          overlayCanvasRef.current.height = height * dpr;
          overlayCanvasRef.current.style.width = `${width}px`;
          overlayCanvasRef.current.style.height = `${height}px`;
        }
        if (drawingCanvasRef.current) {
          drawingCanvasRef.current.width = width * dpr;
          drawingCanvasRef.current.height = height * dpr;
          drawingCanvasRef.current.style.width = `${width}px`;
          drawingCanvasRef.current.style.height = `${height}px`;
        }

        scheduleDraw();
      } catch {
      }
    };

    const onVisibleRange = () => {
      if (disposed) return;
      scheduleDraw();
    };
    chart.timeScale().subscribeVisibleTimeRangeChange(onVisibleRange);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onCrosshairMove = (param: any) => {
      if (disposed) return;

      if (!param.time || !param.seriesData || param.seriesData.size === 0) {
        isHoveringRef.current = false;
        const lastCandle = allCandlesRef.current.at(-1);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setOhlcData(toOhlcData(lastCandle ?? null));
        return;
      }

      const data = param.seriesData.get(candleSeries);
      if (data && 'open' in data && 'high' in data && 'low' in data && 'close' in data) {
        isHoveringRef.current = true;
        const candleData = data as { time: Time; open: number; high: number; low: number; close: number };
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setOhlcData(toOhlcData(candleData));
      } else {
        isHoveringRef.current = false;
      }
    };
    chart.subscribeCrosshairMove(onCrosshairMove);

    const observer = new ResizeObserver(handleResize);
    observer.observe(chartHostRef.current);

    return () => {
      disposed = true;
      observer.disconnect();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      try {
        chart.unsubscribeCrosshairMove(onCrosshairMove);
        chart.timeScale().unsubscribeVisibleTimeRangeChange(onVisibleRange);
        chart.remove();
      } catch {
      }
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      indicatorSeriesRef.current = [];
    };
  }, [scheduleDraw]);

  useEffect(() => {
    const series = candleSeriesRef.current;
    if (!series) return;

    removePositionOverlay(series, positionLinesRef.current);
    positionLinesRef.current = [];

    if (!sealedOrders?.length) return;

    for (const seal of sealedOrders) {
      const newLines = addPositionOverlay(series, {
        entry: seal.entry_price,
        tp1: seal.take_profit_1,
        tp2: seal.take_profit_2,
        sl: seal.stop_loss,
        side: seal.position_side as "LONG" | "SHORT" | "BOTH",
        tp1Filled: seal.tp1_filled,
        tp2Filled: seal.tp2_filled,
      });
      positionLinesRef.current.push(...newLines);
    }

    return () => {
      if (candleSeriesRef.current) {
        removePositionOverlay(candleSeriesRef.current, positionLinesRef.current);
        positionLinesRef.current = [];
      }
    };
  }, [sealedOrders]);

  // Trade history markers overlay
  useEffect(() => {
    if (!candleSeriesRef.current || !tradeHistory?.length) return;
    const cleanup = applyTradeHistoryOverlay(candleSeriesRef.current, tradeHistory);
    return () => { cleanup(); };
  }, [tradeHistory]);

  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (!chart || !candleSeries) return;

    let cancelled = false;
    let pollId: ReturnType<typeof setInterval> | null = null;
    let pricePollId: ReturnType<typeof setInterval> | null = null;
    const abortController = new AbortController();

    const currentDataKey = `${symbol}-${interval}`;

    const INDICATOR_REFRESH_ON_NEW_CANDLE = true;

    if (lastFetchedKeyRef.current !== currentDataKey) {
      allCandlesRef.current = [];
      candleTimesRef.current = [];
      earliestTimestampRef.current = null;
      hasMoreHistoryRef.current = true;
      isLoadingHistoryRef.current = false;
      currentCandleRef.current = null;
      srRef.current = null;
      msRef.current = null;
      ewRef.current = null;
      isHoveringRef.current = false;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOhlcData(null);

      candleSeries.setData([]);
    }

    const fetchIndicators = async (limit = 500, clearFirst = true) => {
      await fetchIndicatorsShared(abortController.signal, limit, clearFirst, () => cancelled);
    };

    const loadMoreHistory = async () => {
      if (isLoadingHistoryRef.current || !hasMoreHistoryRef.current || !earliestTimestampRef.current) return;
      if (lastFetchedKeyRef.current !== currentDataKey) return;

      isLoadingHistoryRef.current = true;

      try {
        const endTimeMs = earliestTimestampRef.current * 1000 - 1;
        const olderCandles = await fetchCandles(symbol, interval, 500, abortController.signal, endTimeMs);

        if (cancelled || lastFetchedKeyRef.current !== currentDataKey) {
          return;
        }

        if (!olderCandles.length) {
          hasMoreHistoryRef.current = false;
          return;
        }

        const mappedOlder = mapCandles(olderCandles);

        const existingTimes = new Set(allCandlesRef.current.map(c => timeAsUnixSeconds(c.time)));
        const newCandles = mappedOlder.filter(c => !existingTimes.has(timeAsUnixSeconds(c.time)));

        const allCandles = [...newCandles, ...allCandlesRef.current]
          .sort((a, b) => timeAsUnixSeconds(a.time) - timeAsUnixSeconds(b.time));

        allCandlesRef.current = allCandles;
        candleTimesRef.current = allCandles.map((c) => timeAsUnixSeconds(c.time));
        onCandleTimesReady?.(candleTimesRef.current);
        earliestTimestampRef.current = candleTimesRef.current[0] ?? null;

        candleSeries.setData(allCandlesRef.current);

        scheduleDraw();

        const indicatorLimit = Math.max(800, allCandlesRef.current.length);
        fetchIndicators(indicatorLimit, false)
          .then(() => {
            if (!cancelled && lastFetchedKeyRef.current === currentDataKey) scheduleDraw();
          })
          .catch(() => { });
      } catch { } finally {
        isLoadingHistoryRef.current = false;
      }
    };

    const onVisibleLogicalRangeChange = () => {
      const logicalRange = chart.timeScale().getVisibleLogicalRange();
      if (!logicalRange) return;

      const barsFromStart = logicalRange.from;

      if (barsFromStart < 50 && hasMoreHistoryRef.current && !isLoadingHistoryRef.current) {
        loadMoreHistory();
      }
    };

    chart.timeScale().subscribeVisibleLogicalRangeChange(onVisibleLogicalRangeChange);

    const fetchAll = async () => {
      try {
        const candles = await fetchCandles(symbol, interval, 200, abortController.signal);

        if (cancelled) return;

        const mappedCandles = mapCandles(candles);

        allCandlesRef.current = mappedCandles;
        candleSeries.setData(mappedCandles);
        candleTimesRef.current = mappedCandles
          .map((c) => timeAsUnixSeconds(c.time))
          .sort((a, b) => a - b);
        onCandleTimesReady?.(candleTimesRef.current);
        lastCandleTimeRef.current = (candleTimesRef.current.at(-1) ?? null) as unknown as Time | null;
        earliestTimestampRef.current = candleTimesRef.current[0] ?? null;
        hasMoreHistoryRef.current = true;
        currentCandleRef.current = mappedCandles.at(-1) ?? null;
        isHoveringRef.current = false;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setOhlcData(toOhlcData(currentCandleRef.current));
        lastFetchedKeyRef.current = currentDataKey;
        chart.timeScale().fitContent();

        scheduleDraw();
        updateFrontendIndicators();

        const indicatorLimit = Math.max(800, allCandlesRef.current.length);
        fetchIndicators(indicatorLimit, true)
          .then(() => {
            if (!cancelled && lastFetchedKeyRef.current === currentDataKey) scheduleDraw();
          })
          .catch(() => { });

        pricePollId = setInterval(async () => {
          try {
            if (cancelled || lastFetchedKeyRef.current !== currentDataKey) return;

            const latest = await fetchLatestPrice(symbol, abortController.signal);

            if (cancelled || lastFetchedKeyRef.current !== currentDataKey) return;

            const current = currentCandleRef.current;
            if (!current) return;

            const next = {
              ...current,
              close: latest.price,
              high: Math.max(current.high, latest.price),
              low: Math.min(current.low, latest.price),
            };

            currentCandleRef.current = next;
            candleSeries.update(next);
            // eslint-disable-next-line react-hooks/set-state-in-effect
            if (!isHoveringRef.current) setOhlcData(toOhlcData(next));
            scheduleDraw();
          } catch { }
        }, PRICE_POLL_MS);

        pollId = setInterval(async () => {
          try {
            if (cancelled || lastFetchedKeyRef.current !== currentDataKey) return;

            const latest = await fetchCandles(symbol, interval, 2, abortController.signal);

            if (cancelled || lastFetchedKeyRef.current !== currentDataKey) return;

            const mapped = mapCandles(latest).sort((a, b) => timeAsUnixSeconds(a.time) - timeAsUnixSeconds(b.time));
            if (!mapped.length) return;

            const prevLast = candleTimesRef.current.at(-1) ?? null;
            let sawNewCandle = false;

            for (const item of mapped) {
              const t = timeAsUnixSeconds(item.time);
              if (prevLast === null || t > prevLast) {
                candleTimesRef.current.push(t);
                allCandlesRef.current.push(item);
                sawNewCandle = true;
              } else {
                const idx = allCandlesRef.current.findIndex((c) => timeAsUnixSeconds(c.time) === t);
                if (idx !== -1) allCandlesRef.current[idx] = item;
              }
              candleSeries.update(item);
            }

            if (candleTimesRef.current.length) {
              lastCandleTimeRef.current = unixSecondsAsTime(candleTimesRef.current.at(-1)!);
              currentCandleRef.current = mapped.at(-1) ?? currentCandleRef.current;
              // eslint-disable-next-line react-hooks/set-state-in-effect
              if (!isHoveringRef.current) setOhlcData(toOhlcData(currentCandleRef.current));
            }

            if (INDICATOR_REFRESH_ON_NEW_CANDLE && sawNewCandle) {
              const indicatorLimit = Math.max(800, allCandlesRef.current.length);
              fetchIndicators(indicatorLimit, false)
                .then(() => {
                  if (!cancelled && lastFetchedKeyRef.current === currentDataKey) scheduleDraw();
                })
                .catch(() => { });
            }

            scheduleDraw();
          } catch { }
        }, CANDLE_POLL_MS);
      } catch (err) {
        if (!cancelled) {
          console.error("Chart data fetch failed:", err);
          setChartError("Failed to load chart data. Check your connection and try again.");
        }
      }
    };

    setChartError(null);
    fetchAll();

    return () => {
      cancelled = true;
      abortController.abort("Component unmounted");
      if (pollId) clearInterval(pollId);
      if (pricePollId) clearInterval(pricePollId);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onVisibleLogicalRangeChange);
    };
  }, [symbol, interval, scheduleDraw, fetchIndicatorsShared, updateFrontendIndicators]);

  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (!chart || !candleSeries) return;

    let cancelled = false;
    const abortController = new AbortController();

    if (indicatorFetchTimeoutRef.current) {
      clearTimeout(indicatorFetchTimeoutRef.current);
    }

    indicatorFetchTimeoutRef.current = setTimeout(async () => {
      if (cancelled) return;

      if (allCandlesRef.current.length === 0) return;

      const indicatorLimit = Math.max(800, allCandlesRef.current.length);

      await fetchIndicatorsShared(abortController.signal, indicatorLimit, true, () => cancelled);

      if (!cancelled) {
        updateFrontendIndicators();
        scheduleDraw();
      }
    }, 100);

    return () => {
      cancelled = true;
      abortController.abort("Indicator settings changed");
      if (indicatorFetchTimeoutRef.current) {
        clearTimeout(indicatorFetchTimeoutRef.current);
      }
    };
  }, [enabledIndicators, indicatorParams, symbol, interval, scheduleDraw, fetchIndicatorsShared, updateFrontendIndicators]);

  // WebSocket live updates
  const handleKlineUpdate = useCallback((kline: KlineUpdate) => {
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!candleSeries) return;

    const update = {
      time: unixSecondsAsTime(kline.time),
      open: kline.open,
      high: kline.high,
      low: kline.low,
      close: kline.close,
    };
    candleSeries.update(update);
    setLatestPrice(kline.close);

    if (volumeSeries) {
      const upColor = "rgba(34, 197, 94, 0.5)";
      const downColor = "rgba(239, 68, 68, 0.5)";
      volumeSeries.update({
        time: unixSecondsAsTime(kline.time),
        value: kline.volume,
        color: kline.close >= kline.open ? upColor : downColor,
      });
    }

    // Update current candle ref
    currentCandleRef.current = { ...update };
    if (!isHoveringRef.current) {
      setOhlcData(toOhlcData(update));
    }

    // If candle closed, update allCandlesRef and re-render indicators
    if (kline.isClosed) {
      const t = kline.time;
      const idx = allCandlesRef.current.findIndex((c) => timeAsUnixSeconds(c.time) === t);
      const candleData = { ...update, volume: kline.volume };
      if (idx >= 0) {
        allCandlesRef.current[idx] = candleData;
      } else {
        allCandlesRef.current.push(candleData);
        candleTimesRef.current.push(t);
      }
      lastCandleTimeRef.current = unixSecondsAsTime(t);
      updateFrontendIndicators();
    }

    scheduleDraw();
  }, [scheduleDraw, updateFrontendIndicators]);

  const { connected: wsIsConnected } = useKlineWebSocket(symbol, interval, handleKlineUpdate);

  // Track WS connection state
  useEffect(() => {
    setWsConnected(wsIsConnected);
  }, [wsIsConnected]);

  const handleDrawingMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const tool = activeToolRef.current;
    if (tool === "cursor" || !tool) return;

    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (!chart || !candleSeries) return;

    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const timeScale = chart.timeScale();
    const time = timeScale.coordinateToTime(x);
    const price = candleSeries.coordinateToPrice(y);
    if (time == null || price == null) return;

    const color = nextDrawingColor();
    const point = { price: Number(price), time: Number(time) };

    if (tool === "horizontal_line") {
      const drawing: Drawing = {
        id: generateDrawingId(),
        type: "horizontal_line",
        color,
        points: [point],
        price: Number(price),
      };
      onDrawingComplete?.(drawing);
      scheduleDraw();
      return;
    }

    tempDrawingRef.current = {
      id: generateDrawingId(),
      type: tool as Drawing["type"],
      color,
      points: [point, point],
    };
    scheduleDraw();
  }, [onDrawingComplete, scheduleDraw]);

  const handleDrawingMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!tempDrawingRef.current) return;
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (!chart || !candleSeries) return;

    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const timeScale = chart.timeScale();
    const time = timeScale.coordinateToTime(x);
    const price = candleSeries.coordinateToPrice(y);
    if (time == null || price == null) return;

    tempDrawingRef.current.points[1] = { price: Number(price), time: Number(time) };
    scheduleDraw();
  }, [scheduleDraw]);

  const handleDrawingMouseUp = useCallback(() => {
    if (!tempDrawingRef.current) return;
    const drawing = tempDrawingRef.current;
    tempDrawingRef.current = null;
    onDrawingComplete?.(drawing);
    scheduleDraw();
  }, [onDrawingComplete, scheduleDraw]);

  return (
    <div className="w-full h-full relative">
      {chartError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-30 rounded-lg" style={{ background: "var(--u2-surface-base, #0a0a0f)" }}>
          <div className="text-3xl mb-3">📊</div>
          <p className="text-sm font-medium mb-2" style={{ color: "var(--u2-text-primary, #fff)" }}>Chart Unavailable</p>
          <p className="text-xs mb-4 max-w-xs text-center" style={{ color: "var(--u2-text-muted, #64748b)" }}>{chartError}</p>
          <button
            onClick={() => setChartError(null)}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-[#00f0ff] text-black hover:bg-[#00d4e0] transition-colors"
          >
            Retry
          </button>
        </div>
      )}
      <div ref={chartHostRef} className="w-full h-full" />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 pointer-events-none"
        style={{ zIndex: 10 }}
      ></canvas>
      <canvas
        ref={drawingCanvasRef}
        className={`absolute inset-0 ${activeTool !== "cursor" ? "pointer-events-auto cursor-crosshair" : "pointer-events-none"}`}
        style={{ zIndex: 50 }}
        onMouseDown={handleDrawingMouseDown}
        onMouseMove={handleDrawingMouseMove}
        onMouseUp={handleDrawingMouseUp}
        onMouseLeave={handleDrawingMouseUp}
        onContextMenu={(e) => e.preventDefault()}
      ></canvas>

      {sealedOrders && sealedOrders.length > 0 && (
        <PositionInfoCard
          data={{
            symbol,
            side: sealedOrders[0].position_side,
            entry: sealedOrders[0].entry_price,
            tp1: sealedOrders[0].take_profit_1,
            tp2: sealedOrders[0].take_profit_2,
            sl: sealedOrders[0].stop_loss,
            quantity: sealedOrders[0].quantity ?? 0,
            positionSizeUsdt: sealedOrders[0].position_size_usdt ?? 0,
            tp1Filled: sealedOrders[0].tp1_filled,
            tp2Filled: sealedOrders[0].tp2_filled,
            currentPrice: latestPrice,
          }}
        />
      )}

      <ChartControls
        symbol={symbol}
        interval={interval}
        ohlcData={ohlcData}
        wsConnected={wsConnected}
      />
    </div>
  );
};
