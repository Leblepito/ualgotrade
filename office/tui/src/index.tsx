/**
 * office/tui/src/index.tsx
 * Entry point for the u2Algo Virtual Office TUI Dashboard.
 * Connects to the supervisor WebSocket at ws://localhost:3334 via ink.
 */

import React from "react";
import { render } from "ink";
import { App } from "./App.js";

try {
  const { waitUntilExit } = render(<App />);
  await waitUntilExit();
} catch (err) {
  console.error("Failed to start TUI:", err);
  process.exit(1);
}
