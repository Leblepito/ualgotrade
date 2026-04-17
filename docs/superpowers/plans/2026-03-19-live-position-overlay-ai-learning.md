# Live Position Overlay + AI Trade Learning — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add real-time position overlay on the analysis chart, closed trade connection line markers, and AI learning from stop losses.

**Architecture:** Three independent subsystems built in order: (1) Refactored position overlay with floating info card, (2) Trade history connection lines on chart, (3) AI trade learning pipeline. Each subsystem is independently deployable.

**Tech Stack:** Next.js 16 + lightweight-charts v5, Python FastAPI, PostgreSQL, WebSocket

**Spec:** `docs/superpowers/specs/2026-03-19-live-position-overlay-ai-learning-design.md`

---

## Chunk 1: Live Position Overlay (Minimal Lines + Info Card)

### Task 1: Refactor PositionOverlay.ts — Minimal Lines

**Files:**
- Modify: `frontend/components/chart/PositionOverlay.ts`

- [ ] **Step 1: Refactor `addPositionOverlay` to use minimal line styles**

Replace the current implementation with thinner, spec-compliant lines:

```typescript
// In PositionOverlay.ts — replace the full addPositionOverlay function
export function addPositionOverlay(
  series: ISeriesApi<"Candlestick">,
  data: SealOverlayData
): IPriceLine[] {
  const lines: IPriceLine[] = [];
  const isLong = data.side !== "SHORT";

  // Entry line — 2px dashed blue
  lines.push(
    series.createPriceLine({
      price: data.entry,
      color: "#3b82f6",
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: `${isLong ? "LONG" : "SHORT"} $${data.entry.toLocaleString()}`,
    })
  );

  // TP1 line — 1px solid green (gray if filled)
  const tp1Color = data.tp1Filled ? "#666666" : "#22c55e";
  const tp1Title = data.tp1Filled ? "TP1 (FILLED)" : "TP1";
  lines.push(
    series.createPriceLine({
      price: data.tp1,
      color: tp1Color,
      lineWidth: 1,
      lineStyle: data.tp1Filled ? LineStyle.Dashed : LineStyle.Solid,
      axisLabelVisible: true,
      title: tp1Title,
    })
  );

  // TP2 line — 1px dashed green 50% opacity (gray if filled)
  const tp2Color = data.tp2Filled ? "#666666" : "rgba(34,197,94,0.5)";
  const tp2Title = data.tp2Filled ? "TP2 (FILLED)" : "TP2";
  lines.push(
    series.createPriceLine({
      price: data.tp2,
      color: tp2Color,
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: tp2Title,
    })
  );

  // SL line — 1px solid red
  lines.push(
    series.createPriceLine({
      price: data.sl,
      color: "#ef4444",
      lineWidth: 1,
      lineStyle: LineStyle.Solid,
      axisLabelVisible: true,
      title: "SL",
    })
  );

  return lines;
}
```

- [ ] **Step 2: Verify build compiles**

Run: `cd frontend && npx tsc --noEmit 2>&1 | grep -v __tests__ | grep "error TS" | head -5`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add frontend/components/chart/PositionOverlay.ts
git commit -m "refactor(chart): minimal position overlay lines per spec"
```

---

### Task 2: Add Floating Info Card Component

**Files:**
- Create: `frontend/components/chart/PositionInfoCard.tsx`

- [ ] **Step 1: Create the floating info card component**

```tsx
"use client";

import { useState } from "react";

export interface PositionInfoCardData {
  symbol: string;
  side: "LONG" | "SHORT" | "BOTH";
  entry: number;
  tp1: number;
  tp2: number;
  sl: number;
  quantity: number;
  positionSizeUsdt: number;
  tp1Filled: boolean;
  tp2Filled: boolean;
  unrealizedPnl?: number;
  currentPrice?: number;
}

export function PositionInfoCard({ data }: { data: PositionInfoCardData }) {
  const [collapsed, setCollapsed] = useState(false);
  const isLong = data.side !== "SHORT";

  const tp1Pct = isLong
    ? ((data.tp1 - data.entry) / data.entry) * 100
    : ((data.entry - data.tp1) / data.entry) * 100;
  const tp2Pct = isLong
    ? ((data.tp2 - data.entry) / data.entry) * 100
    : ((data.entry - data.tp2) / data.entry) * 100;
  const slPct = isLong
    ? ((data.entry - data.sl) / data.entry) * 100
    : ((data.sl - data.entry) / data.entry) * 100;

  const tp1Usd = data.positionSizeUsdt * (tp1Pct / 100);
  const tp2Usd = data.positionSizeUsdt * (tp2Pct / 100);
  const slUsd = data.positionSizeUsdt * (slPct / 100);
  const rr = slPct > 0 ? (tp1Pct / slPct).toFixed(1) : "—";

  const unrealizedPnlPct = data.currentPrice && data.entry
    ? isLong
      ? ((data.currentPrice - data.entry) / data.entry) * 100
      : ((data.entry - data.currentPrice) / data.entry) * 100
    : null;

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="absolute top-2 left-2 z-20 bg-[#1a1f2e]/90 border border-[#2d3748] rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:text-white transition-colors font-mono"
      >
        {data.symbol} {data.side} ▸
      </button>
    );
  }

  return (
    <div
      className="absolute top-2 left-2 z-20 bg-[#1a1f2e]/90 border border-[#2d3748] rounded-lg p-3 w-[200px] font-mono text-[11px] backdrop-blur-sm cursor-pointer"
      onClick={() => setCollapsed(true)}
    >
      <div className="text-slate-400 mb-1.5 font-bold text-xs">
        {data.symbol} <span className={isLong ? "text-green-400" : "text-red-400"}>{data.side}</span>
      </div>

      <Row label="Entry" value={`$${data.entry.toLocaleString()}`} />
      <Row label="Size" value={`${data.quantity} ($${data.positionSizeUsdt.toFixed(0)})`} />

      <div className="border-t border-[#2d3748] my-1.5" />

      <Row
        label={data.tp1Filled ? "TP1 ✓" : `TP1 +${tp1Pct.toFixed(1)}%`}
        value={data.tp1Filled ? "FILLED" : `+$${tp1Usd.toFixed(0)}`}
        className={data.tp1Filled ? "text-gray-500" : "text-green-400"}
      />
      <Row
        label={data.tp2Filled ? "TP2 ✓" : `TP2 +${tp2Pct.toFixed(1)}%`}
        value={data.tp2Filled ? "FILLED" : `+$${tp2Usd.toFixed(0)}`}
        className={data.tp2Filled ? "text-gray-500" : "text-green-400"}
      />
      <Row
        label={`SL -${slPct.toFixed(1)}%`}
        value={`-$${slUsd.toFixed(0)}`}
        className="text-red-400"
      />

      <div className="border-t border-[#2d3748] my-1.5" />

      <Row label="R:R" value={`1:${rr}`} className="text-green-400 font-bold" />

      {unrealizedPnlPct !== null && (
        <Row
          label="PnL"
          value={`${unrealizedPnlPct >= 0 ? "+" : ""}${unrealizedPnlPct.toFixed(2)}%`}
          className={unrealizedPnlPct >= 0 ? "text-green-400" : "text-red-400"}
        />
      )}
    </div>
  );
}

function Row({ label, value, className = "text-slate-300" }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex justify-between mb-0.5">
      <span className="text-slate-500">{label}</span>
      <span className={className}>{value}</span>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npx tsc --noEmit 2>&1 | grep -v __tests__ | grep "error TS" | head -5`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add frontend/components/chart/PositionInfoCard.tsx
git commit -m "feat(chart): add floating position info card component"
```

---

### Task 3: Integrate Info Card into FinancialChart

**Files:**
- Modify: `frontend/components/FinancialChart.tsx` (around line 477-505 where sealedOrders useEffect is)

- [ ] **Step 1: Import and render PositionInfoCard**

In FinancialChart.tsx, add the import at top:
```typescript
import { PositionInfoCard, type PositionInfoCardData } from "./chart/PositionInfoCard";
```

Find the chart container `div` (the one with `ref={chartContainerRef}`) and add the info card inside it, conditionally rendered when sealedOrders data exists and matches the current symbol:

```tsx
{sealedOrders && sealedOrders.length > 0 && (
  <PositionInfoCard
    data={{
      symbol,
      side: sealedOrders[0].side,
      entry: sealedOrders[0].entry,
      tp1: sealedOrders[0].tp1,
      tp2: sealedOrders[0].tp2,
      sl: sealedOrders[0].sl,
      quantity: sealedOrders[0].quantity ?? 0,
      positionSizeUsdt: sealedOrders[0].positionSizeUsdt ?? 0,
      tp1Filled: sealedOrders[0].tp1Filled,
      tp2Filled: sealedOrders[0].tp2Filled,
      currentPrice: undefined, // Will be wired to WebSocket price in Task 4
    }}
  />
)}
```

Ensure the chart container div has `position: relative` (it should already).

- [ ] **Step 2: Extend SealOverlayData interface to include quantity fields**

In `PositionOverlay.ts`, extend the interface:
```typescript
export interface SealOverlayData {
  entry: number;
  tp1: number;
  tp2: number;
  sl: number;
  side: "LONG" | "SHORT" | "BOTH";
  tp1Filled: boolean;
  tp2Filled: boolean;
  quantity?: number;
  positionSizeUsdt?: number;
}
```

- [ ] **Step 3: Verify build**

Run: `cd frontend && npx tsc --noEmit 2>&1 | grep -v __tests__ | grep "error TS" | head -5`
Expected: 0 errors

- [ ] **Step 4: Commit**

```bash
git add frontend/components/FinancialChart.tsx frontend/components/chart/PositionOverlay.ts
git commit -m "feat(chart): integrate position info card into financial chart"
```

---

### Task 4: Wire Real-Time Price to Info Card

**Files:**
- Modify: `frontend/components/FinancialChart.tsx`

- [ ] **Step 1: Track latest price from WebSocket updates**

Add a `latestPrice` state in FinancialChart and update it from the WebSocket kline handler (the existing `onKlineUpdate` callback). Pass it to `PositionInfoCard` as `currentPrice`.

Find where the WebSocket updates candle data and add:
```typescript
const [latestPrice, setLatestPrice] = useState<number | undefined>();
// In the kline update handler:
setLatestPrice(update.close);
```

Then pass to PositionInfoCard:
```tsx
currentPrice: latestPrice,
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npx tsc --noEmit 2>&1 | grep -v __tests__ | grep "error TS" | head -5`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add frontend/components/FinancialChart.tsx
git commit -m "feat(chart): wire real-time price to position info card PnL"
```

---

## Chunk 2: Closed Trade History Markers

### Task 5: Add Trade History API Endpoint

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py` — add trade-history endpoint
- Modify: `frontend/app/api/bot/route.ts` — add trade-history action proxy

- [ ] **Step 1: Add trade history endpoint to AI Engine**

In `ai-engine/src/api/endpoints/setups.py`, add a new endpoint:

```python
@router.get("/bot/trade-history")
async def get_trade_history(symbol: str = "", limit: int = 20):
    """Return recent closed trades for chart overlay."""
    query = """
        SELECT symbol, side, entry_price, exit_price, realized_pnl, realized_pnl_pct,
               entry_time, exit_time, duration_seconds, strategy_id
        FROM ualgo_trade_history
        WHERE ($1 = '' OR symbol = $1)
        ORDER BY exit_time DESC
        LIMIT $2
    """
    rows = await db_pool.fetch(query, symbol, min(limit, 50))
    return [
        {
            "symbol": r["symbol"],
            "side": r["side"],
            "entryPrice": float(r["entry_price"]),
            "exitPrice": float(r["exit_price"]),
            "realizedPnl": float(r["realized_pnl"] or 0),
            "realizedPnlPct": float(r["realized_pnl_pct"] or 0),
            "entryTime": int(r["entry_time"].timestamp()) if r["entry_time"] else 0,
            "exitTime": int(r["exit_time"].timestamp()) if r["exit_time"] else 0,
            "durationSeconds": r["duration_seconds"] or 0,
        }
        for r in rows
    ]
```

- [ ] **Step 2: Add frontend proxy route**

In `frontend/app/api/bot/route.ts`, add a case for `action=trade-history`:

```typescript
if (action === "trade-history") {
  const symbol = searchParams.get("symbol") || "";
  const limit = searchParams.get("limit") || "20";
  const res = await fetch(`${AI_ENGINE_URL}/setups/bot/trade-history?symbol=${symbol}&limit=${limit}`, {
    headers: internalHeaders,
  });
  const data = await res.json();
  return NextResponse.json(data);
}
```

- [ ] **Step 3: Verify Python syntax**

Run: `python -m py_compile ai-engine/src/api/endpoints/setups.py && echo OK`
Expected: OK

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py frontend/app/api/bot/route.ts
git commit -m "feat(api): add trade-history endpoint for chart overlay"
```

---

### Task 6: Create TradeHistoryOverlay.ts

**Files:**
- Create: `frontend/components/chart/TradeHistoryOverlay.ts`

- [ ] **Step 1: Create the trade history overlay module**

Uses lightweight-charts `createPriceLine` for entry/exit markers and series markers for visual points:

```typescript
import type { ISeriesApi, IPriceLine, SeriesMarker, Time } from "lightweight-charts";
import { LineStyle } from "lightweight-charts";

export interface ClosedTrade {
  symbol: string;
  side: string;
  entryPrice: number;
  exitPrice: number;
  realizedPnl: number;
  realizedPnlPct: number;
  entryTime: number; // unix seconds
  exitTime: number;  // unix seconds
  durationSeconds: number;
}

export function addTradeHistoryMarkers(
  series: ISeriesApi<"Candlestick">,
  trades: ClosedTrade[]
): { lines: IPriceLine[]; markers: SeriesMarker<Time>[] } {
  const lines: IPriceLine[] = [];
  const markers: SeriesMarker<Time>[] = [];

  for (const trade of trades) {
    if (!trade.entryTime || !trade.exitTime) continue;

    const profitable = trade.realizedPnl > 0;
    const color = profitable ? "#22c55e" : "#ef4444";
    const isLong = trade.side === "LONG" || trade.side === "BUY";

    // Entry marker — triangle
    markers.push({
      time: trade.entryTime as Time,
      position: isLong ? "belowBar" : "aboveBar",
      color,
      shape: isLong ? "arrowUp" : "arrowDown",
      text: `${isLong ? "L" : "S"} $${trade.entryPrice.toFixed(2)}`,
    });

    // Exit marker — circle
    markers.push({
      time: trade.exitTime as Time,
      position: isLong ? "aboveBar" : "belowBar",
      color,
      shape: "circle",
      text: `${profitable ? "+" : ""}${trade.realizedPnlPct.toFixed(1)}%`,
    });
  }

  // Sort markers by time (required by lightweight-charts)
  markers.sort((a, b) => (a.time as number) - (b.time as number));

  return { lines, markers };
}

export function removeTradeHistoryMarkers(
  series: ISeriesApi<"Candlestick">,
  result: { lines: IPriceLine[]; markers: SeriesMarker<Time>[] }
): void {
  for (const line of result.lines) {
    try {
      series.removePriceLine(line);
    } catch { /* already removed */ }
  }
  // Clear markers by setting empty array
  series.setMarkers([]);
}
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npx tsc --noEmit 2>&1 | grep -v __tests__ | grep "error TS" | head -5`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add frontend/components/chart/TradeHistoryOverlay.ts
git commit -m "feat(chart): add trade history overlay with entry/exit markers"
```

---

### Task 7: Integrate Trade History into Analysis Page

**Files:**
- Modify: `frontend/app/analysis/page.tsx`
- Modify: `frontend/components/FinancialChart.tsx`

- [ ] **Step 1: Fetch trade history in analysis page**

In `analysis/page.tsx`, add trade history fetching with SWR or useState/useEffect:

```typescript
const [tradeHistory, setTradeHistory] = useState<ClosedTrade[]>([]);
const [showTradeHistory, setShowTradeHistory] = useState(true);

useEffect(() => {
  if (!selectedSymbol) return;
  const fetchHistory = async () => {
    try {
      const res = await fetch(`/api/bot?action=trade-history&symbol=${selectedSymbol}&limit=20`);
      if (res.ok) {
        const data = await res.json();
        setTradeHistory(data);
      }
    } catch { /* silent */ }
  };
  fetchHistory();
  const interval = setInterval(fetchHistory, 60_000); // refresh every 60s
  return () => clearInterval(interval);
}, [selectedSymbol]);
```

Pass to FinancialChart:
```tsx
<FinancialChart
  // ...existing props
  tradeHistory={showTradeHistory ? tradeHistory : []}
/>
```

Add toggle button in chart controls area.

- [ ] **Step 2: Handle tradeHistory prop in FinancialChart.tsx**

Add prop type, import TradeHistoryOverlay, and add a useEffect to render markers:

```typescript
import { addTradeHistoryMarkers, removeTradeHistoryMarkers, type ClosedTrade } from "./chart/TradeHistoryOverlay";

// In props interface:
tradeHistory?: ClosedTrade[];

// In useEffect (similar pattern to sealedOrders):
useEffect(() => {
  if (!candleSeries.current || !tradeHistory?.length) return;
  const result = addTradeHistoryMarkers(candleSeries.current, tradeHistory);
  if (result.markers.length > 0) {
    candleSeries.current.setMarkers(result.markers);
  }
  return () => {
    if (candleSeries.current) {
      removeTradeHistoryMarkers(candleSeries.current, result);
    }
  };
}, [tradeHistory]);
```

- [ ] **Step 3: Verify build**

Run: `cd frontend && npx next build 2>&1 | tail -5`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add frontend/app/analysis/page.tsx frontend/components/FinancialChart.tsx
git commit -m "feat(chart): integrate trade history markers into analysis page"
```

---

## Chunk 3: AI Trade Learning Pipeline

### Task 8: Database Migration — Trade Snapshot + Lessons Tables

**Files:**
- Create: `database/postgres/045_trade_learning.sql`

- [ ] **Step 1: Create migration SQL**

```sql
-- 045: Trade learning — technical snapshots + AI lessons

ALTER TABLE ualgo_trade_history
  ADD COLUMN IF NOT EXISTS exit_reason VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_rsi REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_ew_wave VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_smc_zone VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_market_regime VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_funding_rate REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_volume_ratio REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_atr_pct REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS exit_rsi REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS exit_price_vs_entry_atr REAL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS ualgo_trade_lessons (
  id SERIAL PRIMARY KEY,
  symbol VARCHAR(20) NOT NULL,
  direction VARCHAR(10) NOT NULL,
  setup_type VARCHAR(64) DEFAULT NULL,
  stop_category VARCHAR(32) NOT NULL,
  market_regime VARCHAR(32) DEFAULT NULL,
  pattern JSONB NOT NULL DEFAULT '{}',
  recommendation TEXT NOT NULL DEFAULT '',
  trade_id VARCHAR(128) DEFAULT NULL,
  signal_id INTEGER DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  weight REAL NOT NULL DEFAULT 1.0
);

CREATE INDEX IF NOT EXISTS idx_trade_lessons_symbol ON ualgo_trade_lessons(symbol);
CREATE INDEX IF NOT EXISTS idx_trade_lessons_setup ON ualgo_trade_lessons(setup_type);
CREATE INDEX IF NOT EXISTS idx_trade_lessons_created ON ualgo_trade_lessons(created_at DESC);
```

- [ ] **Step 2: Commit**

```bash
git add database/postgres/045_trade_learning.sql
git commit -m "feat(db): add trade learning migration — snapshots + lessons table"
```

---

### Task 9: Create Trade Learning Service

**Files:**
- Create: `ai-engine/src/services/trade_learning.py`
- Modify: `ai-engine/src/core/message_bus.py` — add TOPIC_TRADE_LESSON

- [ ] **Step 1: Add TOPIC_TRADE_LESSON to message bus**

In `message_bus.py`, add after line 23:
```python
TOPIC_TRADE_LESSON = "trade.lesson"
```

- [ ] **Step 2: Create trade_learning.py**

```python
"""Trade Learning Service — analyzes stop losses and stores lessons for AI agents."""

import logging
from datetime import datetime, timezone

from src.core.message_bus import (
    AgentMessage,
    TOPIC_TRADE_CLOSED,
    TOPIC_TRADE_LESSON,
    message_bus,
)
from src.services.db import db_pool

logger = logging.getLogger(__name__)


async def _analyze_stopped_trade(msg: AgentMessage):
    """When a trade closes with SL, analyze why and store lesson."""
    p = msg.payload
    exit_reason = p.get("exit_reason", "")
    if exit_reason != "stop_loss":
        return

    symbol = p["symbol"]
    direction = p.get("side", "LONG")
    entry_price = p.get("entry_price", 0)
    exit_price = p.get("exit_price", 0)
    realized_pnl_pct = p.get("realized_pnl_pct", 0)

    # Technical snapshot fields (added by extended trade_feedback)
    entry_rsi = p.get("entry_rsi")
    entry_ew_wave = p.get("entry_ew_wave", "")
    entry_smc_zone = p.get("entry_smc_zone", "")
    entry_market_regime = p.get("entry_market_regime", "")
    entry_atr_pct = p.get("entry_atr_pct", 0)
    exit_price_vs_atr = p.get("exit_price_vs_entry_atr", 0)
    setup_type = p.get("setup_type", "unknown")

    # Categorize stop reason
    stop_category = _categorize_stop(
        direction, entry_price, exit_price, exit_price_vs_atr, entry_atr_pct
    )

    # Build recommendation
    recommendation = _build_recommendation(stop_category, setup_type, entry_market_regime, entry_atr_pct)

    pattern = {
        "setup": setup_type,
        "regime": entry_market_regime,
        "rsi_at_entry": entry_rsi,
        "ew_wave": entry_ew_wave,
        "smc_zone": entry_smc_zone,
        "funding_rate": p.get("entry_funding_rate"),
        "atr_pct": entry_atr_pct,
        "stop_category": stop_category,
        "pnl_pct": realized_pnl_pct,
    }

    # Store lesson in DB
    try:
        await db_pool.execute(
            """INSERT INTO ualgo_trade_lessons
               (symbol, direction, setup_type, stop_category, market_regime,
                pattern, recommendation, trade_id, signal_id)
               VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9)""",
            symbol, direction, setup_type, stop_category, entry_market_regime,
            __import__("json").dumps(pattern), recommendation,
            p.get("trade_id"), p.get("signal_id"),
        )
    except Exception as e:
        logger.error("Failed to store trade lesson: %s", e)

    # Publish to all agents
    await message_bus.broadcast(
        sender="trade_learning",
        topic=TOPIC_TRADE_LESSON,
        payload={
            "symbol": symbol,
            "direction": direction,
            "stop_category": stop_category,
            "setup_type": setup_type,
            "regime": entry_market_regime,
            "recommendation": recommendation,
            "pattern": pattern,
        },
    )

    logger.info(
        "Trade lesson: %s %s stopped (%s) — %s",
        symbol, direction, stop_category, recommendation,
    )


def _categorize_stop(
    direction: str, entry: float, exit: float,
    exit_vs_atr: float, atr_pct: float,
) -> str:
    """Categorize why the stop loss was hit."""
    if abs(exit_vs_atr) > 3.0:
        return "volatility_spike"
    sl_distance_pct = abs(exit - entry) / max(entry, 0.0001) * 100
    if atr_pct > 0 and sl_distance_pct < atr_pct * 0.8:
        return "premature_sl"
    if abs(exit_vs_atr) > 1.5:
        return "trend_reversal"
    return "wrong_setup"


def _build_recommendation(
    stop_category: str, setup_type: str, regime: str, atr_pct: float,
) -> str:
    """Generate actionable recommendation based on stop category."""
    if stop_category == "premature_sl":
        return f"Widen SL by 0.5 ATR for {setup_type} entries in {regime} regime"
    elif stop_category == "volatility_spike":
        return f"Add volatility filter: skip {setup_type} when ATR% > {atr_pct * 1.5:.2f}"
    elif stop_category == "trend_reversal":
        return f"Add trend confirmation for {setup_type} in {regime} — check higher TF structure"
    else:
        return f"Review {setup_type} entry criteria — pattern may be unreliable in {regime}"


async def get_lessons_for_symbol(symbol: str, limit: int = 10) -> list[dict]:
    """Query recent lessons for a symbol — used by agents before signal generation."""
    rows = await db_pool.fetch(
        """SELECT stop_category, setup_type, market_regime, pattern, recommendation, weight, created_at
           FROM ualgo_trade_lessons
           WHERE symbol = $1 AND created_at > NOW() - INTERVAL '7 days'
           ORDER BY created_at DESC LIMIT $2""",
        symbol, limit,
    )
    return [
        {
            "stop_category": r["stop_category"],
            "setup_type": r["setup_type"],
            "regime": r["market_regime"],
            "recommendation": r["recommendation"],
            "weight": r["weight"],
            "age_hours": (datetime.now(timezone.utc) - r["created_at"]).total_seconds() / 3600,
        }
        for r in rows
    ]


def register_trade_learning_handlers():
    """Subscribe to trade.closed for SL analysis. Call at startup."""
    message_bus.subscribe(TOPIC_TRADE_CLOSED, _analyze_stopped_trade)
    logger.info("Trade learning handlers registered")
```

- [ ] **Step 3: Verify syntax**

Run: `python -m py_compile ai-engine/src/services/trade_learning.py && python -m py_compile ai-engine/src/core/message_bus.py && echo OK`
Expected: OK

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/trade_learning.py ai-engine/src/core/message_bus.py
git commit -m "feat(ai): add trade learning service — SL analysis + lesson storage"
```

---

### Task 10: Extend Trade Feedback with Technical Snapshots

**Files:**
- Modify: `ai-engine/src/services/trade_feedback.py`

- [ ] **Step 1: Extend `_on_trade_closed` to include technical snapshot fields in DB insert**

The trade_feedback already persists to `ualgo_trade_history`. Extend the insert dict to include the new snapshot columns when available:

```python
# After line 47 in trade_feedback.py, extend the dict:
"exit_reason": p.get("exit_reason"),
"entry_rsi": p.get("entry_rsi"),
"entry_ew_wave": p.get("entry_ew_wave"),
"entry_smc_zone": p.get("entry_smc_zone"),
"entry_market_regime": p.get("entry_market_regime"),
"entry_funding_rate": p.get("entry_funding_rate"),
"entry_volume_ratio": p.get("entry_volume_ratio"),
"entry_atr_pct": p.get("entry_atr_pct"),
"exit_rsi": p.get("exit_rsi"),
"exit_price_vs_entry_atr": p.get("exit_price_vs_entry_atr"),
```

Note: The `insert_trade_history` DB method needs to handle these optional columns gracefully. If `db_pool.insert_trade_history` does a dynamic column build, the new keys will be included automatically. If it has a hardcoded column list, update it to include the new columns.

- [ ] **Step 2: Verify syntax**

Run: `python -m py_compile ai-engine/src/services/trade_feedback.py && echo OK`
Expected: OK

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/services/trade_feedback.py
git commit -m "feat(ai): extend trade feedback with technical snapshot columns"
```

---

### Task 11: Wire Learning into Orchestrator

**Files:**
- Modify: `ai-engine/src/agents/orchestrator.py`
- Modify: `ai-engine/src/main.py` (register handlers at startup)

- [ ] **Step 1: Query lessons before signal approval in orchestrator.py**

After the position guard (Step 7 in orchestrator.py), before updating signal status, query lessons:

```python
# Step 7b: Check trade lessons — reduce confidence for known losing patterns
if consensus.approved:
    try:
        from src.services.trade_learning import get_lessons_for_symbol
        lessons = await get_lessons_for_symbol(symbol, limit=5)
        for lesson in lessons:
            if lesson["setup_type"] == strategy_id and lesson["weight"] > 0.5:
                age_decay = max(0.3, 1.0 - lesson["age_hours"] / (7 * 24))
                confidence_penalty = 0.05 * age_decay
                blended_confidence -= confidence_penalty
                logger.info(
                    f"[{self.name}] Lesson applied for {symbol}: {lesson['stop_category']} "
                    f"→ confidence -{confidence_penalty:.3f} (decay={age_decay:.2f})"
                )
        if blended_confidence < MIN_CONSENSUS_CONFIDENCE:
            consensus.approved = False
            logger.info(
                f"[{self.name}] signal {signal_id} rejected after lessons: "
                f"confidence {blended_confidence:.2%} < {MIN_CONSENSUS_CONFIDENCE:.2%}"
            )
    except Exception as e:
        logger.debug(f"[{self.name}] lesson query failed (ignoring): {e}")
```

- [ ] **Step 2: Register learning handlers in main.py**

In `ai-engine/src/main.py`, after the existing `register_trade_feedback_handlers()` call, add:

```python
from src.services.trade_learning import register_trade_learning_handlers
register_trade_learning_handlers()
```

- [ ] **Step 3: Verify syntax**

Run: `python -m py_compile ai-engine/src/agents/orchestrator.py && python -m py_compile ai-engine/src/main.py && echo OK`
Expected: OK

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/agents/orchestrator.py ai-engine/src/main.py
git commit -m "feat(ai): wire trade lessons into orchestrator signal approval"
```

---

### Task 12: Final Build Verification

**Files:** None (verification only)

- [ ] **Step 1: Frontend build**

Run: `cd frontend && npx next build 2>&1 | tail -5`
Expected: Build succeeds

- [ ] **Step 2: TypeScript check**

Run: `cd frontend && npx tsc --noEmit 2>&1 | grep -v __tests__ | grep "error TS" | wc -l`
Expected: 0

- [ ] **Step 3: Python syntax check**

Run: `python -m py_compile ai-engine/src/services/trade_learning.py && python -m py_compile ai-engine/src/services/trade_feedback.py && python -m py_compile ai-engine/src/agents/orchestrator.py && echo ALL OK`
Expected: ALL OK

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat: live position overlay + trade history markers + AI trade learning

- Refactored chart overlay: minimal lines + floating info card with real-time PnL
- Trade history connection line markers on analysis chart
- AI trade learning: SL categorization, pattern storage, cross-agent teaching
- Database migration for technical snapshots + lessons table"
```
