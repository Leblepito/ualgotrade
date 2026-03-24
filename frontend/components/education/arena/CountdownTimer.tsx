"use client";

import { useState, useEffect } from "react";

interface CountdownTimerProps {
  endTime: number; // unix timestamp ms
}

function formatTime(ms: number): string {
  if (ms <= 0) return "Ended";
  const totalSec = Math.floor(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
  return `${seconds}s`;
}

export default function CountdownTimer({ endTime }: CountdownTimerProps) {
  // eslint-disable-next-line react-hooks/purity
  const [remaining, setRemaining] = useState(endTime - Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining(endTime - Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  const isUrgent = remaining > 0 && remaining < 5 * 60 * 1000;

  return (
    <span
      className={`text-xs font-mono font-bold px-2 py-1 rounded-lg ${
        remaining <= 0
          ? "bg-white/[0.04] text-slate-500"
          : isUrgent
          ? "bg-[#ff3366]/10 text-[#ff3366] animate-pulse"
          : "bg-white/[0.04] text-slate-300"
      }`}
    >
      {formatTime(remaining)}
    </span>
  );
}
