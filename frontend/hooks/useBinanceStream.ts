"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface TickerData {
  symbol: string;
  price: number;
  priceChange24h: number;
  priceChangePct24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  lastUpdate: number;
}

export type BinanceWSStatus = "connecting" | "connected" | "disconnected" | "error";

const BINANCE_WS_BASE = "wss://stream.binance.com:9443/stream?streams=";
const MAX_RECONNECTS = 10;
const BASE_RECONNECT_DELAY = 3000;

/**
 * Hook that connects to Binance public WebSocket for real-time mini ticker data.
 * Uses the combined stream endpoint to subscribe to multiple symbols at once.
 */
export function useBinanceStream(symbols: string[]) {
  const [tickers, setTickers] = useState<Record<string, TickerData>>({});
  const [status, setStatus] = useState<BinanceWSStatus>("disconnected");
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectCountRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const symbolsRef = useRef(symbols);

  // Keep symbols ref in sync
  symbolsRef.current = symbols;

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
    if (symbolsRef.current.length === 0) return;

    cleanup();
    setStatus("connecting");

    // Build combined stream URL: btcusdt@miniTicker/ethusdt@miniTicker/...
    const streams = symbolsRef.current
      .map((s) => `${s.toLowerCase()}@miniTicker`)
      .join("/");

    const ws = new WebSocket(`${BINANCE_WS_BASE}${streams}`);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus("connected");
      reconnectCountRef.current = 0;
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        // Combined stream format: { stream: "btcusdt@miniTicker", data: {...} }
        const d = msg.data;
        if (!d || !d.s) return;

        const ticker: TickerData = {
          symbol: d.s,
          price: parseFloat(d.c),           // close price (current)
          priceChange24h: parseFloat(d.c) - parseFloat(d.o), // close - open
          priceChangePct24h: ((parseFloat(d.c) - parseFloat(d.o)) / parseFloat(d.o)) * 100,
          high24h: parseFloat(d.h),
          low24h: parseFloat(d.l),
          volume24h: parseFloat(d.v),        // base asset volume
          lastUpdate: d.E,                   // event time
        };

        setTickers((prev) => ({ ...prev, [ticker.symbol]: ticker }));
      } catch {
        // ignore malformed messages
      }
    };

    ws.onerror = () => {
      setStatus("error");
    };

    ws.onclose = () => {
      setStatus("disconnected");
      wsRef.current = null;

      // Auto-reconnect with exponential backoff
      if (reconnectCountRef.current < MAX_RECONNECTS) {
        const delay = BASE_RECONNECT_DELAY * Math.min(reconnectCountRef.current + 1, 5);
        reconnectCountRef.current += 1;
        // eslint-disable-next-line react-hooks/immutability
        reconnectTimerRef.current = setTimeout(connect, delay);
      }
    };
  }, [cleanup]);

  // Connect/reconnect when symbols change
  useEffect(() => {
    if (symbols.length === 0) {
      cleanup();
      setStatus("disconnected");
      return;
    }
    connect();
    return cleanup;
  }, [symbols.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  return { tickers, status };
}
