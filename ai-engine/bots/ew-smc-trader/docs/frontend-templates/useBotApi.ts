/**
 * useBotApi Hook
 * ===============
 * Frontend repo: frontend/src/hooks/useBotApi.ts
 * Bot API ile iletişim kuran React hook.
 */

import { useState, useEffect, useCallback } from "react";
import { botApi } from "../services/botApi";

// ─── Bot Status ──────────────────────────────────────

export function useBotStatus(pollInterval = 10_000) {
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await botApi.getBotStatus();
      setStatus(data);
    } catch (err) {
      console.error("Bot status fetch failed", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, pollInterval);
    return () => clearInterval(timer);
  }, [refresh, pollInterval]);

  return { status, loading, refresh };
}

// ─── Performance ─────────────────────────────────────

export function usePerformance(pollInterval = 30_000) {
  const [perf, setPerf] = useState<any>(null);
  const [equity, setEquity] = useState<any[]>([]);

  const refresh = useCallback(async () => {
    try {
      const [perfData, equityData] = await Promise.all([
        botApi.getPerformance(),
        botApi.getEquityCurve(),
      ]);
      setPerf(perfData);
      setEquity(equityData.equity || []);
    } catch (err) {
      console.error("Performance fetch failed", err);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, pollInterval);
    return () => clearInterval(timer);
  }, [refresh, pollInterval]);

  return { perf, equity, refresh };
}

// ─── Trades ──────────────────────────────────────────

export function useTrades(pollInterval = 15_000) {
  const [openTrades, setOpenTrades] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);

  const refresh = useCallback(async () => {
    try {
      const [open, hist, sum] = await Promise.all([
        botApi.getOpenTrades(),
        botApi.getTradeHistory(),
        botApi.getTradeSummary(),
      ]);
      setOpenTrades(open.trades || []);
      setHistory(hist.history || []);
      setSummary(sum);
    } catch (err) {
      console.error("Trades fetch failed", err);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, pollInterval);
    return () => clearInterval(timer);
  }, [refresh, pollInterval]);

  return { openTrades, history, summary, refresh };
}

// ─── Signals ─────────────────────────────────────────

export function useSignals(pollInterval = 15_000) {
  const [signals, setSignals] = useState<any[]>([]);
  const [active, setActive] = useState<any[]>([]);

  const refresh = useCallback(async () => {
    try {
      const [all, act] = await Promise.all([
        botApi.getSignals(),
        botApi.getActiveSignals(),
      ]);
      setSignals(all.signals || []);
      setActive(act.active_signals || []);
    } catch (err) {
      console.error("Signals fetch failed", err);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, pollInterval);
    return () => clearInterval(timer);
  }, [refresh, pollInterval]);

  return { signals, active, refresh };
}
