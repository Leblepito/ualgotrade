"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface KlineCandle {
  /** Unix seconds — compatible with lightweight-charts Time and ChartCore CandleDto. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type KlineWSStatus = "connecting" | "connected" | "disconnected" | "stale" | "error";

// ── Constants ─────────────────────────────────────────────────────────────────

const WS_BASE = "wss://stream.binance.com:9443/ws";
const REST_LIMIT = 500;
const MAX_RECONNECTS = 10;
const BASE_RECONNECT_MS = 1_500;
const MAX_RECONNECT_MS = 30_000;

/** Maps Binance interval string to its duration in milliseconds. */
const INTERVAL_MS: Record<string, number> = {
  "1m":  60_000,
  "3m":  3 * 60_000,
  "5m":  5 * 60_000,
  "15m": 15 * 60_000,
  "30m": 30 * 60_000,
  "1h":  60 * 60_000,
  "2h":  2 * 60 * 60_000,
  "4h":  4 * 60 * 60_000,
  "6h":  6 * 60 * 60_000,
  "8h":  8 * 60 * 60_000,
  "12h": 12 * 60 * 60_000,
  "1d":  24 * 60 * 60_000,
  "3d":  3 * 24 * 60 * 60_000,
  "1w":  7 * 24 * 60 * 60_000,
  "1M":  30 * 24 * 60 * 60_000,
};

function getBackoff(attempt: number): number {
  return Math.min(BASE_RECONNECT_MS * Math.pow(2, attempt), MAX_RECONNECT_MS);
}

/** Stale threshold = 2x interval, capped [30s, 10min]. */
function staleThreshold(interval: string): number {
  const ms = INTERVAL_MS[interval] ?? 60_000;
  return Math.max(30_000, Math.min(ms * 2, 600_000));
}

// ── REST fetch ────────────────────────────────────────────────────────────────

async function fetchHistory(
  symbol: string,
  interval: string,
  signal?: AbortSignal,
): Promise<KlineCandle[]> {
  const url = `/api/binance?action=klines&symbol=${symbol}&interval=${encodeURIComponent(interval)}&limit=${REST_LIMIT}`;
  const res = await fetch(url, { signal, cache: "no-store" });
  if (!res.ok) throw new Error(`Binance klines ${res.status}`);
  const data = (await res.json()) as Array<{
    time?: number;
    openTime?: number;
    open: number | string;
    high: number | string;
    low: number | string;
    close: number | string;
    volume: number | string;
  }>;
  return data.map((c) => ({
    time: c.time ?? Math.floor((c.openTime ?? 0) / 1000),
    open: Number(c.open),
    high: Number(c.high),
    low: Number(c.low),
    close: Number(c.close),
    volume: Number(c.volume),
  }));
}

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Hybrid REST + WebSocket candlestick hook.
 *
 * 1. On mount / symbol+interval change: fetches 500 candles via REST proxy
 *    (`/api/binance?action=klines`).
 * 2. Immediately opens a WebSocket: `{symbol}@kline_{interval}`.
 * 3. Live candle updates are merged into the array in-place (last candle patch
 *    or new candle append).
 * 4. Stale detection: no WS message within 2x the interval duration →
 *    wsStatus = "stale", socket recycled.
 * 5. Exponential backoff reconnect (max 10 attempts, up to 30s).
 * 6. Reconnects on browser `online` event.
 *
 * Returns `{ candles, isLoading, error, wsStatus }`.
 */
export function useBinanceKline(symbol: string, interval: string) {
  const [candles, setCandles] = useState<KlineCandle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<KlineWSStatus>("disconnected");

  const wsRef = useRef<WebSocket | null>(null);
  const retriesRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const staleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Stable ref so ws.onclose can schedule reconnect without capturing stale closure values
  const connectRef = useRef<(sym: string, ivl: string) => void>(() => {});
  // Authoritative candle array, mutated by WS handler without triggering renders mid-message
  const candlesRef = useRef<KlineCandle[]>([]);
  const intervalRef = useRef(interval);
  intervalRef.current = interval;

  // ── stale timer ───────────────────────────────────────────────────────────

  const clearStaleTimer = useCallback(() => {
    if (staleTimerRef.current) {
      clearTimeout(staleTimerRef.current);
      staleTimerRef.current = null;
    }
  }, []);

  const resetStaleTimer = useCallback(() => {
    clearStaleTimer();
    staleTimerRef.current = setTimeout(() => {
      setWsStatus("stale");
      // onclose will fire and schedule reconnect
      wsRef.current?.close();
    }, staleThreshold(intervalRef.current));
  }, [clearStaleTimer]);

  // ── connect ───────────────────────────────────────────────────────────────

  const connect = useCallback(
    (sym: string, ivl: string) => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      clearStaleTimer();

      // Tear down previous socket
      if (wsRef.current) {
        wsRef.current.onopen = null;
        wsRef.current.onclose = null;
        wsRef.current.onmessage = null;
        wsRef.current.onerror = null;
        if (
          wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING
        ) {
          wsRef.current.close();
        }
        wsRef.current = null;
      }

      setWsStatus("connecting");
      const url = `${WS_BASE}/${sym.toLowerCase()}@kline_${ivl}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus("connected");
        retriesRef.current = 0;
        resetStaleTimer();
      };

      ws.onmessage = (event: MessageEvent) => {
        try {
          const msg = JSON.parse(event.data as string) as { k?: Record<string, string> };
          const k = msg.k;
          if (!k) return;

          resetStaleTimer();

          const candle: KlineCandle = {
            time: Math.floor(Number(k.t) / 1000),
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
            volume: parseFloat(k.v),
          };

          const arr = candlesRef.current;
          const last = arr.at(-1);
          let updated: KlineCandle[];

          if (last && last.time === candle.time) {
            // Update in-place: patch last candle
            updated = [...arr.slice(0, -1), candle];
          } else if (!last || candle.time > last.time) {
            // Append new candle
            updated = [...arr, candle];
          } else {
            return; // out-of-order, ignore
          }

          candlesRef.current = updated;
          setCandles(updated);
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => setWsStatus("error");

      ws.onclose = () => {
        clearStaleTimer();
        setWsStatus((prev) => (prev === "stale" ? "stale" : "disconnected"));
        wsRef.current = null;

        if (retriesRef.current < MAX_RECONNECTS) {
          const delay = getBackoff(retriesRef.current);
          retriesRef.current += 1;
          reconnectTimerRef.current = setTimeout(
            () => connectRef.current(sym, ivl),
            delay,
          );
        }
      };
    },
    [clearStaleTimer, resetStaleTimer],
  );

  // Keep connectRef up-to-date so ws.onclose timer always calls the latest version
  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  // Re-connect on browser coming back online
  useEffect(() => {
    const handleOnline = () => {
      if (!wsRef.current) {
        retriesRef.current = 0;
        connectRef.current(symbol, interval);
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, interval]);

  // ── main effect ───────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    const abort = new AbortController();

    // Reset on symbol / interval change
    candlesRef.current = [];
    setCandles([]);
    setIsLoading(true);
    setError(null);

    // Tear down old WS cleanly (suppress its reconnect)
    clearStaleTimer();
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onclose = null; // prevent stale reconnect
      wsRef.current.close();
      wsRef.current = null;
    }

    // 1. Fetch historical candles from REST proxy
    fetchHistory(symbol, interval, abort.signal)
      .then((hist) => {
        if (cancelled) return;
        candlesRef.current = hist;
        setCandles(hist);
        setError(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        if ((e as DOMException)?.name === "AbortError") return;
        setError(String(e));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    // 2. Open live WebSocket
    retriesRef.current = 0;
    connect(symbol, interval);

    return () => {
      cancelled = true;
      abort.abort();
      clearStaleTimer();
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, interval]);

  return { candles, isLoading, error, wsStatus };
}
