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
const BASE_RECONNECT_DELAY = 1000;
const MAX_RECONNECT_DELAY = 30000;
/** If no message arrives for this long, data is considered stale. */
const STALE_THRESHOLD_MS = 15_000;

function getBackoffDelay(attempt: number): number {
  const delay = BASE_RECONNECT_DELAY * Math.pow(2, attempt);
  return Math.min(delay, MAX_RECONNECT_DELAY);
}

/**
 * Hook that connects to Binance public WebSocket for real-time mini ticker data.
 * Uses the combined stream endpoint to subscribe to multiple symbols at once.
 * Includes exponential backoff, stale data detection, and browser online/offline handling.
 */
export function useBinanceStream(symbols: string[]) {
  const [tickers, setTickers] = useState<Record<string, TickerData>>({});
  const [status, setStatus] = useState<BinanceWSStatus>("disconnected");
  const [isStale, setIsStale] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectCountRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const staleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const symbolsRef = useRef(symbols);
  const lastMessageRef = useRef<number>(0);
  const connectRef = useRef<() => void>(() => {});

  // Keep symbols ref in sync
  useEffect(() => {
    symbolsRef.current = symbols;
  }, [symbols]);

  const resetStaleTimer = useCallback(() => {
    lastMessageRef.current = Date.now();
    setIsStale(false);
    if (staleTimerRef.current) clearTimeout(staleTimerRef.current);
    staleTimerRef.current = setTimeout(() => {
      setIsStale(true);
    }, STALE_THRESHOLD_MS);
  }, []);

  const cleanup = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (staleTimerRef.current) {
      clearTimeout(staleTimerRef.current);
      staleTimerRef.current = null;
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
      resetStaleTimer();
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
        resetStaleTimer();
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

      // Mark data as stale on disconnect
      setIsStale(true);
      if (staleTimerRef.current) {
        clearTimeout(staleTimerRef.current);
        staleTimerRef.current = null;
      }

      // Auto-reconnect with true exponential backoff
      if (reconnectCountRef.current < MAX_RECONNECTS) {
        const delay = getBackoffDelay(reconnectCountRef.current);
        reconnectCountRef.current += 1;
        reconnectTimerRef.current = setTimeout(() => connectRef.current(), delay);
      }
    };
  }, [cleanup, resetStaleTimer]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  // Reconnect on browser online event
  useEffect(() => {
    const handleOnline = () => {
      if (symbolsRef.current.length > 0 && !wsRef.current) {
        reconnectCountRef.current = 0;
        connectRef.current();
      }
    };

    const handleOffline = () => {
      setIsStale(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Connect/reconnect when symbols change
  useEffect(() => {
    if (symbols.length === 0) {
      cleanup();
      // Defer status update to avoid synchronous setState in effect body
      const t = setTimeout(() => setStatus("disconnected"), 0);
      return () => clearTimeout(t);
    }
    connectRef.current();
    return cleanup;
  }, [symbols.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const [lastMessage, setLastMessage] = useState(0);

  // Sync lastMessageRef to state for safe render access
  useEffect(() => {
    const interval = setInterval(() => {
      if (lastMessageRef.current !== lastMessage) {
        setLastMessage(lastMessageRef.current);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lastMessage]);

  return { tickers, status, isStale, lastMessage };
}
