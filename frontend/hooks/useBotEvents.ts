"use client";

import { useEffect, useRef, useCallback } from "react";

export type BotEvent = {
  type: string;
  data: Record<string, unknown>;
  timestamp: number;
};

type EventHandler = (event: BotEvent) => void;

const MAX_RECONNECTS = 10;
const BASE_DELAY = 1_000;
const MAX_DELAY = 30_000;

export function useBotEvents(onEvent?: EventHandler) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const onEventRef = useRef(onEvent);
  // eslint-disable-next-line react-hooks/refs
  onEventRef.current = onEvent;
  const connectRef = useRef<() => void>(() => {});
  const reconnectCountRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(() => {
    if (eventSourceRef.current) return;
    if (reconnectCountRef.current >= MAX_RECONNECTS) return;

    const es = new EventSource("/api/bot?action=events");
    eventSourceRef.current = es;

    es.onopen = () => {
      reconnectCountRef.current = 0;
    };

    es.onmessage = (e) => {
      try {
        const event: BotEvent = JSON.parse(e.data);
        onEventRef.current?.(event);
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      es.close();
      eventSourceRef.current = null;

      if (reconnectCountRef.current < MAX_RECONNECTS) {
        reconnectCountRef.current += 1;
        const delay = Math.min(BASE_DELAY * Math.pow(2, reconnectCountRef.current - 1), MAX_DELAY);
        reconnectTimerRef.current = setTimeout(() => connectRef.current(), delay);
      }
    };
  }, []);

  // Keep connectRef in sync so reconnect timer calls the real connect
  // eslint-disable-next-line react-hooks/refs
  connectRef.current = connect;

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [connect]);
}
