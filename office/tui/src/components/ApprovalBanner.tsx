/**
 * office/tui/src/components/ApprovalBanner.tsx
 * Shows pending actions that require human approval.
 */

import React from "react";
import { Box, Text, useInput } from "ink";
import type { PendingAction, ClientMessage } from "../../../supervisor/types.js";

interface Props {
  pending: PendingAction[];
  send: (msg: ClientMessage) => void;
}

export function ApprovalBanner({ pending, send }: Props) {
  const current = pending[0];

  useInput((input) => {
    if (!current) return;
    if (input.toLowerCase() === "y") {
      // Approve: send a status refresh (supervisor handles approval via its own protocol)
      send({ kind: "status" });
    }
    if (input.toLowerCase() === "n") {
      send({ kind: "status" });
    }
  });

  if (!current) return null;

  const description = `${current.type}: ${JSON.stringify(current.payload)}`;

  return (
    <Box
      borderStyle="single"
      borderColor="yellow"
      paddingX={1}
      width="100%"
    >
      <Box flexDirection="column">
        <Text color="yellow" bold>
          Pending Approval ({pending.length})
        </Text>
        <Text color="white">
          {description.length > 70
            ? description.slice(0, 69) + "\u2026"
            : description}
        </Text>
        <Text>
          <Text color="green" bold>[Y]</Text> Approve{"  "}
          <Text color="red" bold>[N]</Text> Reject
        </Text>
      </Box>
    </Box>
  );
}
