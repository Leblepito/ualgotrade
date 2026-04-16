"use client";
import { useState, useCallback, useEffect } from "react";
import type { Drawing } from "@/lib/drawings";

function storageKey(symbol: string, tf: string) {
  return `u2algo-drawings-${symbol}-${tf}`;
}

export function useDrawingPersist(symbol: string, timeframe: string) {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [history, setHistory] = useState<Drawing[][]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey(symbol, timeframe));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- initialising from localStorage on mount
      if (saved) setDrawings(JSON.parse(saved));
      else setDrawings([]);
    } catch {
      setDrawings([]);
    }
    setHistory([]);
  }, [symbol, timeframe]);

  const save = useCallback(
    (d: Drawing[]) => {
      setDrawings(d);
      try {
        localStorage.setItem(storageKey(symbol, timeframe), JSON.stringify(d));
      } catch {
        // storage full or unavailable
      }
    },
    [symbol, timeframe]
  );

  const addDrawing = useCallback(
    (d: Drawing) => {
      setHistory((h) => [...h, drawings]);
      save([...drawings, d]);
    },
    [drawings, save]
  );

  const removeDrawing = useCallback(
    (index: number) => {
      setHistory((h) => [...h, drawings]);
      save(drawings.filter((_, i) => i !== index));
    },
    [drawings, save]
  );

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    save(prev);
  }, [history, save]);

  const clearAll = useCallback(() => {
    setHistory((h) => [...h, drawings]);
    save([]);
  }, [drawings, save]);

  return { drawings, addDrawing, removeDrawing, undo, clearAll, canUndo: history.length > 0 };
}
