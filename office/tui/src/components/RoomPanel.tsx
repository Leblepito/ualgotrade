/**
 * office/tui/src/components/RoomPanel.tsx
 * Single room display with agents listed inside.
 */

import React from "react";
import { Box, Text } from "ink";
import type { Agent, Room } from "../../../supervisor/types.js";
import { AgentBadge } from "./AgentBadge.js";

interface Props {
  room: Room;
  agents: Agent[];
}

const STATUS_DOT_COLOR: Record<string, string> = {
  active: "green",
  empty: "gray",
  archived: "gray",
};

const STATUS_DOT = "\u25CF";

export function RoomPanel({ room, agents }: Props) {
  const dotColor = STATUS_DOT_COLOR[room.status] ?? "gray";
  const roomAgents = agents.filter((a) =>
    room.assignedAgents.includes(a.id),
  );

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={room.status === "active" ? "green" : "gray"}
      paddingX={1}
      width={42}
      minHeight={5}
    >
      <Box gap={1}>
        <Text color={dotColor}>{STATUS_DOT}</Text>
        <Text bold color="white">
          {room.name}
        </Text>
        <Text color="gray">({room.domain})</Text>
      </Box>

      {roomAgents.length === 0 ? (
        <Text color="gray" italic>
          No agents assigned
        </Text>
      ) : (
        roomAgents.map((agent) => (
          <AgentBadge key={agent.id} agent={agent} />
        ))
      )}
    </Box>
  );
}
