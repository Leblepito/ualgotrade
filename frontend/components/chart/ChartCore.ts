import {
  CandlestickSeries,
  HistogramSeries,
  ColorType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from "lightweight-charts";
import { fetcher } from "@/lib/fetcher";
import { unixSecondsAsTime } from "@/components/chart/IndicatorOverlays";

// ── Chart configuration constants ──

export const CHART_OPTIONS = {
  layout: {
    background: { type: ColorType.Solid, color: "#000000" },
    textColor: "#e2e8f0",
  },
  grid: {
    vertLines: { visible: false },
    horzLines: { visible: false },
  },
  timeScale: {
    timeVisible: true,
    secondsVisible: false,
    rightOffset: 10,
  },
  rightPriceScale: {
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
} as const;

export const CANDLE_SERIES_OPTIONS = {
  upColor: "#26a69a",
  downColor: "#ef5350",
  borderVisible: false,
  wickUpColor: "#26a69a",
  wickDownColor: "#ef5350",
  priceLineVisible: true,
  lastValueVisible: true,
} as const;

export const VOLUME_SERIES_OPTIONS = {
  priceScaleId: "volume",
  priceFormat: { type: "volume" as const },
} as const;

export const VOLUME_SCALE_OPTIONS = {
  scaleMargins: { top: 0.8, bottom: 0 },
} as const;

// ── Polling constants ──

export const CANDLE_POLL_MS = 15000;
export const PRICE_POLL_MS = 3000;

// ── Candle DTO from the API ──

export type CandleDto = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

// ── Mapped candle type used internally ──

export type MappedCandle = {
  time: Time;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

// ── Chart setup result ──

export interface ChartSetup {
  chart: IChartApi;
  candleSeries: ISeriesApi<"Candlestick">;
  volumeSeries: ISeriesApi<"Histogram">;
}

/**
 * Creates a chart with candlestick and volume series on the given host element.
 */
export function createChartSetup(host: HTMLDivElement): ChartSetup {
  const chart = createChart(host, {
    ...CHART_OPTIONS,
    width: host.clientWidth,
    height: host.clientHeight,
  });

  const candleSeries = chart.addSeries(CandlestickSeries, CANDLE_SERIES_OPTIONS);

  const volumeSeries = chart.addSeries(HistogramSeries, VOLUME_SERIES_OPTIONS);
  chart.priceScale("volume").applyOptions(VOLUME_SCALE_OPTIONS);

  return { chart, candleSeries, volumeSeries };
}

/**
 * Maps raw API candle DTOs to the format expected by lightweight-charts.
 */
export function mapCandles(candles: CandleDto[]): MappedCandle[] {
  return candles.map((c) => ({
    time: unixSecondsAsTime(c.time),
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume ?? 0,
  }));
}

/**
 * Fetches candle data from the Binance REST proxy.
 * Uses multi-mirror fallback with geo-block handling.
 * Returns CandleDto[] with `time` in unix seconds.
 */
export async function fetchCandles(
  symbol: string,
  interval: string,
  limit: number,
  signal: AbortSignal,
  endTimeMs?: number,
): Promise<CandleDto[]> {
  let url = `/api/binance?action=klines&symbol=${symbol}&interval=${encodeURIComponent(interval)}&limit=${limit}`;
  if (endTimeMs !== undefined) {
    url += `&endTime=${endTimeMs}`;
  }
  return fetcher<CandleDto[]>(url, { signal });
}

/**
 * Fetches the latest price for a symbol.
 */
export async function fetchLatestPrice(
  symbol: string,
  signal: AbortSignal,
): Promise<{ symbol: string; price: number; time: number }> {
  return fetcher<{ symbol: string; price: number; time: number }>(
    `/api/MarketData/price/${symbol}`,
    { signal },
  );
}
