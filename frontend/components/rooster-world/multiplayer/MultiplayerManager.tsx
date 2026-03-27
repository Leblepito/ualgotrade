"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { getMultiplayerClient, type PlayerUpdate } from "@/lib/rooster-world/multiplayer";

interface MultiplayerManagerProps {
  zone: string;
  playerId: string;
  playerPos: [number, number, number];
  playerRot: number;
  playerAnim: string;
  children: (props: {
    otherPlayers: Map<string, PlayerUpdate>;
    chatMessages: ChatMsg[];
    sendChat: (text: string) => void;
    sendWhisper: (targetId: string, text: string) => void;
    sendEmote: (emoteId: string) => void;
    isMock: boolean;
    isConnected: boolean;
  }) => React.ReactNode;
}

export interface ChatMsg {
  senderId: string;
  name: string;
  text: string;
  channel: string;
  timestamp: number;
}

export function MultiplayerManager({
  zone,
  playerId,
  playerPos,
  playerRot,
  playerAnim,
  children,
}: MultiplayerManagerProps) {
  const [otherPlayers, setOtherPlayers] = useState<Map<string, PlayerUpdate>>(new Map());
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isMock, setIsMock] = useState(false);
  const prevZoneRef = useRef(zone);
  const posIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Connect on mount
  useEffect(() => {
    const client = getMultiplayerClient();

    client.onWorldState((players) => {
      const map = new Map<string, PlayerUpdate>();
      for (const p of players) {
        if (p.id !== playerId) map.set(p.id, p);
      }
      setOtherPlayers(map);
    });

    client.onPlayerJoin((player) => {
      if (player.id === playerId) return;
      setOtherPlayers((prev) => {
        const next = new Map(prev);
        next.set(player.id, player);
        return next;
      });
      setChatMessages((prev) => [
        ...prev.slice(-49),
        {
          senderId: "system",
          name: "System",
          text: `${player.name} joined the zone`,
          channel: "system",
          timestamp: Date.now(),
        },
      ]);
    });

    client.onPlayerLeave((pid) => {
      setOtherPlayers((prev) => {
        const next = new Map(prev);
        const leaving = next.get(pid);
        next.delete(pid);
        if (leaving) {
          setChatMessages((p) => [
            ...p.slice(-49),
            {
              senderId: "system",
              name: "System",
              text: `${leaving.name} left the zone`,
              channel: "system",
              timestamp: Date.now(),
            },
          ]);
        }
        return next;
      });
    });

    client.onPlayerMove((pid, pos, rot, anim) => {
      setOtherPlayers((prev) => {
        const existing = prev.get(pid);
        if (!existing) return prev;
        const next = new Map(prev);
        next.set(pid, { ...existing, position: pos, rotation: rot, animation: anim });
        return next;
      });
    });

    client.onChatMessage((msg) => {
      setChatMessages((prev) => [
        ...prev.slice(-49),
        { ...msg, timestamp: Date.now() },
      ]);
    });

    client.onEmote((pid, emoteId) => {
      setOtherPlayers((prev) => {
        const existing = prev.get(pid);
        if (!existing) return prev;
        const next = new Map(prev);
        next.set(pid, {
          ...existing,
          animation: emoteId === "crow" ? "crow" : emoteId === "dance" ? "strut" : "idle",
        });
        return next;
      });
    });

    const wsUrl =
      typeof window !== "undefined"
        ? `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws/game/rooster-world`
        : "ws://localhost:3000/ws/game/rooster-world";

    client.connect({ serverUrl: wsUrl, zone, playerId, token: "" });

    // Poll connection status
    const statusCheck = setInterval(() => {
      setIsConnected(client.isConnected());
      setIsMock(client.isMock());
    }, 1000);

    return () => {
      clearInterval(statusCheck);
      client.disconnect();
    };
  }, [playerId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zone change
  useEffect(() => {
    if (prevZoneRef.current !== zone) {
      const client = getMultiplayerClient();
      client.changeZone(prevZoneRef.current, zone);
      prevZoneRef.current = zone;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOtherPlayers(new Map());
    }
  }, [zone]);

  // Send position at 100ms interval (10Hz)
  useEffect(() => {
    posIntervalRef.current = setInterval(() => {
      const client = getMultiplayerClient();
      client.sendPosition(playerPos, playerRot, playerAnim);
    }, 100);

    return () => {
      if (posIntervalRef.current) clearInterval(posIntervalRef.current);
    };
  }, [playerPos, playerRot, playerAnim]);

  const sendChat = useCallback((text: string) => {
    getMultiplayerClient().sendChat(text);
  }, []);

  const sendWhisper = useCallback((targetId: string, text: string) => {
    getMultiplayerClient().sendWhisper(targetId, text);
  }, []);

  const sendEmote = useCallback((emoteId: string) => {
    getMultiplayerClient().sendEmote(emoteId);
  }, []);

  return (
    <>
      {children({
        otherPlayers,
        chatMessages,
        sendChat,
        sendWhisper,
        sendEmote,
        isMock,
        isConnected,
      })}
    </>
  );
}
