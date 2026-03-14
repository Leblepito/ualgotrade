"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface KlineData {
  symbol: string;
  interval: string;
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: number;
  isClosed: boolean;
}

const BINANCE_WS_BASE = "wss://stream.binance.com:9443/stream?streams=";
const MAX_RECONNECTS = 10;
const BASE_RECONNECT_DELAY = 3000;

/**
 * Hook for real-time Binance kline (candlestick) WebSocket stream.
 * Subscribes to kline streams for each symbol+interval pair.
 */
export function useBinanceKline(
  pairs: Array<{ symbol: string; interval: string }>,
) {
  const [klines, setKlines] = useState<Record<string, KlineData>>({});
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectCountRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pairsRef = useRef(pairs);
  pairsRef.current = pairs;

  const cleanup = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onclose = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    if (pairsRef.current.length === 0) return;

    cleanup();

    const streams = pairsRef.current
      .map((p) => `${p.symbol.toLowerCase()}@kline_${p.interval}`)
      .join("/");

    const ws = new WebSocket(`${BINANCE_WS_BASE}${streams}`);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectCountRef.current = 0;
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        const k = msg.data?.k;
        if (!k) return;

        const kline: KlineData = {
          symbol: k.s,
          interval: k.i,
          openTime: k.t,
          open: parseFloat(k.o),
          high: parseFloat(k.h),
          low: parseFloat(k.l),
          close: parseFloat(k.c),
          volume: parseFloat(k.v),
          closeTime: k.T,
          isClosed: k.x,
        };

        const key = `${kline.symbol}_${kline.interval}`;
        setKlines((prev) => ({ ...prev, [key]: kline }));
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      if (reconnectCountRef.current < MAX_RECONNECTS) {
        const delay = BASE_RECONNECT_DELAY * Math.min(reconnectCountRef.current + 1, 5);
        reconnectCountRef.current += 1;
        // eslint-disable-next-line react-hooks/immutability
        reconnectTimerRef.current = setTimeout(connect, delay);
      }
    };

    ws.onerror = () => { /* onclose will fire next */ };
  }, [cleanup]);

  const pairsKey = pairs.map((p) => `${p.symbol}_${p.interval}`).join(",");

  useEffect(() => {
    if (pairs.length === 0) {
      cleanup();
      return;
    }
    connect();
    return cleanup;
  }, [pairsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return { klines };
}
