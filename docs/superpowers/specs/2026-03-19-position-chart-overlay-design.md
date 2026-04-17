# Position Chart Overlay — Sealed Order Visualization on Analysis Page

**Date:** 2026-03-19
**Status:** Approved (Rev 2 — review issues resolved)
**Author:** Claude + User consensus

---

## Problem

When users click on an open position in the Analysis page (/analysis), the chart shows the symbol's candles but no position context. Users cannot see Entry, TP1, TP2, SL levels on the chart. There is no way to see which bot/algorithm opened the position, the position size, risk at SL, or potential profit at TP.

## Solution

Add a read-only position overlay to the chart that displays sealed order levels (Entry, TP1, TP2, SL) as horizontal price lines, plus an info bar showing position details. Users cannot modify these values — they come from the immutable OrderSeal system.

---

## 1. API: Sealed Orders Endpoint

### AI Engine (FastAPI)

New endpoint in the bot/setups router:

```
GET /setups/bot/sealed-orders?symbol=BTCUSDT
```

**Database query:** JOINs `order_seal` with `active_trades` on `trade_id`:

```sql
SELECT os.*, at.setup_type, at.confidence, at.entry_time, at.position_size_usdt, at.quantity
FROM order_seal os
LEFT JOIN active_trades at ON os.trade_id = at.trade_id
WHERE os.symbol = $1 AND os.is_active = TRUE
```

**C-1 fix:** `bot_name` is derived from `setup_type` mapping (not a DB column):
```python
SETUP_TO_BOT = {
    "EW_WAVE_3": "EW-SMC Bot",
    "EW_WAVE_5": "EW-SMC Bot",
    "SMC_OB": "EW-SMC Bot",
    "HEDGE": "Hedge Bot",
    # fallback: setup_type itself
}
```

**C-2 fix:** Response is an **array** to support hedge mode (LONG + SHORT on same symbol):

```json
{
  "seals": [
    {
      "trade_id": "TEP-20260319-abc",
      "symbol": "BTCUSDT",
      "position_side": "LONG",
      "entry_price": 42500.0,
      "stop_loss": 41800.0,
      "take_profit_1": 43200.0,
      "take_profit_2": 44100.0,
      "sl_quantity": 0.5,
      "tp1_quantity": 0.3,
      "tp2_quantity": 0.2,
      "tp1_filled": false,
      "tp2_filled": false,
      "sealed_at": "2026-03-19T14:32:00Z",
      "sealed_by": "consensus",
      "setup_type": "EW_WAVE_3",
      "bot_name": "EW-SMC Bot",
      "confidence": 0.82,
      "entry_time": 1710855120,
      "position_size_usdt": 21250.0,
      "quantity": 0.5
    }
  ]
}
```

New DB query function:
```python
async def get_active_seals_by_symbol(self, symbol: str):
    """Returns all active seals for a symbol (supports hedge mode dual-seal)."""
    rows = await self.fetch(
        "SELECT * FROM order_seal WHERE symbol=$1 AND is_active=TRUE",
        symbol
    )
    return [self._row_to_seal(r) for r in rows]
```

### Frontend Proxy

```
GET /api/bot?action=sealed-orders&symbol=BTCUSDT
```

Proxies to AI Engine endpoint. Symbol parameter validated against `^[A-Z0-9]{2,20}$` regex before forwarding.

---

## 2. Chart Price Lines (Position Overlay)

Using lightweight-charts `ISeriesApi<"Candlestick">.createPriceLine()` API.

### Lines

| Level | Color | Style | Label |
|-------|-------|-------|-------|
| Entry | `#ffffff` (white) | Dashed | `ENTRY $42,500` |
| TP1 | `#00ff88` (green) | Solid | `TP1 $43,200 (+1.65%)` |
| TP2 | `#00cc66` (green dim) | Dotted | `TP2 $44,100 (+3.76%)` |
| SL | `#ff3366` (red) | Solid | `SL $41,800 (-1.65%)` |

### Behavior

- Lines appear when a position is selected AND has a sealed order
- Lines are removed when:
  - User selects a different symbol (no seal for that symbol)
  - Position is closed (seal deactivated)
  - Sealed order data clears
- TP1 line is dimmed/removed if `tp1_filled = true`
- TP2 line is dimmed/removed if `tp2_filled = true`
- Lines are **read-only** — no drag, no click-to-edit (native behavior of `createPriceLine`)
- Background zone fills (profit/risk areas) are drawn on the existing `overlayCanvasRef` canvas, NOT via `createPriceLine` (which only supports lines)

### Lifecycle (W-3 fix)

Price lines are managed in a `useEffect` that:
1. Waits for `candleSeriesRef.current` to be non-null (chart initialized)
2. Only creates lines when both `sealedOrder` data AND series are ready
3. Stores created `IPriceLine[]` in a ref
4. Cleanup function removes all lines via `series.removePriceLine(line)`
5. Tab switching does NOT unmount the chart (stays mounted for performance) — lines persist across tabs, removed only when data changes

```typescript
useEffect(() => {
  if (!candleSeriesRef.current || !sealedOrders?.length) {
    // Cleanup old lines if data cleared
    cleanupLines(linesRef.current);
    linesRef.current = [];
    return;
  }
  // Create new lines
  linesRef.current = addPositionOverlay(candleSeriesRef.current, sealedOrders);
  return () => cleanupLines(linesRef.current);
}, [sealedOrders, candleSeriesRef.current]);
```

### Implementation

New file `frontend/components/chart/PositionOverlay.ts`:

```typescript
import { ISeriesApi, IPriceLine, CreatePriceLineOptions, LineStyle } from "lightweight-charts";

interface SealOverlayData {
  entry: number;
  tp1: number;
  tp2: number;
  sl: number;
  side: "LONG" | "SHORT";
  tp1Filled: boolean;
  tp2Filled: boolean;
}

function addPositionOverlay(
  series: ISeriesApi<"Candlestick">,
  data: SealOverlayData
): IPriceLine[] { ... }

function removePositionOverlay(
  series: ISeriesApi<"Candlestick">,
  lines: IPriceLine[]
): void { ... }
```

### Zone Fills (Canvas)

Profit/risk zone fills are drawn on `overlayCanvasRef` (existing canvas in FinancialChart):
- Green semi-transparent fill between Entry and TP1/TP2
- Red semi-transparent fill between Entry and SL
- Drawn using `chart.timeScale().coordinateToLogical()` for price-to-pixel conversion
- Re-drawn on chart resize/scroll via existing `subscribeVisibleLogicalRangeChange`

---

## 3. Position Info Bar

Fixed bar above the chart when a sealed position is active.

### Layout

```
┌──────────────────────────────────────────────────────────────────┐
│ 🟢 LONG  BTCUSDT  │  Bot: EW-SMC  │  Algo: EW_WAVE_3  │  82%  │
├──────────────────────────────────────────────────────────────────┤
│ Entry: $42,500.00  │  Size: 0.5 BTC ($21,250)                   │
│ SL: $41,800 (-$350 / -1.65%)  │  TP1: $43,200 (+$210 / +0.99%) │
│ TP2: $44,100 (+$800 / +3.76%) │  Sealed: 2026-03-19 14:32  🔒  │
└──────────────────────────────────────────────────────────────────┘
```

Note: Leverage is sourced from `selectedPosition.leverage` (live Binance data, already available in analysis page state) — NOT from sealed data. Dropped from the info bar to avoid mixing immutable/mutable data sources.

### Calculations

```
// LONG position
risk_usdt = (entry_price - stop_loss) * sl_quantity
risk_pct = risk_usdt / position_size_usdt * 100

tp1_profit = (take_profit_1 - entry_price) * tp1_quantity
tp1_pct = tp1_profit / position_size_usdt * 100

tp2_profit = (take_profit_2 - entry_price) * tp2_quantity
tp2_pct = tp2_profit / position_size_usdt * 100

// SHORT position: reverse subtraction direction
risk_usdt = (stop_loss - entry_price) * sl_quantity
tp1_profit = (entry_price - take_profit_1) * tp1_quantity
```

### Component

New file `frontend/components/PositionInfoBar.tsx`:
- Takes `seals: SealedOrderData[]` as prop
- Pure presentational — no edit actions
- Responsive: stacks vertically on mobile
- Colors match the chart line colors
- "SEALED 🔒" badge indicates immutability

---

## 4. State Management (Analysis Page)

### New State

```typescript
const [sealedOrders, setSealedOrders] = useState<SealedOrderData[] | null>(null);
```

### New Type (bot-types.ts)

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
  sealed_at: string;
  sealed_by: string;
  setup_type: string;
  bot_name: string;
  confidence: number;
  entry_time: number;
  position_size_usdt: number;
  quantity: number;
}
```

### Data Flow

```
1. User clicks position card
   → setSelectedSymbol(pos.symbol)

2. Independent useEffect on selectedSymbol (15s interval)
   → fetch("/api/bot?action=sealed-orders&symbol=" + selectedSymbol)
   → setSealedOrders(response.seals)

3. Chart tab renders:
   → <FinancialChart> receives sealedOrders prop
   → useEffect creates price lines when series + data both ready
   → PositionInfoBar renders above chart

4. Symbol changes / no seal:
   → sealedOrders clears → useEffect cleanup removes old lines
   → PositionInfoBar hidden
```

### Refresh (W-5 fix)

Sealed order data refreshes via **independent** `setInterval(fetchSealedOrder, 15_000)` — not piggybacked on bot status poll. Known limitation: up to 15s staleness after TP fill before overlay updates.

---

## 5. Read-Only Enforcement

- No edit/modify buttons on PositionInfoBar
- No drag handles on chart price lines (native `createPriceLine` behavior)
- API endpoint is GET-only — no POST/PUT/DELETE
- "SEALED 🔒" indicator communicates immutability
- Symbol parameter validated with regex before API proxy

---

## 6. File Changes

### New Files
- `frontend/components/chart/PositionOverlay.ts` — price line management + zone fills
- `frontend/components/PositionInfoBar.tsx` — position info bar component
- `ai-engine/src/api/sealed_orders_router.py` — FastAPI endpoint (or add to existing bot router)

### Modified Files
- `frontend/app/analysis/page.tsx` — state, sealed order fetch, pass to chart
- `frontend/components/FinancialChart.tsx` — accept sealedOrders prop, useEffect for lines
- `frontend/app/api/bot/route.ts` — proxy sealed-orders action with symbol validation
- `frontend/app/bot/bot-types.ts` — add SealedOrderData type
- `ai-engine/src/services/db.py` — add get_active_seals_by_symbol query

### Protected (no changes)
- `backend/**` — untouched
- `ai-engine/src/services/order_seal.py` — untouched
- `ai-engine/src/services/reconciliation.py` — untouched

---

## 7. Edge Cases

- **No sealed order for symbol**: Info bar hidden, no price lines
- **Multiple seals (hedge mode)**: Show both LONG and SHORT overlays with different opacity/color tints
- **TP1 filled**: TP1 line becomes dashed gray + "(FILLED)" label
- **Position closed mid-view**: Next 15s refresh removes overlay
- **Very tight SL/TP (close to entry)**: Labels auto-offset via `axisLabelVisible: false` when too close
- **Mobile**: Info bar stacks vertically, smaller font
- **Chart series not ready**: useEffect waits for candleSeriesRef.current to be non-null
- **15s staleness**: Documented — overlay may show stale fill state for up to 15s

---

## 8. Review Issues Resolution Log

| ID | Severity | Fix |
|----|----------|-----|
| C-1 | CRITICAL | JOIN order_seal with active_trades; bot_name derived from setup_type mapping |
| C-2 | CRITICAL | Response is array (seals[]); new get_active_seals_by_symbol DB query |
| W-3 | WARNING | Price line lifecycle documented with useEffect dependency + cleanup |
| W-4 | WARNING | Types fixed: ISeriesApi<"Candlestick"> + IPriceLine |
| W-5 | WARNING | Independent 15s poll; staleness documented |
| S-1 | SUGGESTION | Leverage dropped from info bar (mixed data source concern) |
| S-2 | SUGGESTION | Zone fills via canvas overlay, not createPriceLine |
| S-3 | SUGGESTION | Symbol regex validation added to proxy |
