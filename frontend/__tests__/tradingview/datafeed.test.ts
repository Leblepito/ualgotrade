/**
 * Unit tests for BinanceDatafeed (TradingView IBasicDataFeed implementation).
 */
import { BinanceDatafeed } from "@/lib/tradingview/datafeed";

// Mock WebSocket
class MockWebSocket {
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readyState = 1;
  close = jest.fn(() => {
    // Prevent reconnect by default
  });
}

(global as any).WebSocket = jest.fn(() => new MockWebSocket());

// Mock fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe("BinanceDatafeed", () => {
  let datafeed: BinanceDatafeed;

  beforeEach(() => {
    datafeed = new BinanceDatafeed();
    mockFetch.mockReset();
    (global as any).WebSocket.mockClear();
  });

  afterEach(() => {
    datafeed.destroy();
  });

  // ── onReady ──────────────────────────────────────────────────────

  describe("onReady", () => {
    it("calls callback asynchronously with config", (done) => {
      let calledSync = false;

      datafeed.onReady((config) => {
        // Should NOT be called synchronously
        expect(calledSync).toBe(true);

        expect(config.supported_resolutions).toBeDefined();
        expect(config.supported_resolutions).toContain("1");
        expect(config.supported_resolutions).toContain("60");
        expect(config.supported_resolutions).toContain("1D");
        expect(config.supported_resolutions).toContain("1W");
        expect(config.exchanges).toHaveLength(1);
        expect(config.exchanges[0].value).toBe("Binance");
        expect(config.supports_time).toBe(true);
        done();
      });

      calledSync = true;
    });

    it("includes all 15 supported resolutions", (done) => {
      datafeed.onReady((config) => {
        const expected = [
          "1", "3", "5", "15", "30", "60", "120", "240",
          "360", "480", "720", "1D", "3D", "1W", "1M",
        ];
        expect(config.supported_resolutions).toEqual(expected);
        done();
      });
    });
  });

  // ── searchSymbols ────────────────────────────────────────────────

  describe("searchSymbols", () => {
    it("filters symbols case-insensitively", (done) => {
      datafeed.searchSymbols("btc", "", "", (results) => {
        expect(results.length).toBeGreaterThan(0);
        expect(results[0].symbol).toBe("BTCUSDT");
        expect(results[0].exchange).toBe("Binance");
        expect(results[0].type).toBe("crypto");
        done();
      });
    });

    it("returns empty for non-matching query", (done) => {
      datafeed.searchSymbols("ZZZZZ", "", "", (results) => {
        expect(results).toHaveLength(0);
        done();
      });
    });

    it("matches partial symbols", (done) => {
      datafeed.searchSymbols("ETH", "", "", (results) => {
        expect(results.some((r) => r.symbol === "ETHUSDT")).toBe(true);
        done();
      });
    });

    it("returns correct full_name format", (done) => {
      datafeed.searchSymbols("SOL", "", "", (results) => {
        const sol = results.find((r) => r.symbol === "SOLUSDT");
        expect(sol).toBeDefined();
        expect(sol!.full_name).toBe("Binance:SOLUSDT");
        expect(sol!.description).toBe("SOL / USDT");
        done();
      });
    });
  });

  // ── resolveSymbol ────────────────────────────────────────────────

  describe("resolveSymbol", () => {
    it("resolves symbol with exchangeInfo precision", (done) => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            symbols: [
              {
                symbol: "BTCUSDT",
                filters: [
                  { filterType: "PRICE_FILTER", tickSize: "0.01" },
                ],
              },
            ],
          }),
      });

      datafeed.resolveSymbol(
        "BTCUSDT",
        (info) => {
          expect(info.ticker).toBe("BTCUSDT");
          expect(info.name).toBe("BTC/USDT");
          expect(info.description).toBe("BTC / Tether");
          expect(info.type).toBe("crypto");
          expect(info.session).toBe("24x7");
          expect(info.exchange).toBe("Binance");
          expect(info.has_intraday).toBe(true);
          expect(info.pricescale).toBe(100); // 0.01 tickSize → 100
          done();
        },
        () => done.fail("Should not error"),
      );
    });

    it("strips Binance: prefix from symbol name", (done) => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ symbols: [{ symbol: "ETHUSDT", filters: [] }] }),
      });

      datafeed.resolveSymbol(
        "Binance:ETHUSDT",
        (info) => {
          expect(info.ticker).toBe("ETHUSDT");
          done();
        },
        () => done.fail("Should not error"),
      );
    });

    it("falls back to pricescale 100 on fetch failure", (done) => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      datafeed.resolveSymbol(
        "SOLUSDT",
        (info) => {
          expect(info.pricescale).toBe(100);
          done();
        },
        () => done.fail("Should not error"),
      );
    });
  });

  // ── getBars ──────────────────────────────────────────────────────

  describe("getBars", () => {
    const symbolInfo = { ticker: "BTCUSDT" };
    const periodParams = { from: 1700000000, to: 1700100000, countBack: 100, firstDataRequest: true };

    it("transforms kline data correctly", (done) => {
      const mockCandles = [
        { openTime: 1700000000000, open: 36000, high: 36500, low: 35800, close: 36200, volume: 100 },
        { openTime: 1700003600000, open: 36200, high: 36800, low: 36100, close: 36700, volume: 150 },
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockCandles),
      });

      datafeed.getBars(
        symbolInfo,
        "60",
        periodParams,
        (bars, meta) => {
          expect(bars).toHaveLength(2);
          expect(meta.noData).toBe(false);
          expect(bars[0].time).toBe(1700000000000);
          expect(bars[0].open).toBe(36000);
          expect(bars[0].close).toBe(36200);
          expect(bars[1].volume).toBe(150);
          done();
        },
        () => done.fail("Should not error"),
      );
    });

    it("returns noData when empty candles", (done) => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([]),
      });

      datafeed.getBars(
        symbolInfo,
        "60",
        periodParams,
        (bars, meta) => {
          expect(bars).toHaveLength(0);
          expect(meta.noData).toBe(true);
          done();
        },
        () => done.fail("Should not error"),
      );
    });

    it("errors on unsupported resolution", (done) => {
      datafeed.getBars(
        symbolInfo,
        "INVALID",
        periodParams,
        () => done.fail("Should not succeed"),
        (reason) => {
          expect(reason).toContain("Unsupported resolution");
          done();
        },
      );
    });

    it("sorts bars ascending by time", (done) => {
      const unordered = [
        { openTime: 1700003600000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 },
        { openTime: 1700000000000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 },
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(unordered),
      });

      datafeed.getBars(
        symbolInfo,
        "60",
        periodParams,
        (bars) => {
          expect(bars[0].time).toBeLessThan(bars[1].time);
          done();
        },
        () => done.fail("Should not error"),
      );
    });

    it("passes startTime and endTime as milliseconds", (done) => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([]),
      });

      datafeed.getBars(
        symbolInfo,
        "60",
        periodParams,
        () => {
          const url = mockFetch.mock.calls[0][0] as string;
          expect(url).toContain("startTime=1700000000000");
          expect(url).toContain("endTime=1700100000000");
          done();
        },
        () => done.fail("Should not error"),
      );
    });
  });

  // ── subscribeBars / unsubscribeBars ──────────────────────────────

  describe("subscribeBars", () => {
    it("creates WebSocket with correct stream URL", () => {
      const onTick = jest.fn();
      datafeed.subscribeBars({ ticker: "BTCUSDT" }, "60", onTick, "guid-1");

      expect(global.WebSocket).toHaveBeenCalledWith(
        "wss://stream.binance.com:9443/ws/btcusdt@kline_1h",
      );
    });

    it("calls onTick when kline message received", () => {
      const onTick = jest.fn();
      datafeed.subscribeBars({ ticker: "BTCUSDT" }, "60", onTick, "guid-2");

      const wsInstance = (global.WebSocket as jest.Mock).mock.results[0].value;
      wsInstance.onmessage({
        data: JSON.stringify({
          e: "kline",
          k: { t: 1700000000000, o: "36000", h: "36500", l: "35800", c: "36200", v: "100" },
        }),
      });

      expect(onTick).toHaveBeenCalledWith({
        time: 1700000000000,
        open: 36000,
        high: 36500,
        low: 35800,
        close: 36200,
        volume: 100,
      });
    });

    it("ignores non-kline messages", () => {
      const onTick = jest.fn();
      datafeed.subscribeBars({ ticker: "BTCUSDT" }, "60", onTick, "guid-3");

      const wsInstance = (global.WebSocket as jest.Mock).mock.results[0].value;
      wsInstance.onmessage({ data: JSON.stringify({ e: "trade", p: "36000" }) });

      expect(onTick).not.toHaveBeenCalled();
    });
  });

  describe("unsubscribeBars", () => {
    it("closes WebSocket and removes subscription", () => {
      const onTick = jest.fn();
      datafeed.subscribeBars({ ticker: "BTCUSDT" }, "60", onTick, "guid-4");

      const wsInstance = (global.WebSocket as jest.Mock).mock.results[0].value;
      datafeed.unsubscribeBars("guid-4");

      expect(wsInstance.close).toHaveBeenCalled();
      expect(wsInstance.onclose).toBeNull(); // Prevents reconnect
    });

    it("no-ops for unknown guid", () => {
      expect(() => datafeed.unsubscribeBars("unknown-guid")).not.toThrow();
    });
  });

  // ── destroy ──────────────────────────────────────────────────────

  describe("destroy", () => {
    it("closes all active subscriptions", () => {
      const onTick = jest.fn();
      datafeed.subscribeBars({ ticker: "BTCUSDT" }, "60", onTick, "g1");
      datafeed.subscribeBars({ ticker: "ETHUSDT" }, "60", onTick, "g2");

      datafeed.destroy();

      const ws1 = (global.WebSocket as jest.Mock).mock.results[0].value;
      const ws2 = (global.WebSocket as jest.Mock).mock.results[1].value;
      expect(ws1.close).toHaveBeenCalled();
      expect(ws2.close).toHaveBeenCalled();
    });
  });
});
