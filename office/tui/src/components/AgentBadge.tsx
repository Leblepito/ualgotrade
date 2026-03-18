/**
 * office/tui/src/components/AgentBadge.tsx
 * Compact agent display: name, type badge, status dot, current task, progress.
 */

import React from "react";
import { Box, Text } from "ink";
import type { Agent } from "../../../supervisor/types.js";

interface Props {
  agent: Agent;
  /** Optional current task description */
  task?: string;
  /** 0-100 progress value or undefined */
  progress?: number;
}

const TYPE_BADGE: Record<string, string> = {
  permanent: "P",
  contract: "C",
  temporary: "T",
};

const STATUS_COLOR: Record<string, string> = {
  working: "green",
  idle: "blue",
  sleeping: "yellow",
  paused: "yellow",
  reviewing: "cyan",
};

const STATUS_DOT = "\u25CF"; // filled circle

function progressBar(pct: number, width = 10): string {
  const filled = Math.round((pct / 100) * width);
  const empty = width - filled;
  return "\u2588".repeat(filled) + "\u2591".repeat(empty);
}

function truncate(str: string, max: number): string {
  return str.length > max ? str.slice(0, max - 1) + "\u2026" : str;
}

export function AgentBadge({ agent, task, progress }: Props) {
  const dotColor = STATUS_COLOR[agent.status] ?? "gray";
  const badge = TYPE_BADGE[agent.type] ?? "?";

  return (
    <Box gap={1}>
      <Text color={dotColor}>{STATUS_DOT}</Text>
      <Text bold>{truncate(agent.name, 18)}</Text>
      <Text color="gray">[{badge}]</Text>
      {task && <Text color="white">{truncate(task, 30)}</Text>}
      {progress !== undefined && (
        <Text color="greenBright">
          {progressBar(progress)} {progress}%
        </Text>
      )}
    </Box>
  );
}
