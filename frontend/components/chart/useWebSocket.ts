"use client";
import { useEffect, useRef, useCallback, useState } from "react";

export interface KlineUpdate {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isClosed: boolean;
}

export function useKlineWebSocket(
  symbol: string,
  interval: string,
  onUpdate: (kline: KlineUpdate) => void
) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const retriesRef = useRef(0);
  const reconnectTimer = useRef<number>(0);
  const connectRef = useRef<() => void>(() => {});
  const maxRetries = 3;
  const onUpdateRef = useRef(onUpdate);
  // eslint-disable-next-line react-hooks/refs -- sync ref with latest callback for use inside ws handler
  onUpdateRef.current = onUpdate;

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    const url = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@kline_${interval}`;
    const ws = new WebSocket(url);

    ws.onopen = () => {
      setConnected(true);
      retriesRef.current = 0;
    };
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.k) {
          onUpdateRef.current({
            time: Math.floor(data.k.t / 1000),
            open: parseFloat(data.k.o),
            high: parseFloat(data.k.h),
            low: parseFloat(data.k.l),
            close: parseFloat(data.k.c),
            volume: parseFloat(data.k.v),
            isClosed: data.k.x,
          });
        }
      } catch {
        // ignore parse errors
      }
    };
    ws.onclose = () => {
      setConnected(false);
      if (retriesRef.current < maxRetries) {
        const delay = Math.pow(3, retriesRef.current) * 1000;
        retriesRef.current++;
        reconnectTimer.current = window.setTimeout(() => connectRef.current(), delay);
      }
    };
    ws.onerror = () => ws.close();
    wsRef.current = ws;
  }, [symbol, interval]);

  // eslint-disable-next-line react-hooks/refs -- sync ref with latest connect for use inside ws reconnect timer
  connectRef.current = connect;

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  const reconnect = useCallback(() => {
    retriesRef.current = 0;
    wsRef.current?.close();
    wsRef.current = null;
    connect();
  }, [connect]);

  return { connected, reconnect };
}
