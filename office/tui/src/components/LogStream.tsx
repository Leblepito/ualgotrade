/**
 * office/tui/src/components/LogStream.tsx
 * Displays the last 10 log messages, color-coded by level.
 */

import React from "react";
import { Box, Text } from "ink";
import type { LogEntry } from "../hooks/useOfficeState.js";

interface Props {
  logs: LogEntry[];
}

const LEVEL_COLOR: Record<string, string> = {
  info: "cyan",
  warn: "yellow",
  error: "red",
};

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("en-GB", { hour12: false });
  } catch {
    return "??:??:??";
  }
}

export function LogStream({ logs }: Props) {
  const visible = logs.slice(-10);

  return (
    <Box
      flexDirection="column"
      borderStyle="single"
      borderColor="gray"
      paddingX={1}
      width="100%"
      minHeight={5}
    >
      <Text bold color="gray">
        Logs
      </Text>
      {visible.length === 0 ? (
        <Text color="gray" italic>
          No logs yet
        </Text>
      ) : (
        visible.map((entry, i) => (
          <Text key={i} color={LEVEL_COLOR[entry.level] ?? "white"}>
            <Text color="gray">{formatTime(entry.ts)}</Text> {entry.text}
          </Text>
        ))
      )}
    </Box>
  );
}
