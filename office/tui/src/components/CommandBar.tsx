/**
 * office/tui/src/components/CommandBar.tsx
 * Bottom command input with history and command parsing.
 */

import React, { useState, useCallback } from "react";
import { Box, Text } from "ink";
import TextInput from "ink-text-input";
import type { ClientMessage } from "../../../supervisor/types.js";

interface Props {
  send: (msg: ClientMessage) => void;
}

function parseCommand(raw: string): ClientMessage | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return null;

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0]!.toLowerCase();

  switch (cmd) {
    case "/status":
      return { kind: "status" };

    case "/rooms":
      return { kind: "status" };

    case "/create-room": {
      const name = parts[1];
      const domain = parts[2];
      if (!name || !domain) return null;
      return { kind: "create-room", name, domain };
    }

    case "/assign": {
      const agentId = parts[1];
      const roomId = parts[2];
      if (!agentId || !roomId) return null;
      return { kind: "assign", agentId, roomId };
    }

    case "/talk": {
      const agentId = parts[1];
      const message = parts.slice(2).join(" ");
      if (!agentId || !message) return null;
      return { kind: "talk", agentId, message };
    }

    case "/promote": {
      const agentId = parts[1];
      if (!agentId) return null;
      return { kind: "promote", agentId };
    }

    case "/approve":
    case "/reject":
    case "/deploy":
    case "/history":
      // These map to status refresh for now; supervisor handles internally
      return { kind: "status" };

    default:
      return null;
  }
}

export function CommandBar({ send }: Props) {
  const [value, setValue] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(
    (input: string) => {
      if (!input.trim()) return;

      setHistory((prev) => [...prev.slice(-4), input]);
      setError(null);

      const msg = parseCommand(input);
      if (msg) {
        send(msg);
      } else {
        setError(
          `Unknown command. Try: /status /rooms /create-room /assign /talk /promote /approve /reject`,
        );
      }

      setValue("");
    },
    [send],
  );

  return (
    <Box flexDirection="column" width="100%">
      {/* Command history */}
      {history.length > 0 && (
        <Box paddingX={1}>
          <Text color="gray">
            History: {history.slice(-5).join(" | ")}
          </Text>
        </Box>
      )}

      {/* Error feedback */}
      {error && (
        <Box paddingX={1}>
          <Text color="red">{error}</Text>
        </Box>
      )}

      {/* Input */}
      <Box
        borderStyle="single"
        borderColor="cyan"
        paddingX={1}
        width="100%"
      >
        <Text color="cyan" bold>
          {">"}{" "}
        </Text>
        <TextInput
          value={value}
          onChange={setValue}
          onSubmit={handleSubmit}
          placeholder="Type a command... (/status, /rooms, /create-room <name> <domain>)"
        />
      </Box>
    </Box>
  );
}
