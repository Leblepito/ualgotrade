"use client";

import { useEffect, useState, useCallback } from "react";

const COINS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"];
const COIN_LABELS = ["BTC", "ETH", "SOL", "BNB", "XRP"];

interface CorrelationResult {
  matrix: number[][];
  coins: string[];
  loading: boolean;
  error: string | null;
  lastUpdate: number | null;
}

/** Fetch Binance klines (1h, last 168 candles = 7 days) */
async function fetchKlines(symbol: string): Promise<number[]> {
  const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1h&limit=168`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Binance API error: ${res.status}`);
  const data = await res.json();
  // Index 4 = close price
  return data.map((candle: string[]) => parseFloat(candle[4]));
}

/** Compute Pearson correlation between two arrays */
function pearson(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;

  let sumA = 0, sumB = 0, sumAB = 0, sumA2 = 0, sumB2 = 0;
  for (let i = 0; i < n; i++) {
    sumA += a[i];
    sumB += b[i];
    sumAB += a[i] * b[i];
    sumA2 += a[i] * a[i];
    sumB2 += b[i] * b[i];
  }

  const num = n * sumAB - sumA * sumB;
  const den = Math.sqrt((n * sumA2 - sumA * sumA) * (n * sumB2 - sumB * sumB));
  if (den === 0) return 0;
  return num / den;
}

/** Convert price series to log-returns for proper correlation */
function logReturns(prices: number[]): number[] {
  return prices.slice(1).map((p, i) => Math.log(p / prices[i]));
}

/** Compute full NxN correlation matrix using log-returns */
function computeCorrelationMatrix(priceData: number[][]): number[][] {
  const returns = priceData.map(logReturns);
  const n = returns.length;
  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    matrix[i][i] = 1.0;
    for (let j = i + 1; j < n; j++) {
      const r = pearson(returns[i], returns[j]);
      matrix[i][j] = r;
      matrix[j][i] = r;
    }
  }
  return matrix;
}

export function useCorrelationMatrix(refreshInterval = 60_000): CorrelationResult {
  const [matrix, setMatrix] = useState<number[][]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const allPrices = await Promise.all(COINS.map(fetchKlines));
      const corr = computeCorrelationMatrix(allPrices);
      setMatrix(corr);
      setError(null);
      setLastUpdate(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, refreshInterval);
    return () => clearInterval(interval);
  }, [fetchData, refreshInterval]);

  return { matrix, coins: COIN_LABELS, loading, error, lastUpdate };
}
