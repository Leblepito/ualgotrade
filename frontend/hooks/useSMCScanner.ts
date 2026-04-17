"use client";
import { useState, useCallback } from "react";

interface SMCSignal {
  direction: string;
  entry_price: number;
  sl_price: number;
  tp1_price: number;
  tp2_price: number;
  risk_reward_1: number;
  risk_reward_2: number;
  confluence_score: number;
  reasons: string[];
  in_ote: boolean;
  in_ob: boolean;
  ob_near_swing: boolean;
  ob_at_eq: boolean;
  has_sfp: boolean;
  zone: string;
  timestamp: string;
}

interface SMCScanResult {
  trend: string;
  last_break: { break_type: string; direction: string; price: number } | null;
  active_fvgs: Record<string, unknown>[];
  active_order_blocks: Record<string, unknown>[];
  breaker_blocks: Record<string, unknown>[];
  sfp_signals: Record<string, unknown>[];
  range: { range_high: number; range_low: number; eq: number; is_premium: boolean; is_discount: boolean };
  ote: { top: number; bottom: number; fib_ext_1618: number } | null;
  stats: Record<string, number>;
}

export function useSMCScanner() {
  const [scan, setScan] = useState<SMCScanResult | null>(null);
  const [signals, setSignals] = useState<SMCSignal[]>([]);
  const [confluence, setConfluence] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scanSymbol = useCallback(async (symbol: string, tf: string) => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(
        `/api/smc-scanner?action=scan&symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(tf)}`,
      );
      if (!r.ok) throw new Error(`${r.status}`);
      const d = await r.json();
      setScan(d);
      return d;
    } catch (e) {
      setError(String(e));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const getSignals = useCallback(
    async (symbol: string, htf = "1h", mtf = "15m", entry = "5m", minConf = 50) => {
      setLoading(true);
      setError(null);
      try {
        const r = await fetch(
          `/api/smc-scanner?action=signals&symbol=${encodeURIComponent(symbol)}&htf=${htf}&mtf=${mtf}&entry_tf=${entry}&min_confluence=${minConf}`,
        );
        if (!r.ok) throw new Error(`${r.status}`);
        const d = await r.json();
        setSignals(d.signals || []);
        return d;
      } catch (e) {
        setError(String(e));
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const getConfluence = useCallback(async (symbol: string, tf: string) => {
    try {
      const r = await fetch(
        `/api/smc-scanner?action=confluence&symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(tf)}`,
      );
      const d = await r.json();
      setConfluence(d.confluence_score);
      return d;
    } catch {
      return null;
    }
  }, []);

  return { scan, signals, confluence, loading, error, scanSymbol, getSignals, getConfluence };
}
