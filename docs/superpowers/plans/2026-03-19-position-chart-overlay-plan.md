# Position Chart Overlay Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display sealed TP1/TP2/SL/Entry price lines on the analysis chart when a position is clicked, with a read-only info bar showing bot name, algorithm, risk/reward.

**Architecture:** New API endpoint joins order_seal + active_trades → frontend fetches on symbol change → lightweight-charts price lines + canvas zone fills → PositionInfoBar component above chart. All read-only.

**Tech Stack:** Next.js 16, React 19, TypeScript, lightweight-charts v4, FastAPI, PostgreSQL

**Spec:** `docs/superpowers/specs/2026-03-19-position-chart-overlay-design.md`

---

## Chunk 1: Backend — Sealed Orders API Endpoint

### Task 1: DB query function — get_active_seals_by_symbol

**Files:**
- Modify: `ai-engine/src/services/db.py`

- [ ] **Step 1: Add get_active_seals_by_symbol to DatabasePool**

After the existing `get_active_seals()` method, add:

```python
async def get_active_seals_by_symbol(self, symbol: str):
    """Returns all active seals for a symbol (supports hedge mode dual-seal)."""
    if self._should_use_memory:
        return []
    rows = await self.fetch(
        "SELECT * FROM order_seal WHERE symbol=$1 AND is_active=TRUE",
        symbol
    )
    return [self._row_to_seal(r) for r in rows]
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/db.py
git commit -m "feat(db): add get_active_seals_by_symbol for chart overlay API"
```

---

### Task 2: FastAPI endpoint — /setups/bot/sealed-orders

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py`

- [ ] **Step 1: Add the sealed-orders endpoint**

Add after the `/bot/open-orders` endpoint (around line 630):

```python
@router.get("/bot/sealed-orders")
async def get_sealed_orders(symbol: str = Query(..., regex=r"^[A-Z0-9]{2,20}$")):
    """Get active sealed orders for a symbol (for chart overlay)."""
    from src.services.db import get_db
    db = get_db()
    seals = await db.get_active_seals_by_symbol(symbol)

    SETUP_TO_BOT = {
        "EW_WAVE_3": "EW-SMC Bot",
        "EW_WAVE_5": "EW-SMC Bot",
        "SMC_OB": "EW-SMC Bot",
        "HEDGE": "Hedge Bot",
    }

    result = []
    for seal in seals:
        # Try to get trade details
        trade_row = await db.fetchrow(
            """SELECT setup_type, confidence, entry_time, position_size_usdt, quantity
               FROM active_trades WHERE trade_id=$1""",
            seal.trade_id
        )
        setup_type = trade_row["setup_type"] if trade_row else "unknown"
        result.append({
            "trade_id": seal.trade_id,
            "symbol": seal.symbol,
            "position_side": seal.position_side,
            "entry_price": seal.entry_price,
            "stop_loss": seal.stop_loss,
            "take_profit_1": seal.take_profit_1,
            "take_profit_2": seal.take_profit_2,
            "sl_quantity": seal.sl_quantity,
            "tp1_quantity": seal.tp1_quantity,
            "tp2_quantity": seal.tp2_quantity,
            "tp1_filled": seal.tp1_filled,
            "tp2_filled": seal.tp2_filled,
            "sealed_at": str(seal.sealed_at) if seal.sealed_at else None,
            "sealed_by": seal.sealed_by,
            "setup_type": setup_type,
            "bot_name": SETUP_TO_BOT.get(setup_type, setup_type),
            "confidence": float(trade_row["confidence"]) if trade_row and trade_row.get("confidence") else 0.0,
            "entry_time": trade_row["entry_time"] if trade_row else None,
            "position_size_usdt": float(trade_row["position_size_usdt"]) if trade_row and trade_row.get("position_size_usdt") else seal.entry_price * seal.sl_quantity,
            "quantity": seal.sl_quantity,
        })

    return {"seals": result}
```

- [ ] **Step 2: Verify endpoint loads**

Run: `cd ai-engine && python -c "from src.api.endpoints.setups import router; print('OK')"`

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py
git commit -m "feat(api): add /bot/sealed-orders endpoint for chart overlay"
```

---

### Task 3: Frontend proxy — sealed-orders action

**Files:**
- Modify: `frontend/app/api/bot/route.ts` (line ~118, GET action switch)

- [ ] **Step 1: Add sealed-orders case to GET handler**

In the GET action switch (around line 118), add before the default case:

```typescript
case "sealed-orders": {
  const symbol = request.nextUrl.searchParams.get("symbol") || "";
  if (!/^[A-Z0-9]{2,20}$/.test(symbol)) {
    return NextResponse.json({ error: "Invalid symbol" }, { status: 400 });
  }
  path = `${botPathPrefix}/sealed-orders?symbol=${symbol}`;
  break;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/app/api/bot/route.ts
git commit -m "feat(proxy): add sealed-orders action to bot API route"
```

---

## Chunk 2: Frontend Types + Data Fetching

### Task 4: SealedOrderData type

**Files:**
- Modify: `frontend/app/bot/bot-types.ts`

- [ ] **Step 1: Add SealedOrderData interface**

Add at end of file:

```typescript
export interface SealedOrderData {
  trade_id: string;
  symbol: string;
  position_side: "LONG" | "SHORT" | "BOTH";
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  take_profit_2: number;
  sl_quantity: number;
  tp1_quantity: number;
  tp2_quantity: number;
  tp1_filled: boolean;
  tp2_filled: boolean;
  sealed_at: string | null;
  sealed_by: string;
  setup_type: string;
  bot_name: string;
  confidence: number;
  entry_time: number | null;
  position_size_usdt: number;
  quantity: number;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/app/bot/bot-types.ts
git commit -m "feat(types): add SealedOrderData interface"
```

---

### Task 5: Sealed order fetching in analysis page

**Files:**
- Modify: `frontend/app/analysis/page.tsx` (lines 71, 87-97)

- [ ] **Step 1: Add sealedOrders state**

After `selectedSymbol` state (line 71), add:

```typescript
const [sealedOrders, setSealedOrders] = useState<SealedOrderData[] | null>(null);
```

Add import at top:
```typescript
import type { SealedOrderData } from "@/app/bot/bot-types";
```

- [ ] **Step 2: Add sealed order fetch useEffect**

After the botStatus fetch useEffect (after line 97), add:

```typescript
useEffect(() => {
  if (!selectedSymbol) return;
  const fetchSealed = async () => {
    try {
      const res = await fetch(`/api/bot?action=sealed-orders&symbol=${selectedSymbol}`);
      if (res.ok) {
        const data = await res.json();
        setSealedOrders(data.seals?.length ? data.seals : null);
      } else {
        setSealedOrders(null);
      }
    } catch {
      setSealedOrders(null);
    }
  };
  fetchSealed();
  const iv = setInterval(fetchSealed, 15_000);
  return () => clearInterval(iv);
}, [selectedSymbol]);
```

- [ ] **Step 3: Pass sealedOrders to FinancialChart**

Find FinancialChart usage (line ~567-571) and add prop:

```typescript
<FinancialChart
  symbol={selectedSymbol}
  interval={chartInterval}
  enabledIndicators={enabledIndicators}
  sealedOrders={sealedOrders}
/>
```

- [ ] **Step 4: Commit**

```bash
git add frontend/app/analysis/page.tsx
git commit -m "feat(analysis): fetch and pass sealed orders to chart"
```

---

## Chunk 3: Chart Position Overlay

### Task 6: PositionOverlay.ts — price line management

**Files:**
- Create: `frontend/components/chart/PositionOverlay.ts`

- [ ] **Step 1: Create PositionOverlay module**

```typescript
import type { ISeriesApi, IPriceLine, CreatePriceLineOptions } from "lightweight-charts";
import { LineStyle } from "lightweight-charts";

export interface SealOverlayData {
  entry: number;
  tp1: number;
  tp2: number;
  sl: number;
  side: "LONG" | "SHORT" | "BOTH";
  tp1Filled: boolean;
  tp2Filled: boolean;
}

export function addPositionOverlay(
  series: ISeriesApi<"Candlestick">,
  data: SealOverlayData
): IPriceLine[] {
  const lines: IPriceLine[] = [];
  const isLong = data.side !== "SHORT";

  // Entry line
  lines.push(
    series.createPriceLine({
      price: data.entry,
      color: "#ffffff",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: `ENTRY $${data.entry.toLocaleString()}`,
    })
  );

  // TP1 line
  if (!data.tp1Filled) {
    const tp1Pct = isLong
      ? ((data.tp1 - data.entry) / data.entry) * 100
      : ((data.entry - data.tp1) / data.entry) * 100;
    lines.push(
      series.createPriceLine({
        price: data.tp1,
        color: "#00ff88",
        lineWidth: 2,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: `TP1 $${data.tp1.toLocaleString()} (+${tp1Pct.toFixed(2)}%)`,
      })
    );
  } else {
    lines.push(
      series.createPriceLine({
        price: data.tp1,
        color: "#666666",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `TP1 (FILLED)`,
      })
    );
  }

  // TP2 line
  if (!data.tp2Filled) {
    const tp2Pct = isLong
      ? ((data.tp2 - data.entry) / data.entry) * 100
      : ((data.entry - data.tp2) / data.entry) * 100;
    lines.push(
      series.createPriceLine({
        price: data.tp2,
        color: "#00cc66",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: `TP2 $${data.tp2.toLocaleString()} (+${tp2Pct.toFixed(2)}%)`,
      })
    );
  } else {
    lines.push(
      series.createPriceLine({
        price: data.tp2,
        color: "#666666",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `TP2 (FILLED)`,
      })
    );
  }

  // SL line
  const slPct = isLong
    ? ((data.entry - data.sl) / data.entry) * 100
    : ((data.sl - data.entry) / data.entry) * 100;
  lines.push(
    series.createPriceLine({
      price: data.sl,
      color: "#ff3366",
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      axisLabelVisible: true,
      title: `SL $${data.sl.toLocaleString()} (-${slPct.toFixed(2)}%)`,
    })
  );

  return lines;
}

export function removePositionOverlay(
  series: ISeriesApi<"Candlestick">,
  lines: IPriceLine[]
): void {
  for (const line of lines) {
    try {
      series.removePriceLine(line);
    } catch {
      // Line may already be removed if series was recreated
    }
  }
}

export function drawZoneFills(
  ctx: CanvasRenderingContext2D,
  chart: { priceToCoordinate: (price: number) => number | null },
  data: SealOverlayData,
  width: number
): void {
  const entryY = chart.priceToCoordinate(data.entry);
  const tp1Y = chart.priceToCoordinate(data.tp1);
  const tp2Y = chart.priceToCoordinate(data.tp2);
  const slY = chart.priceToCoordinate(data.sl);

  if (entryY == null || slY == null) return;

  // Profit zone (entry to TP2)
  if (tp2Y != null) {
    ctx.fillStyle = "rgba(0, 255, 136, 0.04)";
    const top = Math.min(entryY, tp2Y);
    const height = Math.abs(tp2Y - entryY);
    ctx.fillRect(0, top, width, height);
  }

  // Risk zone (entry to SL)
  ctx.fillStyle = "rgba(255, 51, 102, 0.04)";
  const riskTop = Math.min(entryY, slY);
  const riskHeight = Math.abs(slY - entryY);
  ctx.fillRect(0, riskTop, width, riskHeight);
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/chart/PositionOverlay.ts
git commit -m "feat(chart): add PositionOverlay price line management + zone fills"
```

---

### Task 7: Integrate overlay into FinancialChart

**Files:**
- Modify: `frontend/components/FinancialChart.tsx` (lines 45-56 props, 75 candleSeriesRef, 373-464 init)

- [ ] **Step 1: Add sealedOrders to props interface**

At line ~45-56 (FinancialChartProps), add:

```typescript
sealedOrders?: SealedOrderData[] | null;
```

Add import:
```typescript
import type { SealedOrderData } from "@/app/bot/bot-types";
import { addPositionOverlay, removePositionOverlay, drawZoneFills, type SealOverlayData } from "./chart/PositionOverlay";
import type { IPriceLine } from "lightweight-charts";
```

- [ ] **Step 2: Add ref for tracking price lines**

After candleSeriesRef (line 75), add:

```typescript
const positionLinesRef = useRef<IPriceLine[]>([]);
```

- [ ] **Step 3: Add useEffect for position overlay**

After the existing chart init useEffect (after line ~464), add:

```typescript
// Position overlay — sealed order price lines
useEffect(() => {
  const series = candleSeriesRef.current;
  if (!series) return;

  // Cleanup old lines
  removePositionOverlay(series, positionLinesRef.current);
  positionLinesRef.current = [];

  if (!sealedOrders?.length) return;

  // Add lines for each seal (supports hedge mode)
  for (const seal of sealedOrders) {
    const overlayData: SealOverlayData = {
      entry: seal.entry_price,
      tp1: seal.take_profit_1,
      tp2: seal.take_profit_2,
      sl: seal.stop_loss,
      side: seal.position_side as "LONG" | "SHORT" | "BOTH",
      tp1Filled: seal.tp1_filled,
      tp2Filled: seal.tp2_filled,
    };
    const newLines = addPositionOverlay(series, overlayData);
    positionLinesRef.current.push(...newLines);
  }

  return () => {
    if (candleSeriesRef.current) {
      removePositionOverlay(candleSeriesRef.current, positionLinesRef.current);
      positionLinesRef.current = [];
    }
  };
}, [sealedOrders]);
```

- [ ] **Step 4: Commit**

```bash
git add frontend/components/FinancialChart.tsx
git commit -m "feat(chart): integrate position overlay with sealed order price lines"
```

---

## Chunk 4: Position Info Bar Component

### Task 8: PositionInfoBar component

**Files:**
- Create: `frontend/components/PositionInfoBar.tsx`

- [ ] **Step 1: Create the component**

```typescript
"use client";

import type { SealedOrderData } from "@/app/bot/bot-types";

interface PositionInfoBarProps {
  seals: SealedOrderData[];
}

export function PositionInfoBar({ seals }: PositionInfoBarProps) {
  if (!seals.length) return null;

  return (
    <div className="space-y-2 mb-3">
      {seals.map((seal) => (
        <SingleSealBar key={seal.trade_id} seal={seal} />
      ))}
    </div>
  );
}

function SingleSealBar({ seal }: { seal: SealedOrderData }) {
  const isLong = seal.position_side !== "SHORT";
  const posSize = seal.position_size_usdt;

  // Risk at SL
  const riskUsdt = isLong
    ? (seal.entry_price - seal.stop_loss) * seal.sl_quantity
    : (seal.stop_loss - seal.entry_price) * seal.sl_quantity;
  const riskPct = posSize > 0 ? (riskUsdt / posSize) * 100 : 0;

  // Profit at TP1
  const tp1Profit = isLong
    ? (seal.take_profit_1 - seal.entry_price) * seal.tp1_quantity
    : (seal.entry_price - seal.take_profit_1) * seal.tp1_quantity;
  const tp1Pct = posSize > 0 ? (tp1Profit / posSize) * 100 : 0;

  // Profit at TP2
  const tp2Profit = isLong
    ? (seal.take_profit_2 - seal.entry_price) * seal.tp2_quantity
    : (seal.entry_price - seal.take_profit_2) * seal.tp2_quantity;
  const tp2Pct = posSize > 0 ? (tp2Profit / posSize) * 100 : 0;

  const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const fmtPrice = (n: number) =>
    n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 8 });

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs font-mono">
      {/* Header row */}
      <div className="flex items-center gap-3 mb-2 flex-wrap">
        <span
          className={`px-2 py-0.5 rounded text-xs font-bold ${
            isLong
              ? "bg-[#00ff88]/10 text-[#00ff88]"
              : "bg-[#ff3366]/10 text-[#ff3366]"
          }`}
        >
          {isLong ? "LONG" : "SHORT"}
        </span>
        <span className="text-white font-semibold">{seal.symbol}</span>
        <span className="text-slate-400">Bot: {seal.bot_name}</span>
        <span className="text-slate-400">Algo: {seal.setup_type}</span>
        {seal.confidence > 0 && (
          <span className="text-cyan-400">{(seal.confidence * 100).toFixed(0)}%</span>
        )}
        <span className="ml-auto text-slate-500 flex items-center gap-1">
          SEALED <span className="text-amber-400">🔒</span>
        </span>
      </div>

      {/* Details row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-300">
        <div>
          <span className="text-slate-500">Entry: </span>
          <span className="text-white">${fmtPrice(seal.entry_price)}</span>
        </div>
        <div>
          <span className="text-slate-500">Size: </span>
          <span>{fmt(seal.quantity)} ({fmt(posSize)} USDT)</span>
        </div>
        <div>
          <span className="text-slate-500">SL: </span>
          <span className="text-[#ff3366]">
            ${fmtPrice(seal.stop_loss)} (-${fmt(riskUsdt)} / -{fmt(riskPct)}%)
          </span>
        </div>
        <div>
          <span className="text-slate-500">TP1: </span>
          <span className={seal.tp1_filled ? "text-slate-500 line-through" : "text-[#00ff88]"}>
            ${fmtPrice(seal.take_profit_1)} (+${fmt(tp1Profit)} / +{fmt(tp1Pct)}%)
            {seal.tp1_filled && " ✓"}
          </span>
        </div>
        <div className="sm:col-start-4">
          <span className="text-slate-500">TP2: </span>
          <span className={seal.tp2_filled ? "text-slate-500 line-through" : "text-[#00cc66]"}>
            ${fmtPrice(seal.take_profit_2)} (+${fmt(tp2Profit)} / +{fmt(tp2Pct)}%)
            {seal.tp2_filled && " ✓"}
          </span>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/PositionInfoBar.tsx
git commit -m "feat(ui): add PositionInfoBar component for sealed order display"
```

---

### Task 9: Add PositionInfoBar to analysis page

**Files:**
- Modify: `frontend/app/analysis/page.tsx` (Chart tab, line ~514-574)

- [ ] **Step 1: Import PositionInfoBar**

```typescript
import { PositionInfoBar } from "@/components/PositionInfoBar";
```

- [ ] **Step 2: Add PositionInfoBar above the chart in Chart tab**

Inside the Chart tab content (line ~515), before `<FinancialChart>`, add:

```typescript
{sealedOrders && sealedOrders.length > 0 && (
  <PositionInfoBar seals={sealedOrders} />
)}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/app/analysis/page.tsx
git commit -m "feat(analysis): add PositionInfoBar above chart for sealed positions"
```

---

### Task 10: Visual verification + final commit

- [ ] **Step 1: Verify frontend builds**

Run: `cd frontend && npx next build 2>&1 | tail -20`

- [ ] **Step 2: Verify imports work**

Run: `cd ai-engine && python -c "from src.api.endpoints.setups import router; print('OK')"`

- [ ] **Step 3: Final commit if needed**

```bash
git add -A && git status
# Only commit if there are changes
```

---

## Dependency Graph

```
Task 1 (DB query) ──→ Task 2 (API endpoint) ──→ Task 3 (frontend proxy)
                                                       │
Task 4 (types) ────────────────────────────────────────┤
                                                       ↓
                                              Task 5 (data fetch in page)
                                                       │
Task 6 (PositionOverlay.ts) ───────────────────────────┤
                                                       ↓
                                              Task 7 (chart integration)
                                                       │
Task 8 (PositionInfoBar) ─────────────────────→ Task 9 (add to page)
                                                       │
                                                       ↓
                                              Task 10 (verify)
```

**Parallelizable:** Tasks 1-3 (backend) can run in parallel with Tasks 4+6+8 (frontend types/components). Task 5 depends on 3+4. Task 7 depends on 5+6. Task 9 depends on 5+8.
