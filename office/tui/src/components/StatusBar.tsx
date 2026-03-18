/**
 * office/tui/src/components/StatusBar.tsx
 * Top bar: title, connection status, uptime, agent count.
 */

import React, { useState, useEffect } from "react";
import { Box, Text } from "ink";
import type { Agent } from "../../../supervisor/types.js";

interface Props {
  connected: boolean;
  agents: Agent[];
  connectedAt: number | null;
}

function formatUptime(ms: number): string {
  const secs = Math.floor(ms / 1000);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function StatusBar({ connected, agents, connectedAt }: Props) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const activeCount = agents.filter(
    (a) => a.status === "working" || a.status === "reviewing" || a.status === "idle",
  ).length;
  const totalCount = agents.length;

  const uptime =
    connected && connectedAt ? formatUptime(now - connectedAt) : "--:--:--";

  return (
    <Box
      borderStyle="single"
      borderColor="cyan"
      paddingX={1}
      justifyContent="space-between"
      width="100%"
    >
      <Text bold color="cyan">
        u2Algo Office
      </Text>

      <Box gap={2}>
        <Text>
          Supervisor:{" "}
          {connected ? (
            <Text color="green" bold>ACTIVE</Text>
          ) : (
            <Text color="red" bold>OFFLINE</Text>
          )}
        </Text>

        <Text>
          Uptime: <Text color="white">{uptime}</Text>
        </Text>

        <Text>
          Agents:{" "}
          <Text color="greenBright">
            {activeCount}/{totalCount}
          </Text>{" "}
          active
        </Text>
      </Box>
    </Box>
  );
}
