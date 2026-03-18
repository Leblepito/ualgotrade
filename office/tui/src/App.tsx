/**
 * office/tui/src/App.tsx
 * Main TUI application layout.
 */

import React, { useState, useEffect } from "react";
import { Box } from "ink";
import { useOfficeState } from "./hooks/useOfficeState.js";
import { StatusBar } from "./components/StatusBar.js";
import { RoomGrid } from "./components/RoomGrid.js";
import { ApprovalBanner } from "./components/ApprovalBanner.js";
import { CommandBar } from "./components/CommandBar.js";
import { LogStream } from "./components/LogStream.js";

export function App() {
  const { rooms, agents, pending, connected, logs, send } = useOfficeState();
  const [connectedAt, setConnectedAt] = useState<number | null>(null);

  useEffect(() => {
    if (connected && !connectedAt) {
      setConnectedAt(Date.now());
    }
    if (!connected) {
      setConnectedAt(null);
    }
  }, [connected, connectedAt]);

  return (
    <Box flexDirection="column" width="100%">
      {/* Top bar */}
      <StatusBar
        connected={connected}
        agents={agents}
        connectedAt={connectedAt}
      />

      {/* Approval banner (conditionally shown) */}
      {pending.length > 0 && (
        <ApprovalBanner pending={pending} send={send} />
      )}

      {/* Room grid */}
      <RoomGrid rooms={rooms} agents={agents} />

      {/* Log stream */}
      <LogStream logs={logs} />

      {/* Command bar at bottom */}
      <CommandBar send={send} />
    </Box>
  );
}
