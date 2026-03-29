"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Screen reader live region — announces game state changes.
 * Usage: <ScreenReaderAnnounce message={`Score: ${score}`} />
 * Updates trigger aria-live="polite" announcement.
 */
interface Props {
  message: string;
  assertive?: boolean;
}

export default function ScreenReaderAnnounce({ message, assertive = false }: Props) {
  const [announced, setAnnounced] = useState("");
  const prevRef = useRef(message);

  useEffect(() => {
    if (message !== prevRef.current) {
      setAnnounced(message);
      prevRef.current = message;
    }
  }, [message]);

  return (
    <div
      role="status"
      aria-live={assertive ? "assertive" : "polite"}
      aria-atomic="true"
      className="sr-only"
    >
      {announced}
    </div>
  );
}
