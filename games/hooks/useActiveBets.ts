"use client";

import { useCallback, useEffect, useState } from "react";
import { getActivePredictions, getActiveBotBets } from "@/lib/api";
import type { Prediction, BotBet } from "@/lib/types";

export function useActiveBets() {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [botBets, setBotBets] = useState<BotBet[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [predResult, betResult] = await Promise.all([
        getActivePredictions(),
        getActiveBotBets(),
      ]);
      setPredictions(predResult.predictions);
      setBotBets(betResult.bets);
    } catch {
      // Not authenticated
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 15_000); // poll every 15s
    return () => clearInterval(interval);
  }, [refresh]);

  return { predictions, botBets, loading, refresh };
}
