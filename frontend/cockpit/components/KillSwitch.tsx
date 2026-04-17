"use client";

import { useState } from "react";
import { engine } from "@/lib/api";

export default function KillSwitch() {
  const [isKilled, setIsKilled] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleToggle = async () => {
    setLoading(true);
    const result = await engine.toggleKillSwitch();
    if (result) {
      setIsKilled(result.kill_switch);
    }
    setLoading(false);
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`px-4 py-2 rounded-lg text-sm font-bold uppercase tracking-wider transition-all ${
        isKilled ? "pulse-red" : ""
      }`}
      style={{
        background: isKilled ? "var(--neon-red)" : "transparent",
        color: isKilled ? "#fff" : "var(--neon-red)",
        border: `2px solid var(--neon-red)`,
        cursor: loading ? "wait" : "pointer",
        fontFamily: "Space Grotesk",
      }}
    >
      {loading ? "..." : isKilled ? "KILLED" : "KILL SWITCH"}
    </button>
  );
}
