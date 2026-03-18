/**
 * office/tui/src/hooks/useOfficeState.ts
 * WebSocket hook that connects to the supervisor and keeps TUI state in sync.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import WebSocket from "ws";
import type {
  Agent,
  Room,
  PendingAction,
  ServerMessage,
  ClientMessage,
} from "../../../supervisor/types.js";

export interface LogEntry {
  text: string;
  level: "info" | "warn" | "error";
  ts: string;
}

export interface OfficeState {
  rooms: Room[];
  agents: Agent[];
  pending: PendingAction[];
  connected: boolean;
  logs: LogEntry[];
  send: (msg: ClientMessage) => void;
}

const WS_URL = "ws://localhost:3334";
const RECONNECT_DELAY = 3_000;
const MAX_LOGS = 50;

export function useOfficeState(): OfficeState {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [pending, setPending] = useState<PendingAction[]>([]);
  const [connected, setConnected] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const addLog = useCallback((entry: LogEntry) => {
    setLogs((prev) => [...prev.slice(-(MAX_LOGS - 1)), entry]);
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.on("open", () => {
        setConnected(true);
        addLog({
          text: "Connected to supervisor",
          level: "info",
          ts: new Date().toISOString(),
        });
        // Request initial state
        ws.send(JSON.stringify({ kind: "status" } satisfies ClientMessage));
      });

      ws.on("message", (raw: WebSocket.Data) => {
        try {
          const msg: ServerMessage = JSON.parse(String(raw));
          switch (msg.kind) {
            case "state":
              setAgents(msg.agents);
              setRooms(msg.rooms);
              setPending(msg.pending);
              break;
            case "agent-update":
              setAgents((prev) => {
                const idx = prev.findIndex((a) => a.id === msg.agent.id);
                if (idx === -1) return [...prev, msg.agent];
                const next = [...prev];
                next[idx] = msg.agent;
                return next;
              });
              break;
            case "room-update":
              setRooms((prev) => {
                const idx = prev.findIndex((r) => r.id === msg.room.id);
                if (idx === -1) return [...prev, msg.room];
                const next = [...prev];
                next[idx] = msg.room;
                return next;
              });
              break;
            case "log":
              addLog({
                text: msg.text,
                level: msg.level,
                ts: new Date().toISOString(),
              });
              break;
          }
        } catch {
          // ignore malformed messages
        }
      });

      ws.on("close", () => {
        setConnected(false);
        addLog({
          text: "Disconnected from supervisor",
          level: "warn",
          ts: new Date().toISOString(),
        });
        scheduleReconnect();
      });

      ws.on("error", () => {
        // error will be followed by close event
      });
    } catch {
      scheduleReconnect();
    }
  }, [addLog]);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    reconnectTimer.current = setTimeout(() => {
      addLog({
        text: "Reconnecting to supervisor...",
        level: "info",
        ts: new Date().toISOString(),
      });
      connect();
    }, RECONNECT_DELAY);
  }, [addLog, connect]);

  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.removeAllListeners();
        wsRef.current.close();
      }
    };
  }, [connect]);

  return { rooms, agents, pending, connected, logs, send };
}
