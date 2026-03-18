import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Agent,
  ClientMessage,
  LogEntry,
  OfficeState,
  PendingAction,
  Room,
  ServerMessage,
} from "../types";

const WS_URL = "ws://localhost:3334";
const RECONNECT_MS = 3000;
const MAX_LOGS = 100;

export function useOffice(): OfficeState {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [pending, setPending] = useState<PendingAction[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [connected, setConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>();

  const addLog = useCallback((text: string, level: LogEntry["level"]) => {
    setLogs((prev) => {
      const next = [...prev, { text, level, ts: Date.now() }];
      return next.length > MAX_LOGS ? next.slice(-MAX_LOGS) : next;
    });
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      addLog("Connected to supervisor", "info");
      ws.send(JSON.stringify({ kind: "status" }));
    };

    ws.onmessage = (ev) => {
      try {
        const msg: ServerMessage = JSON.parse(ev.data);
        switch (msg.kind) {
          case "state":
            setAgents(msg.agents);
            setRooms(msg.rooms);
            setPending(msg.pending);
            break;

          case "agent-update":
            setAgents((prev) =>
              prev.some((a) => a.id === msg.agent.id)
                ? prev.map((a) => (a.id === msg.agent.id ? msg.agent : a))
                : [...prev, msg.agent],
            );
            break;

          case "room-update":
            setRooms((prev) =>
              prev.some((r) => r.id === msg.room.id)
                ? prev.map((r) => (r.id === msg.room.id ? msg.room : r))
                : [...prev, msg.room],
            );
            break;

          case "log":
            addLog(msg.text, msg.level);
            break;
        }
      } catch {
        /* ignore malformed messages */
      }
    };

    ws.onclose = () => {
      setConnected(false);
      addLog("Disconnected — reconnecting...", "warn");
      reconnectTimer.current = setTimeout(connect, RECONNECT_MS);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [addLog]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  return { rooms, agents, pending, logs, connected, send };
}
