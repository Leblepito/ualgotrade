"use client";

import { useEffect, useRef, useCallback, useState } from "react";

export type WSStatus = "connecting" | "connected" | "disconnected" | "reconnecting" | "error";

export interface WSMessage<T = unknown> {
  type: string;
  data: T;
  timestamp: string;
}

interface UseWebSocketOptions {
  /** Auto-connect on mount (default: true) */
  autoConnect?: boolean;
  /** Initial reconnect delay in ms (default: 1000) */
  reconnectDelay?: number;
  /** Maximum reconnect delay in ms (default: 30000) */
  maxReconnectDelay?: number;
  /** Max reconnect attempts before giving up (default: 10) */
  maxReconnects?: number;
  /** Called on every incoming message */
  onMessage?: (msg: WSMessage) => void;
  /** Called when connection is established */
  onOpen?: () => void;
  /** Called when connection is lost */
  onClose?: () => void;
}

/** Calculate exponential backoff delay: baseDelay * 2^(attempt-1), capped at maxDelay. */
function getBackoffDelay(attempt: number, baseDelay: number, maxDelay: number): number {
  const delay = baseDelay * Math.pow(2, attempt - 1);
  return Math.min(delay, maxDelay);
}

// In production, only connect if NEXT_PUBLIC_WS_URL is explicitly configured.
// Falling back to window.location.host would point to the frontend service, which
// does not host the WebSocket endpoint — this causes browser connection errors.
// In development, fall back to localhost so devs don't need to configure anything
// for local runs (they still see a warn if they forget to set NEXT_PUBLIC_WS_URL).
const _isLocalDev =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

const WS_BASE =
  typeof window !== "undefined"
    ? (process.env.NEXT_PUBLIC_WS_URL ||
        (_isLocalDev
          ? (window.location.protocol === "https:" ? "wss://" : "ws://") +
              (process.env.NEXT_PUBLIC_API_HOST || window.location.host)
          : ""))
    : "";

if (typeof window !== "undefined" && !process.env.NEXT_PUBLIC_WS_URL) {
  if (_isLocalDev) {
    // Dev-only hint — removed in production builds by removeConsole
    console.warn(
      "[useWebSocket] NEXT_PUBLIC_WS_URL not set — using auto-detected URL: " + WS_BASE + "\n" +
        "On Railway: set NEXT_PUBLIC_WS_URL=wss://<ai-engine-public-url> in Railway environment variables.\n" +
        "Example: NEXT_PUBLIC_WS_URL=wss://ai-engine-xxxx.up.railway.app"
    );
  } else {
    // Production without NEXT_PUBLIC_WS_URL — WS disabled, no connection attempt
    console.warn(
      "[useWebSocket] NEXT_PUBLIC_WS_URL is not set — Swarm WebSocket disabled.\n" +
        "To enable real-time signals, set NEXT_PUBLIC_WS_URL=wss://<ai-engine-public-url>\n" +
        "in Railway environment variables for the frontend service."
    );
  }
}

/**
 * React hook for a persistent WebSocket connection to the Swarm Hub.
 *
 * Usage:
 * ```tsx
 * const { status, lastMessage, send } = useWebSocket({
 *   onMessage(msg) {
 *     if (msg.type === "swarm:status") setSwarmStatus(msg.data);
 *   },
 * });
 * ```
 */
export function useWebSocket(options: UseWebSocketOptions = {}) {
  const {
    autoConnect = true,
    reconnectDelay = 1000,
    maxReconnectDelay = 30000,
    maxReconnects = 10,
    onMessage,
    onOpen,
    onClose,
  } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectCountRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Whether disconnect() was called intentionally (skip auto-reconnect). */
  const intentionalCloseRef = useRef(false);
  const connectRef = useRef<() => void>(() => {});
  const [status, setStatus] = useState<WSStatus>("disconnected");
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);

  // Store latest callbacks in refs so we don't re-connect on every render
  const onMessageRef = useRef(onMessage);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onMessageRef.current = onMessage;
    onOpenRef.current = onOpen;
    onCloseRef.current = onClose;
  }, [onMessage, onOpen, onClose]);

  // Keep stable refs for reconnect config so connect() doesn't change identity
  const reconnectDelayRef = useRef(reconnectDelay);
  const maxReconnectDelayRef = useRef(maxReconnectDelay);
  const maxReconnectsRef = useRef(maxReconnects);
  useEffect(() => {
    reconnectDelayRef.current = reconnectDelay;
    maxReconnectDelayRef.current = maxReconnectDelay;
    maxReconnectsRef.current = maxReconnects;
  }, [reconnectDelay, maxReconnectDelay, maxReconnects]);

  const connect = useCallback(() => {
    // Prevent duplicate connections
    if (
      wsRef.current?.readyState === WebSocket.OPEN ||
      wsRef.current?.readyState === WebSocket.CONNECTING
    ) {
      return;
    }
    if (!WS_BASE) return;

    intentionalCloseRef.current = false;
    const isReconnect = reconnectCountRef.current > 0;
    setStatus(isReconnect ? "reconnecting" : "connecting");

    const ws = new WebSocket(`${WS_BASE}/ws/swarm`);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus("connected");
      // Reset backoff counter on successful connection
      reconnectCountRef.current = 0;
      onOpenRef.current?.();
    };

    ws.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data);
        setLastMessage(msg);
        onMessageRef.current?.(msg);
      } catch {
        // Non-JSON message — ignore
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      onCloseRef.current?.();

      // Skip auto-reconnect if disconnect() was called intentionally
      if (intentionalCloseRef.current) {
        setStatus("disconnected");
        return;
      }

      // Auto-reconnect with exponential backoff
      if (reconnectCountRef.current < maxReconnectsRef.current) {
        reconnectCountRef.current += 1;
        const delay = getBackoffDelay(
          reconnectCountRef.current,
          reconnectDelayRef.current,
          maxReconnectDelayRef.current,
        );
        setStatus("reconnecting");
        reconnectTimerRef.current = setTimeout(() => connectRef.current(), delay);
      } else {
        // Exhausted all retries
        setStatus("disconnected");
      }
    };

    ws.onerror = () => {
      setStatus("error");
      ws.close();
    };
  }, []);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  const disconnect = useCallback(() => {
    intentionalCloseRef.current = true;
    clearTimeout(reconnectTimerRef.current);
    reconnectCountRef.current = 0;
    wsRef.current?.close();
    wsRef.current = null;
    setStatus("disconnected");
  }, []);

  /** Force a fresh reconnect: reset counters and connect immediately. */
  const reconnect = useCallback(() => {
    clearTimeout(reconnectTimerRef.current);
    intentionalCloseRef.current = false;
    reconnectCountRef.current = 0;
    wsRef.current?.close();
    wsRef.current = null;
    connect();
  }, [connect]);

  const send = useCallback((data: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) connectRef.current();
    return () => {
      intentionalCloseRef.current = true; // prevent reconnect on unmount
      clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [autoConnect]);

  // Handle browser online/offline events to trigger reconnection
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      // Browser came back online — reconnect if we're not already connected
      intentionalCloseRef.current = false;
      if (
        wsRef.current?.readyState !== WebSocket.OPEN &&
        wsRef.current?.readyState !== WebSocket.CONNECTING
      ) {
        clearTimeout(reconnectTimerRef.current);
        reconnectCountRef.current = 0; // reset backoff since network is fresh
        connectRef.current();
      }
    };

    const handleOffline = () => {
      // Browser went offline — close socket cleanly, pause reconnection
      intentionalCloseRef.current = true;
      clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setStatus("disconnected");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return { status, lastMessage, send, connect, disconnect, reconnect };
}
