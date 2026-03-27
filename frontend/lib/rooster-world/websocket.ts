import { useRef, useState, useCallback, useEffect } from "react";
import type { ClientMessage, ServerMessage, PlayerSnapshot } from "./types";

const WS_URL = typeof window !== "undefined"
  ? `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws/game/rooster-world`
  : "";

export function useRoosterWorldSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [players, setPlayers] = useState<Map<string, PlayerSnapshot>>(new Map());
  const [chatMessages, setChatMessages] = useState<Array<{ senderId: string; name: string; text: string; timestamp: number }>>([]);
  const [clientId, setClientId] = useState<string | null>(null);
  const reconnectRef = useRef<NodeJS.Timeout | null>(null);
  const connectRef = useRef<() => void>(undefined);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      if (reconnectRef.current) {
        clearTimeout(reconnectRef.current);
        reconnectRef.current = null;
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as ServerMessage;
        switch (msg.type) {
          case "welcome":
            setClientId(msg.clientId);
            break;

          case "world-state":
            setPlayers(new Map(msg.players.map(p => [p.id, p])));
            break;

          case "player-join":
            setPlayers(prev => {
              const next = new Map(prev);
              next.set(msg.player.id, msg.player);
              return next;
            });
            break;

          case "player-leave":
            setPlayers(prev => {
              const next = new Map(prev);
              next.delete(msg.playerId);
              return next;
            });
            break;

          case "player-move":
            setPlayers(prev => {
              const next = new Map(prev);
              const existing = next.get(msg.playerId);
              if (existing) {
                next.set(msg.playerId, { ...existing, pos: msg.pos, rot: msg.rot, anim: msg.anim as PlayerSnapshot["anim"] });
              }
              return next;
            });
            break;

          case "chat-msg":
            setChatMessages(prev => [...prev.slice(-49), { ...msg, timestamp: Date.now() }]);
            break;
        }
      } catch { /* ignore parse errors */ }
    };

    ws.onclose = () => {
      setConnected(false);
      reconnectRef.current = setTimeout(() => connectRef.current?.(), 3000);
    };

    ws.onerror = () => ws.close();
  }, []);

  useEffect(() => { connectRef.current = connect; }, [connect]);

  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const disconnect = useCallback(() => {
    if (reconnectRef.current) clearTimeout(reconnectRef.current);
    wsRef.current?.close();
    wsRef.current = null;
    setConnected(false);
  }, []);

  useEffect(() => {
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, []);

  return { connect, disconnect, send, connected, players, chatMessages, clientId };
}
