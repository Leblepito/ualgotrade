"use client";

import { useEffect, useRef, useCallback } from "react";

export type BotEvent = {
  type: string;
  data: Record<string, unknown>;
  timestamp: number;
};

type EventHandler = (event: BotEvent) => void;

export function useBotEvents(onEvent?: EventHandler) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const onEventRef = useRef(onEvent);
  // eslint-disable-next-line react-hooks/refs
  onEventRef.current = onEvent;
  const connectRef = useRef<() => void>(() => {});

  const connect = useCallback(() => {
    if (eventSourceRef.current) return;

    const es = new EventSource("/api/bot/events");
    eventSourceRef.current = es;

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
      // Reconnect after 5s
      setTimeout(() => connectRef.current(), 5000);
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [connect]);
}
