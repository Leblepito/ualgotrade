/**
 * BinanceDatafeed — TradingView Charting Library IBasicDataFeed implementation.
 *
 * Connects to:
 *   - /api/binance?action=klines   (historical OHLCV via REST)
 *   - wss://stream.binance.com     (real-time kline WebSocket)
 *
 * All callbacks are invoked asynchronously per TradingView requirement.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

// ── Resolution mapping ──────────────────────────────────────────────

const TV_TO_BINANCE: Record<string, string> = {
  "1": "1m",
  "3": "3m",
  "5": "5m",
  "15": "15m",
  "30": "30m",
  "60": "1h",
  "120": "2h",
  "240": "4h",
  "360": "6h",
  "480": "8h",
  "720": "12h",
  "1D": "1d",
  "3D": "3d",
  "1W": "1w",
  "1M": "1M",
};

const SUPPORTED_RESOLUTIONS = Object.keys(TV_TO_BINANCE);

// ── Price scale helpers ─────────────────────────────────────────────

function computePriceScale(tickSize: number): number {
  if (tickSize >= 1) return 1;
  const decimals = Math.max(0, Math.ceil(-Math.log10(tickSize)));
  return Math.pow(10, decimals);
}

// ── Types (minimal subset to avoid importing private lib at module scope) ─

interface Bar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SymbolInfo {
  ticker: string;
  name: string;
  description: string;
  type: string;
  session: string;
  timezone: string;
  exchange: string;
  listed_exchange: string;
  minmov: number;
  pricescale: number;
  has_intraday: boolean;
  has_weekly_and_monthly: boolean;
  supported_resolutions: string[];
  volume_precision: number;
  data_status: string;
  visible_plots_set: string;
  format: string;
}

interface Subscription {
  symbol: string;
  binanceInterval: string;
  callback: (bar: Bar) => void;
  lastBar: Bar | null;
  ws: WebSocket | null;
}

// ── Datafeed class ──────────────────────────────────────────────────

export class BinanceDatafeed {
  private subscriptions = new Map<string, Subscription>();
  private symbolInfoCache = new Map<string, any>();

  // ── IBasicDataFeed.onReady ────────────────────────────────────────

  onReady(callback: (config: any) => void): void {
    setTimeout(() => {
      callback({
        supported_resolutions: SUPPORTED_RESOLUTIONS,
        exchanges: [
          { value: "Binance", name: "Binance", desc: "Binance Exchange" },
        ],
        symbols_types: [{ name: "crypto", value: "crypto" }],
        supports_marks: false,
        supports_timescale_marks: false,
        supports_time: true,
      });
    }, 0);
  }

  // ── IBasicDataFeed.searchSymbols ──────────────────────────────────

  searchSymbols(
    userInput: string,
    _exchange: string,
    _symbolType: string,
    onResult: (results: any[]) => void,
  ): void {
    const query = userInput.toUpperCase();
    // Common Binance pairs — can be expanded or fetched from exchangeInfo
    const POPULAR_SYMBOLS = [
      "BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT",
      "DOGEUSDT", "ADAUSDT", "AVAXUSDT", "DOTUSDT", "MATICUSDT",
      "LINKUSDT", "LTCUSDT", "SHIBUSDT", "ATOMUSDT", "NEARUSDT",
      "APTUSDT", "ARBUSDT", "OPUSDT", "SUIUSDT", "PEPEUSDT",
    ];

    const results = POPULAR_SYMBOLS
      .filter((s) => s.includes(query))
      .map((s) => {
        const base = s.replace("USDT", "");
        return {
          symbol: s,
          full_name: `Binance:${s}`,
          description: `${base} / USDT`,
          exchange: "Binance",
          ticker: s,
          type: "crypto",
        };
      });

    setTimeout(() => onResult(results), 0);
  }

  // ── IBasicDataFeed.resolveSymbol ──────────────────────────────────

  resolveSymbol(
    symbolName: string,
    onResolve: (info: SymbolInfo) => void,
    onError: (reason: string) => void,
  ): void {
    const ticker = symbolName.replace("Binance:", "").toUpperCase();

    // Try to get precision from cached exchangeInfo
    this.getSymbolPrecision(ticker).then((info) => {
      const base = ticker.replace("USDT", "");
      const symbolInfo: SymbolInfo = {
        ticker,
        name: `${base}/USDT`,
        description: `${base} / Tether`,
        type: "crypto",
        session: "24x7",
        timezone: "Etc/UTC",
        exchange: "Binance",
        listed_exchange: "Binance",
        minmov: 1,
        pricescale: info.pricescale,
        has_intraday: true,
        has_weekly_and_monthly: true,
        supported_resolutions: SUPPORTED_RESOLUTIONS,
        volume_precision: 2,
        data_status: "streaming",
        visible_plots_set: "ohlcv",
        format: "price",
      };
      setTimeout(() => onResolve(symbolInfo), 0);
    }).catch(() => {
      setTimeout(() => onError("Symbol not found"), 0);
    });
  }

  // ── IBasicDataFeed.getBars ────────────────────────────────────────

  getBars(
    symbolInfo: any,
    resolution: string,
    periodParams: { from: number; to: number; countBack: number; firstDataRequest: boolean },
    onResult: (bars: Bar[], meta: { noData: boolean }) => void,
    onError: (reason: string) => void,
  ): void {
    const ticker = symbolInfo.ticker || symbolInfo.name?.replace("/", "");
    const binanceInterval = TV_TO_BINANCE[resolution];
    if (!binanceInterval) {
      setTimeout(() => onError(`Unsupported resolution: ${resolution}`), 0);
      return;
    }

    const { from, to, countBack } = periodParams;

    // Build query params
    const params = new URLSearchParams({
      action: "klines",
      symbol: ticker,
      interval: binanceInterval,
      limit: String(Math.min(countBack || 300, 1000)),
    });

    // Convert seconds to milliseconds for Binance API
    if (from) params.set("startTime", String(from * 1000));
    if (to) params.set("endTime", String(to * 1000));

    fetch(`/api/binance?${params}`, { signal: AbortSignal.timeout(15_000) })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((candles: any[]) => {
        if (!candles || candles.length === 0) {
          setTimeout(() => onResult([], { noData: true }), 0);
          return;
        }

        const bars: Bar[] = candles.map((c) => ({
          time: typeof c.openTime === "number" ? c.openTime : Number(c.openTime),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume,
        }));

        // Sort ascending by time (Binance returns ascending, but ensure)
        bars.sort((a, b) => a.time - b.time);

        setTimeout(() => onResult(bars, { noData: false }), 0);
      })
      .catch((err) => {
        setTimeout(() => onError(String(err)), 0);
      });
  }

  // ── IBasicDataFeed.subscribeBars ──────────────────────────────────

  subscribeBars(
    symbolInfo: any,
    resolution: string,
    onTick: (bar: Bar) => void,
    listenerGuid: string,
  ): void {
    const ticker = (symbolInfo.ticker || symbolInfo.name?.replace("/", "")).toLowerCase();
    const binanceInterval = TV_TO_BINANCE[resolution];
    if (!binanceInterval) return;

    const streamName = `${ticker}@kline_${binanceInterval}`;
    const wsUrl = `wss://stream.binance.com:9443/ws/${streamName}`;

    const sub: Subscription = {
      symbol: ticker,
      binanceInterval,
      callback: onTick,
      lastBar: null,
      ws: null,
    };

    try {
      const ws = new WebSocket(wsUrl);

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.e !== "kline") return;

          const k = msg.k;
          const bar: Bar = {
            time: k.t, // kline open time in ms
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
            volume: parseFloat(k.v),
          };

          sub.lastBar = bar;
          sub.callback(bar);
        } catch {
          // Ignore parse errors
        }
      };

      ws.onerror = () => {
        // Will auto-close and trigger onclose
      };

      ws.onclose = () => {
        // Reconnect after 3 seconds if subscription still active
        if (this.subscriptions.has(listenerGuid)) {
          setTimeout(() => {
            if (this.subscriptions.has(listenerGuid)) {
              this.subscribeBars(symbolInfo, resolution, onTick, listenerGuid);
            }
          }, 3000);
        }
      };

      sub.ws = ws;
    } catch {
      // WebSocket creation failed — ignore
    }

    this.subscriptions.set(listenerGuid, sub);
  }

  // ── IBasicDataFeed.unsubscribeBars ────────────────────────────────

  unsubscribeBars(listenerGuid: string): void {
    const sub = this.subscriptions.get(listenerGuid);
    if (sub) {
      if (sub.ws) {
        sub.ws.onclose = null; // Prevent reconnect
        sub.ws.close();
      }
      this.subscriptions.delete(listenerGuid);
    }
  }

  // ── Helper: fetch symbol precision from Binance exchangeInfo ──────

  private async getSymbolPrecision(
    ticker: string,
  ): Promise<{ pricescale: number }> {
    if (this.symbolInfoCache.has(ticker)) {
      return this.symbolInfoCache.get(ticker);
    }

    try {
      const res = await fetch(
        `/api/binance?action=exchangeInfo&symbol=${ticker}`,
        { signal: AbortSignal.timeout(10_000) },
      );

      if (res.ok) {
        const data = await res.json();
        if (data?.symbols?.[0]) {
          const sym = data.symbols[0];
          const priceFilter = sym.filters?.find(
            (f: any) => f.filterType === "PRICE_FILTER",
          );
          const tickSize = priceFilter
            ? parseFloat(priceFilter.tickSize)
            : 0.01;
          const info = { pricescale: computePriceScale(tickSize) };
          this.symbolInfoCache.set(ticker, info);
          return info;
        }
      }
    } catch {
      // Fallback
    }

    // Default: 2 decimal places
    const fallback = { pricescale: 100 };
    this.symbolInfoCache.set(ticker, fallback);
    return fallback;
  }

  // ── Cleanup all subscriptions ─────────────────────────────────────

  destroy(): void {
    for (const [guid] of this.subscriptions) {
      this.unsubscribeBars(guid);
    }
  }
}
