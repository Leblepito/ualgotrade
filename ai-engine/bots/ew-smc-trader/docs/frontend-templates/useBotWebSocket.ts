/**
 * useBotWebSocket Hook
 * =====================
 * Frontend repo: frontend/src/hooks/useBotWebSocket.ts
 * Real-time sinyal ve trade stream.
 */

import { useEffect, useRef, useState, useCallback } from "react";

const WS_BASE = process.env.NEXT_PUBLIC_BOT_WS_URL || "wss://u2algo-bot.up.railway.app";

type WSChannel = "signals" | "trades";

interface WSMessage {
  type: string;
  data: any;
  timestamp: string;
}

export function useBotWebSocket(channel: WSChannel) {
  const [messages, setMessages] = useState<WSMessage[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout>>();
  const pingRef = useRef<ReturnType<typeof setInterval>>();

  const connect = useCallback(() => {
    const ws = new WebSocket(`${WS_BASE}/ws/${channel}`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      // Heartbeat her 30 saniye
      pingRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send("ping");
      }, 30_000);
    };

    ws.onmessage = (event) => {
      if (event.data === "pong") return;
      try {
        const msg: WSMessage = JSON.parse(event.data);
        setLastMessage(msg);
        setMessages((prev) => [msg, ...prev].slice(0, 100)); // Son 100 mesaj
      } catch {
        // Geçersiz JSON
      }
    };

    ws.onclose = () => {
      setConnected(false);
      if (pingRef.current) clearInterval(pingRef.current);
      // 3 saniye sonra tekrar bağlan
      reconnectRef.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => ws.close();
  }, [channel]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (pingRef.current) clearInterval(pingRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const clearMessages = useCallback(() => setMessages([]), []);

  return { connected, messages, lastMessage, clearMessages };
}
