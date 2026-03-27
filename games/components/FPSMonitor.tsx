"use client";

import { useEffect, useRef, useState } from "react";

interface FPSMonitorProps {
  /** Called when FPS drops below threshold — consumers can reduce quality */
  onQualityChange?: (quality: "high" | "medium" | "low") => void;
}

/**
 * Lightweight FPS monitor for Phaser games.
 * Shows only in development or when ?fps=1 query param is present.
 * Fires onQualityChange when sustained low FPS is detected.
 */
export default function FPSMonitor({ onQualityChange }: FPSMonitorProps) {
  const [fps, setFps] = useState(0);
  const [visible, setVisible] = useState(false);
  const [quality, setQuality] = useState<"high" | "medium" | "low">("high");
  const frameRef = useRef(0);
  const lastRef = useRef(performance.now());
  const countRef = useRef(0);
  const lowFrames = useRef(0);

  useEffect(() => {
    const show = process.env.NODE_ENV === "development" ||
      (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("fps"));
    setVisible(show);
    if (!show && !onQualityChange) return;

    const tick = () => {
      countRef.current++;
      const now = performance.now();
      if (now - lastRef.current >= 1000) {
        const currentFps = countRef.current;
        setFps(currentFps);
        countRef.current = 0;
        lastRef.current = now;

        // Adaptive quality: track sustained low FPS
        if (onQualityChange) {
          if (currentFps < 25) {
            lowFrames.current++;
          } else if (currentFps >= 45) {
            lowFrames.current = Math.max(0, lowFrames.current - 1);
          }

          let newQuality: "high" | "medium" | "low";
          if (lowFrames.current >= 5) newQuality = "low";
          else if (lowFrames.current >= 2) newQuality = "medium";
          else newQuality = "high";

          if (newQuality !== quality) {
            setQuality(newQuality);
            onQualityChange(newQuality);
          }
        }
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [onQualityChange, quality]);

  if (!visible) return null;

  const color = fps >= 55 ? "text-emerald-400" : fps >= 30 ? "text-yellow-400" : "text-rose-400";

  return (
    <div className="fixed top-2 left-2 z-[200] px-2 py-1 rounded bg-black/60 backdrop-blur-sm border border-white/10">
      <span className={`text-xs font-mono font-bold tabular-nums ${color}`}>{fps} FPS</span>
      {quality !== "high" && (
        <span className="text-[9px] text-amber-400 ml-1.5">Q:{quality === "medium" ? "MED" : "LOW"}</span>
      )}
    </div>
  );
}
