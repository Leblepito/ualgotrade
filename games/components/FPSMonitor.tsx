"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Lightweight FPS monitor for Phaser games.
 * Shows only in development or when ?fps=1 query param is present.
 */
export default function FPSMonitor() {
  const [fps, setFps] = useState(0);
  const [visible, setVisible] = useState(false);
  const frameRef = useRef(0);
  const lastRef = useRef(performance.now());
  const countRef = useRef(0);

  useEffect(() => {
    const show = process.env.NODE_ENV === "development" ||
      (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("fps"));
    setVisible(show);
    if (!show) return;

    const tick = () => {
      countRef.current++;
      const now = performance.now();
      if (now - lastRef.current >= 1000) {
        setFps(countRef.current);
        countRef.current = 0;
        lastRef.current = now;
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, []);

  if (!visible) return null;

  const color = fps >= 55 ? "text-emerald-400" : fps >= 30 ? "text-yellow-400" : "text-rose-400";

  return (
    <div className="fixed top-2 left-2 z-[200] px-2 py-1 rounded bg-black/60 backdrop-blur-sm border border-white/10">
      <span className={`text-xs font-mono font-bold tabular-nums ${color}`}>{fps} FPS</span>
    </div>
  );
}
