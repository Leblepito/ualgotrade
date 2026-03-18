/**
 * office/tui/src/components/RoomGrid.tsx
 * 2-column grid of RoomPanels. Empty/archived rooms are collapsed.
 */

import React from "react";
import { Box } from "ink";
import type { Agent, Room } from "../../../supervisor/types.js";
import { RoomPanel } from "./RoomPanel.js";

interface Props {
  rooms: Room[];
  agents: Agent[];
}

export function RoomGrid({ rooms, agents }: Props) {
  // Show active rooms first, then non-archived with agents
  const visible = rooms.filter(
    (r) => r.status === "active" || r.assignedAgents.length > 0,
  );

  // Pair rooms into rows of 2
  const rows: Room[][] = [];
  for (let i = 0; i < visible.length; i += 2) {
    rows.push(visible.slice(i, i + 2));
  }

  return (
    <Box flexDirection="column" gap={0}>
      {rows.map((row, i) => (
        <Box key={i} gap={1}>
          {row.map((room) => (
            <RoomPanel key={room.id} room={room} agents={agents} />
          ))}
        </Box>
      ))}
    </Box>
  );
}
