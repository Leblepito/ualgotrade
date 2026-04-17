# Phase 2: SMC+EW Optimization — Indicators, Backtest & Agent Pipeline

**Date:** 2026-03-19
**Status:** Approved
**Author:** Claude + User consensus
**Phase:** 2 of 5

---

## Problem

SMC (Smart Money Concepts) and Elliott Wave indicators are detected by the AI engine but:
1. `/scan` endpoint doesn't return Order Block/FVG zone coordinates for chart overlay
2. Backtest page has no SMC+EW preset — users must manually enter parameters
3. FVG drawing is missing from chart overlays (only OB/Breaker from backend)
4. `/indicators` and `/backtest` pages don't share scan results with `/analysis`
5. Agent pipeline sub-agents run but results aren't surfaced in indicators UI

## Solution

1. **Enrich /scan response** with SMC zone geometry (OB high/low, FVG top/bottom coordinates)
2. **Add FVG overlay drawing** to IndicatorOverlays.ts
3. **Add backtest presets** for Elliott+SMC strategy with one-click configuration
4. **Connect indicators page to live scan** — show scored setups from agent pipeline
5. **Optimize agent sub-task data sharing** — TechnicalAnalyst returns zone coordinates for frontend

---

## 1. Enrich /scan Response with SMC Zone Coordinates

### Current
`/scan` returns setups with `smc_context` and `wave_context` metadata but no drawable coordinates.

### Change
Add `zones` array to each setup response:

```json
{
  "setups": [{
    "setup_type": "wave3_ob_entry",
    "direction": "LONG",
    "entry_price": 42500.50,
    "zones": [
      {
        "type": "order_block",
        "subtype": "bullish",
        "high": 42600.0,
        "low": 42300.0,
        "candle_date": "2026-03-19T12:00:00Z",
        "is_mitigated": false
      },
      {
        "type": "fvg",
        "subtype": "bullish",
        "high": 42800.0,
        "low": 42500.0,
        "candle_date": "2026-03-19T13:00:00Z"
      },
      {
        "type": "breaker_block",
        "subtype": "bearish",
        "high": 43100.0,
        "low": 42900.0,
        "candle_date": "2026-03-19T10:00:00Z",
        "is_mitigated": true
      }
    ],
    "wave_points": [
      {"label": "1", "price": 41000.0, "time": "2026-03-18T08:00:00Z"},
      {"label": "2", "price": 41500.0, "time": "2026-03-18T16:00:00Z"},
      {"label": "3", "price": 43000.0, "time": "2026-03-19T12:00:00Z"}
    ]
  }]
}
```

### Implementation
- Modify `ai-engine/src/agents/technical_analyst.py` `_run_indicators()` to return zone coordinates
- Modify `/scan` endpoint in `setups.py` to include zones in response
- No new endpoints needed — enriches existing data

### C1 FIX: Field name mapping in `_extract_zone_coordinates()`
FVG detector returns `top`/`bottom`, not `high`/`low`. Explicitly map:
```python
"high": fvg.get("top", fvg.get("high", 0)),
"low":  fvg.get("bottom", fvg.get("low", 0)),
```

### C2 FIX: FVG zones need `candle_date`
FVG detector returns `index` (candle index) but no timestamp. `_extract_zone_coordinates()` receives the candle list and maps `index` to timestamp:
```python
def _extract_zone_coordinates(self, ob_result, fvg_result, breaker_result, candles):
    zones = []
    for fvg in fvg_result.get("bullish_fvgs", []) + fvg_result.get("bearish_fvgs", []):
        idx = fvg.get("index", 0)
        candle_date = candles[idx].get("open_time", "") if idx < len(candles) else ""
        zones.append({
            "type": "fvg",
            "subtype": "bullish" if fvg in fvg_result.get("bullish_fvgs", []) else "bearish",
            "high": fvg.get("top", fvg.get("high", 0)),
            "low": fvg.get("bottom", fvg.get("low", 0)),
            "candle_date": candle_date,
        })
    # ... similar for OB and Breaker
    return zones
```

### W3 FIX: Extract raw zone lists before they're discarded
`_extract_zone_coordinates()` must be called inside `_run_indicators()` where raw lists (`bullish_obs`, `bearish_fvgs`, etc.) are still available — NOT after `analyze()` which only returns counts.

---

## 2. FVG Overlay Drawing

### Current
`IndicatorOverlays.ts` draws Order Blocks and Breaker Blocks but NOT Fair Value Gaps.

### Change
Add FVG drawing logic (similar to Order Block boxes):

```typescript
// In drawIndicatorOverlays()
// FVG zones: semi-transparent boxes showing price gaps
for (const fvg of smcData.fairValueGaps || []) {
  const x = timeToX(fvg.candle_date);
  const yHigh = priceToY(fvg.high);
  const yLow = priceToY(fvg.low);
  ctx.fillStyle = fvg.subtype === "bullish"
    ? "rgba(0, 255, 136, 0.08)"  // green
    : "rgba(255, 51, 102, 0.08)"; // red
  ctx.fillRect(x, yHigh, xRight - x, yLow - yHigh);
  // Dashed border
  ctx.strokeStyle = fvg.subtype === "bullish" ? "#00ff8844" : "#ff336644";
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(x, yHigh, xRight - x, yLow - yHigh);
  ctx.setLineDash([]);
  // Label
  drawLabel(ctx, "FVG", x + 4, yHigh + 12, fvg.subtype === "bullish" ? "#00ff88" : "#ff3366");
}
```

### Data Source (C3 FIX)
**Option 1 is NOT viable** — backend's `MarketStructureResponse` and `IndicatorOverlays.ts` `OverlayIndicatorData` lack `fairValueGaps` field. Adding it requires backend .NET changes (protected).

**Use Option 2 only:** FVG data comes from `/scan` endpoint zones array. On the indicators page, trigger a scan when SMC overlay is enabled and render FVG zones from scan response. On the analysis page, zones come from the existing scan result.

Frontend changes:
- Add `fairValueGaps` field to a new `ScanZone` type (NOT to `MarketStructureResponse`)
- FVG drawing reads from scan zones, not from indicator endpoint
- `IndicatorOverlays.ts` receives zones via new optional `scanZones` param in `OverlayIndicatorData`

---

## 3. Backtest Presets for Elliott+SMC

### Current
Backtest page has a generic parameter form. The `elliott-smc` strategy exists in backend but no preset UI.

### Change
Add preset buttons above the parameter form:

```
[Quick Presets]
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ EW+SMC       │ │ Pure SMC     │ │ S/R Only     │
│ Conservative │ │ Aggressive   │ │ (Free)       │
└──────────────┘ └──────────────┘ └──────────────┘
```

**EW+SMC Conservative preset:**
```json
{
  "strategy": "elliott-smc",
  "parameters": {
    "length1": 4, "length2": 8, "length3": 16,
    "obLookback": 50, "fvgLookback": 50,
    "minConfidence": 0.65, "minRiskReward": 2.0
  }
}
```

**Pure SMC Aggressive preset:**
```json
{
  "strategy": "market-structure",
  "parameters": {
    "zigZagLength": 10, "fibFactor": 0.5,
    "minConfidence": 0.45, "minRiskReward": 1.5
  }
}
```

### Implementation
- Add `presets` array to `BacktestSettings.tsx`
- Preset click auto-fills form state
- Plan-gate: EW+SMC presets require Pro/Premium

---

## 4. Live Setup Scanner on Indicators Page

### Current
`/indicators` page shows chart with overlays but no scan results. `/analysis` has scan but `/indicators` doesn't.

### Change
Add a "Scan Setups" panel to indicators page that calls `/api/bot?action=scan`:

```
┌─ Active Setups ──────────────────────┐
│ 🟢 LONG BTCUSDT  Wave3+OB  78%     │
│    Entry: $42,500  R:R: 2.15        │
│    [View on Chart] [Backtest]       │
│                                      │
│ 🔴 SHORT ETHUSDT  SMC_OB   65%     │
│    Entry: $2,280   R:R: 1.8        │
│    [View on Chart] [Backtest]       │
└──────────────────────────────────────┘
```

- "View on Chart" uses `navigateToChart(symbol, timeframe)` from TradingContext
- "Backtest" navigates to `/backtest` with pre-filled parameters
- Auto-scans when symbol/timeframe changes
- Plan-gated: Pro/Premium only

---

## 5. Agent Pipeline Data Flow Optimization

### Current
TechnicalAnalyst sub-agents (_run_indicators + _run_patterns) compute zones but don't return coordinates to the frontend-consumable format.

### Change
Ensure `_run_indicators()` returns zone data in the format expected by the frontend:

```python
async def _run_indicators(self, symbol, candles):
    # ... existing indicator computation ...
    return {
        "rsi": rsi_result,
        "bollinger": bb_result,
        "order_blocks": ob_result,  # already computed
        "fvg": fvg_result,          # already computed
        "breaker_blocks": breaker_result,  # already computed
        # ADD: zone coordinates for frontend overlay
        "zones": self._extract_zone_coordinates(ob_result, fvg_result, breaker_result),
    }
```

The `_extract_zone_coordinates()` method formats OB/FVG/Breaker data into the `zones` format described in Section 1.

---

## 6. File Changes

### Modified Files (AI Engine)
- `ai-engine/src/agents/technical_analyst.py` — add `_extract_zone_coordinates()`, return zones
- `ai-engine/src/api/endpoints/setups.py` — enrich `/scan` response with zones + wave_points

### Modified Files (Frontend)
- `frontend/components/chart/IndicatorOverlays.ts` — add FVG drawing logic
- `frontend/app/backtest/BacktestSettings.tsx` — add preset buttons
- `frontend/app/indicators/IndicatorsClient.tsx` — add setup scanner panel

### New Files
- `frontend/components/SetupScannerPanel.tsx` — reusable setup scanner component (used on indicators + analysis)

### Protected
- `backend/**` — no .NET changes (FVG data sourced from scan, not indicator endpoint)
- `ai-engine/src/services/**` — seal/reconciliation untouched

---

## 8. Review Issues Resolution Log

| ID | Fix |
|----|-----|
| C1 | Explicit top→high, bottom→low mapping in _extract_zone_coordinates |
| C2 | Pass candle list to _extract_zone_coordinates, map index→candle_date |
| C3 | FVG data from /scan zones only, not backend indicator endpoint; new scanZones param |
| W1 | Update ScanSetup type to include zones and wave_points |
| W2 | Stringify preset values; validate param names against /strategies response |
| W3 | Call _extract_zone_coordinates inside _run_indicators before raw lists discarded |

---

## 7. Edge Cases

- **No setups found**: Scanner shows "No setups detected for current symbol/timeframe"
- **Free user**: Preset buttons for EW+SMC show lock icon, redirect to /pricing on click
- **Empty zones**: If scan returns setup without zones, overlay draws nothing (no error)
- **Mitigated Order Blocks**: Drawn with reduced opacity + strikethrough label
- **Multiple timeframes**: Zones drawn at the timeframe of the scan, not the chart TF (with sync warning from Phase 1)
