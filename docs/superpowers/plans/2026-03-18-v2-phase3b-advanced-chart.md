# v2 Phase 3B: Advanced Chart Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add volume histogram, moving averages, RSI, Bollinger Bands, WebSocket live updates, dynamic symbol selector, drawing persistence, and analysis page chart integration to the u2Algo trading platform.

**Architecture:** All indicator calculations done in frontend (kline data already available). New indicators added as separate files in `components/indicators/`. WebSocket via custom hook. Drawing persistence via localStorage. Existing FinancialChart.tsx extended with new series types.

**Tech Stack:** Next.js 16, React 19, lightweight-charts 5.1, Binance WebSocket API, TypeScript

**Spec:** `docs/superpowers/specs/2026-03-18-v2-phase3b-advanced-chart-design.md`

---

## Task 1: Indicator Calculation Functions

**Files:**
- Create: `frontend/components/indicators/volume.ts`
- Create: `frontend/components/indicators/moving-average.ts`
- Create: `frontend/components/indicators/rsi.ts`
- Create: `frontend/components/indicators/bollinger.ts`

- [ ] **Step 1: Create volume mapping**

Create `frontend/components/indicators/volume.ts`:
```typescript
export interface VolumeDataPoint {
  time: number;
  value: number;
  color: string;
}

export function mapVolumeData(
  klines: any[],
  upColor = "rgba(34, 197, 94, 0.5)",
  downColor = "rgba(239, 68, 68, 0.5)"
): VolumeDataPoint[] {
  return klines.map((k) => ({
    time: typeof k.time === "number" ? k.time : Math.floor(new Date(k[0]).getTime() / 1000),
    value: parseFloat(k[5] ?? k.volume ?? 0),
    color: parseFloat(k[4] ?? k.close) >= parseFloat(k[1] ?? k.open) ? upColor : downColor,
  }));
}
```

- [ ] **Step 2: Create moving average calculations**

Create `frontend/components/indicators/moving-average.ts`:
```typescript
export function computeSMA(closes: number[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) { result.push(null); continue; }
    const sum = closes.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
    result.push(sum / period);
  }
  return result;
}

export function computeEMA(closes: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const result: (number | null)[] = [];
  let ema: number | null = null;
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) { result.push(null); continue; }
    if (ema === null) {
      ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
    } else {
      ema = closes[i] * k + ema * (1 - k);
    }
    result.push(ema);
  }
  return result;
}
```

- [ ] **Step 3: Create RSI calculation (Wilder's smoothing)**

Create `frontend/components/indicators/rsi.ts`:
```typescript
export function computeRSI(closes: number[], period: number = 14): (number | null)[] {
  const result: (number | null)[] = [];
  if (closes.length < period + 1) return closes.map(() => null);

  const changes = closes.slice(1).map((c, i) => c - closes[i]);
  let avgGain = 0, avgLoss = 0;

  // Initial SMA for first period
  for (let i = 0; i < period; i++) {
    result.push(null); // First candle has no change
    if (changes[i] > 0) avgGain += changes[i];
    else avgLoss += Math.abs(changes[i]);
  }
  avgGain /= period;
  avgLoss /= period;

  // First RSI value
  const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  result.push(100 - 100 / (1 + rs));

  // Wilder's smoothing for remaining
  for (let i = period; i < changes.length; i++) {
    const gain = changes[i] > 0 ? changes[i] : 0;
    const loss = changes[i] < 0 ? Math.abs(changes[i]) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    result.push(rsi);
  }
  return result;
}
```

- [ ] **Step 4: Create Bollinger Bands calculation**

Create `frontend/components/indicators/bollinger.ts`:
```typescript
import { computeSMA } from "./moving-average";

export interface BollingerResult {
  upper: (number | null)[];
  middle: (number | null)[];
  lower: (number | null)[];
}

export function computeBollingerBands(
  closes: number[], period: number = 20, stdDevMultiplier: number = 2
): BollingerResult {
  const middle = computeSMA(closes, period);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];

  for (let i = 0; i < closes.length; i++) {
    if (middle[i] === null) { upper.push(null); lower.push(null); continue; }
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = middle[i]!;
    const variance = slice.reduce((sum, v) => sum + (v - mean) ** 2, 0) / period;
    const stdDev = Math.sqrt(variance);
    upper.push(mean + stdDevMultiplier * stdDev);
    lower.push(mean - stdDevMultiplier * stdDev);
  }
  return { upper, middle, lower };
}
```

- [ ] **Step 5: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 6: Commit**

```bash
git add frontend/components/indicators/
git commit -m "feat: add indicator calculation functions (volume, SMA, EMA, RSI, Bollinger)"
```

---

## Task 2: WebSocket Hook + Dynamic Symbol Selector

**Files:**
- Create: `frontend/components/chart/useWebSocket.ts`
- Modify: `frontend/components/SymbolSelector.tsx`

- [ ] **Step 1: Create WebSocket hook**

Create `frontend/components/chart/useWebSocket.ts`:
```typescript
"use client";
import { useEffect, useRef, useCallback, useState } from "react";

interface KlineUpdate {
  time: number; open: number; high: number; low: number; close: number;
  volume: number; isClosed: boolean;
}

export function useKlineWebSocket(
  symbol: string, interval: string, onUpdate: (kline: KlineUpdate) => void
) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const retriesRef = useRef(0);
  const maxRetries = 3;

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    const url = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@kline_${interval}`;
    const ws = new WebSocket(url);

    ws.onopen = () => { setConnected(true); retriesRef.current = 0; };
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.k) {
        onUpdate({
          time: Math.floor(data.k.t / 1000),
          open: parseFloat(data.k.o), high: parseFloat(data.k.h),
          low: parseFloat(data.k.l), close: parseFloat(data.k.c),
          volume: parseFloat(data.k.v), isClosed: data.k.x,
        });
      }
    };
    ws.onclose = () => {
      setConnected(false);
      if (retriesRef.current < maxRetries) {
        const delay = Math.pow(3, retriesRef.current) * 1000;
        retriesRef.current++;
        setTimeout(connect, delay);
      }
    };
    ws.onerror = () => ws.close();
    wsRef.current = ws;
  }, [symbol, interval, onUpdate]);

  useEffect(() => {
    connect();
    return () => { wsRef.current?.close(); wsRef.current = null; };
  }, [connect]);

  const reconnect = useCallback(() => { retriesRef.current = 0; connect(); }, [connect]);

  return { connected, reconnect };
}
```

- [ ] **Step 2: Rewrite SymbolSelector with dynamic symbols**

Read `frontend/components/SymbolSelector.tsx` first. Rewrite it:
- Fetch symbols from Binance: `https://fapi.binance.com/fapi/v1/exchangeInfo`
- Filter: `status === "TRADING"` and `quoteAsset === "USDT"`
- UI: shadcn `Popover` with search input
- Favorites: localStorage `u2algo-favorite-symbols`
- Recent: last 10 symbols auto-saved
- Default favorites: BTCUSDT, ETHUSDT, SOLUSDT, BNBUSDT, XRPUSDT
- Keep the same prop interface as existing component

- [ ] **Step 3: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 4: Commit**

```bash
git add frontend/components/chart/ frontend/components/SymbolSelector.tsx
git commit -m "feat: add WebSocket kline hook + dynamic symbol selector with search"
```

---

## Task 3: Integrate Volume + MA + BB into FinancialChart

**Files:**
- Modify: `frontend/components/FinancialChart.tsx`
- Modify: `frontend/types/indicators.ts`
- Modify: `frontend/components/IndicatorPopup.tsx`

- [ ] **Step 1: Add MA and BB indicator configs to types/indicators.ts**

Read `frontend/types/indicators.ts` first. Add new indicator configs using the existing `ParameterDefinition[]` array format:

```typescript
// Moving Average
{ id: "moving-average", name: "Moving Average", category: "overlay",
  parameters: [
    { key: "period", label: "Period", type: "number", default: 20, min: 2, max: 500 },
    { key: "maType", label: "Type", type: "select", options: ["SMA", "EMA"], default: "SMA" },
  ] },

// Bollinger Bands
{ id: "bollinger-bands", name: "Bollinger Bands", category: "overlay",
  parameters: [
    { key: "period", label: "Period", type: "number", default: 20, min: 5, max: 200 },
    { key: "stdDev", label: "Std Dev", type: "number", default: 2, min: 0.5, max: 5, step: 0.5 },
  ] },

// RSI
{ id: "rsi", name: "RSI", category: "oscillator",
  parameters: [
    { key: "period", label: "Period", type: "number", default: 14, min: 2, max: 100 },
  ] },
```

- [ ] **Step 2: Add Volume histogram to FinancialChart**

In `FinancialChart.tsx`, after the candlestick series creation (~line 777), add volume series:

```typescript
import { mapVolumeData } from "@/components/indicators/volume";
import { HistogramSeries } from "lightweight-charts";

// After candlestick series creation:
const volumeSeries = chart.addSeries(HistogramSeries, {
  priceScaleId: "volume",
  priceFormat: { type: "volume" },
});
chart.priceScale("volume").applyOptions({
  scaleMargins: { top: 0.8, bottom: 0 },
});
```

When candles are loaded, also set volume data:
```typescript
volumeSeries.setData(mapVolumeData(candles));
```

- [ ] **Step 3: Add MA/BB overlay rendering**

When active indicators include "moving-average" or "bollinger-bands", compute and add LineSeries:

```typescript
import { computeSMA, computeEMA } from "@/components/indicators/moving-average";
import { computeBollingerBands } from "@/components/indicators/bollinger";
import { LineSeries } from "lightweight-charts";

// For Moving Average:
const closes = candles.map(c => c.close);
const maData = maType === "EMA" ? computeEMA(closes, period) : computeSMA(closes, period);
const maSeries = chart.addSeries(LineSeries, { color: "#f59e0b", lineWidth: 1 });
maSeries.setData(maData.map((v, i) => v !== null ? { time: candles[i].time, value: v } : null).filter(Boolean));

// For Bollinger Bands:
const bb = computeBollingerBands(closes, period, stdDev);
const upperSeries = chart.addSeries(LineSeries, { color: "rgba(239,68,68,0.6)", lineWidth: 1 });
const middleSeries = chart.addSeries(LineSeries, { color: "rgba(255,255,255,0.5)", lineWidth: 1 });
const lowerSeries = chart.addSeries(LineSeries, { color: "rgba(34,197,94,0.6)", lineWidth: 1 });
```

- [ ] **Step 4: Add RSI sub-panel**

RSI renders in a separate area below the candlestick chart. Using lightweight-charts, create a second chart instance for the RSI panel or use a custom price scale. Simpler approach: render RSI on the same chart with a separate priceScaleId:

```typescript
import { computeRSI } from "@/components/indicators/rsi";

const rsiSeries = chart.addSeries(LineSeries, {
  color: "#8b5cf6", lineWidth: 1.5,
  priceScaleId: "rsi",
});
chart.priceScale("rsi").applyOptions({
  scaleMargins: { top: 0.8, bottom: 0 },
  autoScale: true,
});
// Add reference lines at 70 and 30 using horizontal price lines
```

- [ ] **Step 5: Integrate WebSocket into FinancialChart**

Import and use the WebSocket hook:
```typescript
import { useKlineWebSocket } from "@/components/chart/useWebSocket";

const handleKlineUpdate = useCallback((kline: KlineUpdate) => {
  candleSeriesRef.current?.update({ time: kline.time, open: kline.open, high: kline.high, low: kline.low, close: kline.close });
  volumeSeriesRef.current?.update({ time: kline.time, value: kline.volume, color: kline.close >= kline.open ? upColor : downColor });
}, []);

const { connected } = useKlineWebSocket(symbol, interval, handleKlineUpdate);

// Disable REST polling when WS connected
useEffect(() => {
  if (connected) {
    clearInterval(priceIntervalRef.current);
    clearInterval(candleIntervalRef.current);
  } else {
    // Re-enable polling as fallback
    startPolling();
  }
}, [connected]);
```

Show connection badge in chart header.

- [ ] **Step 6: Update IndicatorPopup to include new indicators**

Read `frontend/components/IndicatorPopup.tsx`. Add the new indicator configs to the list. The component should already handle rendering based on the indicator type definitions.

- [ ] **Step 7: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 8: Commit**

```bash
git add frontend/components/FinancialChart.tsx frontend/types/indicators.ts frontend/components/IndicatorPopup.tsx
git commit -m "feat: add volume, MA, RSI, Bollinger to chart with WebSocket live updates"
```

---

## Task 4: Drawing Persistence + Undo/Delete

**Files:**
- Create: `frontend/components/chart/useDrawingPersist.ts`
- Modify: `frontend/lib/drawings.ts`
- Modify: `frontend/components/DrawingToolbar.tsx`

- [ ] **Step 1: Create drawing persistence hook**

Create `frontend/components/chart/useDrawingPersist.ts`:
```typescript
"use client";
import { useState, useCallback, useEffect } from "react";

export interface Drawing {
  type: string;
  points: { x: number; y: number }[];
  color?: string;
}

function storageKey(symbol: string, tf: string) {
  return `u2algo-drawings-${symbol}-${tf}`;
}

export function useDrawingPersist(symbol: string, timeframe: string) {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [history, setHistory] = useState<Drawing[][]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey(symbol, timeframe));
      if (saved) setDrawings(JSON.parse(saved));
      else setDrawings([]);
    } catch { setDrawings([]); }
  }, [symbol, timeframe]);

  const save = useCallback((d: Drawing[]) => {
    setDrawings(d);
    localStorage.setItem(storageKey(symbol, timeframe), JSON.stringify(d));
  }, [symbol, timeframe]);

  const addDrawing = useCallback((d: Drawing) => {
    setHistory(h => [...h, drawings]);
    save([...drawings, d]);
  }, [drawings, save]);

  const removeDrawing = useCallback((index: number) => {
    setHistory(h => [...h, drawings]);
    save(drawings.filter((_, i) => i !== index));
  }, [drawings, save]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    save(prev);
  }, [history, save]);

  const clearAll = useCallback(() => {
    setHistory(h => [...h, drawings]);
    save([]);
  }, [drawings, save]);

  return { drawings, addDrawing, removeDrawing, undo, clearAll };
}
```

- [ ] **Step 2: Update DrawingToolbar with undo button**

Read `frontend/components/DrawingToolbar.tsx`. Add an undo button (Undo2 icon from lucide-react) next to the clear button. Wire it to `onUndo` callback prop.

- [ ] **Step 3: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 4: Commit**

```bash
git add frontend/components/chart/useDrawingPersist.ts frontend/components/DrawingToolbar.tsx frontend/lib/drawings.ts
git commit -m "feat: add drawing persistence (localStorage) with undo/delete"
```

---

## Task 5: Analysis Page Chart Integration

**Files:**
- Modify: `frontend/app/analysis/page.tsx`

- [ ] **Step 1: Add Chart tab to Analysis page**

Read `frontend/app/analysis/page.tsx`. Add a new "Chart" tab alongside existing tabs. Import FinancialChart:

```typescript
import FinancialChart from "@/components/FinancialChart";
```

In the Chart tab content, render:
```tsx
<FinancialChart
  symbol={selectedSymbol}
  interval={selectedTimeframe}
  indicators={activeIndicators}
  onIndicatorParamsChange={handleParamsChange}
/>
```

Wire SMC Switch toggles (Order Blocks, FVG, Breaker Blocks) to the indicators prop.

- [ ] **Step 2: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 3: Commit**

```bash
git add frontend/app/analysis/page.tsx
git commit -m "feat: integrate FinancialChart into analysis page with SMC toggles"
```

---

## Task 6: Final Build Verification

- [ ] **Step 1: Full frontend build**

Run: `cd frontend && npm run build`
Expected: All routes compile successfully

- [ ] **Step 2: Verify new files exist**

```bash
ls frontend/components/indicators/*.ts
ls frontend/components/chart/*.ts
```

- [ ] **Step 3: Commit any remaining**

```bash
git add -A && git commit -m "chore: Phase 3B advanced chart — final verification"
```
