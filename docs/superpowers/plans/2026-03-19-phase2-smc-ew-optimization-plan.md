# Phase 2: SMC+EW Optimization — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enrich /scan with SMC zone coordinates, add FVG chart overlay, backtest presets, live setup scanner on indicators page, and optimize agent pipeline data flow.

**Architecture:** TechnicalAnalyst._run_indicators() returns raw zone coordinates → /scan endpoint includes them in response → frontend draws FVG zones on canvas + shows setup scanner panel. Backtest gets one-click presets. No backend .NET changes.

**Tech Stack:** Python 3.12 (FastAPI), Next.js 16, React 19, TypeScript, lightweight-charts canvas overlay

**Spec:** `docs/superpowers/specs/2026-03-19-phase2-smc-ew-optimization-design.md`

---

## Chunk 1: AI Engine — Zone Coordinates Extraction

### Task 1: Add _extract_zone_coordinates to TechnicalAnalyst

**Files:**
- Modify: `ai-engine/src/agents/technical_analyst.py`

- [ ] **Step 1: Read the file, find _run_indicators method**

Find where OB, FVG, Breaker raw lists are computed. They are available as local variables inside `_run_indicators()` before being reduced to counts.

- [ ] **Step 2: Add _extract_zone_coordinates method**

Add after `_run_indicators()`:

```python
def _extract_zone_coordinates(self, ob_result: dict, fvg_result: dict, breaker_result: dict, candles: list) -> list[dict]:
    """Extract drawable zone coordinates from raw indicator results."""
    zones = []

    # Order Blocks
    for subtype, key in [("bullish", "bullish_obs"), ("bearish", "bearish_obs")]:
        for ob in ob_result.get(key, []):
            idx = ob.get("index", 0)
            candle_date = ""
            if idx < len(candles):
                c = candles[idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "order_block",
                "subtype": subtype,
                "high": float(ob.get("high", 0)),
                "low": float(ob.get("low", 0)),
                "candle_date": str(candle_date),
                "is_mitigated": ob.get("mitigated", False),
            })

    # FVG — C1+C2 FIX: map top→high, bottom→low; index→candle_date
    for subtype, key in [("bullish", "bullish_fvgs"), ("bearish", "bearish_fvgs")]:
        for fvg in fvg_result.get(key, []):
            idx = fvg.get("index", 0)
            candle_date = ""
            if idx < len(candles):
                c = candles[idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "fvg",
                "subtype": subtype,
                "high": float(fvg.get("top", fvg.get("high", 0))),
                "low": float(fvg.get("bottom", fvg.get("low", 0))),
                "candle_date": str(candle_date),
            })

    # Breaker Blocks
    for subtype, key in [("bullish", "bullish_breakers"), ("bearish", "bearish_breakers")]:
        for bb in breaker_result.get(key, []):
            idx = bb.get("index", 0)
            candle_date = ""
            if idx < len(candles):
                c = candles[idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "breaker_block",
                "subtype": subtype,
                "high": float(bb.get("high", 0)),
                "low": float(bb.get("low", 0)),
                "candle_date": str(candle_date),
                "is_mitigated": bb.get("mitigated", False),
            })

    return zones
```

- [ ] **Step 3: Call it inside _run_indicators, return zones in result**

Find where `_run_indicators` returns its result dict. Add zones:

```python
# At end of _run_indicators, before return:
zones = self._extract_zone_coordinates(ob_result, fvg_result, breaker_result, candles)
result["zones"] = zones
```

Note: `candles` must be passed through or accessible. Check if the candle list is available in scope.

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/agents/technical_analyst.py
git commit -m "feat(agent): add zone coordinate extraction for chart overlay"
```

---

### Task 2: Enrich /scan endpoint with zones + wave_points

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py`

- [ ] **Step 1: Read the /scan endpoint**

Find where setup results are built. The TechnicalAnalyst result should now include `zones`.

- [ ] **Step 2: Pass zones through to response**

In the setup dict construction, add:

```python
# If the analysis result includes zones, pass them through
"zones": analysis_result.get("zones", []),
"wave_points": analysis_result.get("wave_points", []),
```

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py
git commit -m "feat(api): include SMC zones and wave points in /scan response"
```

---

## Chunk 2: Frontend — FVG Drawing + Types

### Task 3: Add ScanZone type and update ScanSetup

**Files:**
- Modify: `frontend/app/bot/bot-types.ts` (or wherever ScanSetup is defined)
- Check: `frontend/app/analysis/page.tsx` for ScanSetup interface

- [ ] **Step 1: Find where ScanSetup type is defined**

Search for `ScanSetup` interface in analysis/page.tsx or bot-types.ts.

- [ ] **Step 2: Add ScanZone type and extend ScanSetup**

```typescript
export interface ScanZone {
  type: "order_block" | "fvg" | "breaker_block";
  subtype: "bullish" | "bearish";
  high: number;
  low: number;
  candle_date: string;
  is_mitigated?: boolean;
}

export interface WavePoint {
  label: string;
  price: number;
  time: string;
}

// Add to existing ScanSetup:
// zones?: ScanZone[];
// wave_points?: WavePoint[];
```

- [ ] **Step 3: Commit**

```bash
git add frontend/app/analysis/page.tsx frontend/app/bot/bot-types.ts
git commit -m "feat(types): add ScanZone and WavePoint types, extend ScanSetup"
```

---

### Task 4: Add FVG drawing to IndicatorOverlays.ts

**Files:**
- Modify: `frontend/components/chart/IndicatorOverlays.ts`

- [ ] **Step 1: Read the file, find drawIndicatorOverlays function**

- [ ] **Step 2: Add scanZones to OverlayIndicatorData**

```typescript
// Add to OverlayIndicatorData interface:
scanZones?: ScanZone[];
```

- [ ] **Step 3: Add FVG drawing logic after existing OB/Breaker drawing**

After the Order Block drawing section, add:

```typescript
// Draw FVG zones from scan data
const scanZones = data.scanZones || [];
const fvgZones = scanZones.filter(z => z.type === "fvg");
for (const fvg of fvgZones) {
  const xDate = xForDateLocal(fvg.candle_date, series);
  if (xDate == null) continue;
  const yHigh = series.priceToCoordinate(fvg.high);
  const yLow = series.priceToCoordinate(fvg.low);
  if (yHigh == null || yLow == null) continue;

  const xRight = xDate + xRightForBlocks;

  // Fill
  ctx.fillStyle = fvg.subtype === "bullish"
    ? "rgba(0, 255, 136, 0.08)"
    : "rgba(255, 51, 102, 0.08)";
  ctx.fillRect(xDate, Math.min(yHigh, yLow), xRight - xDate, Math.abs(yLow - yHigh));

  // Dashed border
  ctx.strokeStyle = fvg.subtype === "bullish" ? "rgba(0,255,136,0.25)" : "rgba(255,51,102,0.25)";
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(xDate, Math.min(yHigh, yLow), xRight - xDate, Math.abs(yLow - yHigh));
  ctx.setLineDash([]);

  // Label
  ctx.font = "10px monospace";
  ctx.fillStyle = fvg.subtype === "bullish" ? "#00ff88" : "#ff3366";
  ctx.fillText("FVG", xDate + 4, Math.min(yHigh, yLow) + 12);
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/components/chart/IndicatorOverlays.ts
git commit -m "feat(chart): add FVG zone drawing from scan data"
```

---

### Task 5: Pass scan zones to IndicatorOverlays from FinancialChart

**Files:**
- Modify: `frontend/components/FinancialChart.tsx`

- [ ] **Step 1: Find where drawIndicatorOverlays is called**

- [ ] **Step 2: Pass scanZones from sealedOrders scan data**

When scan results are available (from analysis page or indicators page), pass zones to the overlay:

```typescript
// In the indicator overlay drawing call, add scanZones:
drawIndicatorOverlays(ctx, {
  // ... existing data
  scanZones: scanZones || [],
});
```

The `scanZones` can come from the analysis page scan result (passed as prop) or from a new fetch.

- [ ] **Step 3: Commit**

```bash
git add frontend/components/FinancialChart.tsx
git commit -m "feat(chart): pass scan zones to indicator overlay drawing"
```

---

## Chunk 3: Backtest Presets + Setup Scanner

### Task 6: Add backtest presets

**Files:**
- Modify: `frontend/app/backtest/BacktestSettings.tsx` (or equivalent)

- [ ] **Step 1: Read the file, find strategy selection UI**

- [ ] **Step 2: Add preset buttons**

```typescript
const PRESETS = [
  {
    name: "EW+SMC Conservative",
    strategy: "elliott-smc",
    params: { length1: "4", length2: "8", length3: "16", obLookback: "50", fvgLookback: "50", minConfidence: "0.65", minRiskReward: "2.0" },
    requiresPro: true,
  },
  {
    name: "Pure SMC Aggressive",
    strategy: "market-structure",
    params: { zigZagLength: "10", fibFactor: "0.5", minConfidence: "0.45", minRiskReward: "1.5" },
    requiresPro: true,
  },
  {
    name: "S/R Basic",
    strategy: "support-resistance",
    params: { atrLength: "14", multiplicativeFactor: "2.0", extendLast: "true" },
    requiresPro: false,
  },
];
```

Add preset buttons above the parameter form:

```typescript
<div className="flex gap-2 mb-4">
  {PRESETS.map(p => (
    <button
      key={p.name}
      onClick={() => {
        if (p.requiresPro && !isPaid) {
          // show upgrade modal
          return;
        }
        setStrategy(p.strategy);
        Object.entries(p.params).forEach(([k, v]) => updateParameter(k, v));
      }}
      className={`px-3 py-1.5 rounded text-xs border transition ${
        p.requiresPro && !isPaid
          ? "border-white/5 text-slate-600 cursor-not-allowed"
          : "border-white/10 text-white hover:bg-white/5"
      }`}
    >
      {p.requiresPro && !isPaid && "🔒 "}{p.name}
    </button>
  ))}
</div>
```

- [ ] **Step 3: Commit**

```bash
git add frontend/app/backtest/
git commit -m "feat(backtest): add EW+SMC, Pure SMC, S/R preset buttons"
```

---

### Task 7: Create SetupScannerPanel component

**Files:**
- Create: `frontend/components/SetupScannerPanel.tsx`

- [ ] **Step 1: Create the component**

```typescript
"use client";

import { useState, useEffect } from "react";
import { useTradingContext } from "@/contexts/TradingContext";

interface Setup {
  setup_type: string;
  direction: string;
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  risk_reward: number;
  confidence: number;
  score: number;
  reasoning: string[];
}

export function SetupScannerPanel() {
  const { selectedSymbol, selectedTimeframe, navigateToChart } = useTradingContext();
  const [setups, setSetups] = useState<Setup[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastScan, setLastScan] = useState<string | null>(null);

  const scan = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/bot?action=scan&symbol=${selectedSymbol}&timeframe=${selectedTimeframe}`
      );
      if (res.ok) {
        const data = await res.json();
        setSetups(data.setups || []);
        setLastScan(new Date().toLocaleTimeString());
      }
    } catch { /* silent */ }
    setLoading(false);
  };

  // Auto-scan on symbol/tf change
  useEffect(() => {
    scan();
  }, [selectedSymbol, selectedTimeframe]);

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white">Active Setups</h3>
        <div className="flex items-center gap-2">
          {lastScan && <span className="text-xs text-slate-500">Last: {lastScan}</span>}
          <button
            onClick={scan}
            disabled={loading}
            className="px-2 py-1 text-xs bg-cyan-500/10 text-cyan-400 rounded hover:bg-cyan-500/20 disabled:opacity-50"
          >
            {loading ? "Scanning..." : "Scan"}
          </button>
        </div>
      </div>

      {setups.length === 0 && !loading && (
        <div className="text-xs text-slate-500 text-center py-4">
          No setups detected for {selectedSymbol} / {selectedTimeframe}
        </div>
      )}

      <div className="space-y-2">
        {setups.map((s, i) => (
          <div key={i} className="flex items-center gap-3 px-2 py-2 rounded hover:bg-white/[0.03] text-xs">
            <span className={`px-1.5 py-0.5 rounded font-bold ${
              s.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
            }`}>
              {s.direction}
            </span>
            <span className="text-white">{s.setup_type}</span>
            <span className="text-slate-400">{(s.confidence * 100).toFixed(0)}%</span>
            <span className="text-slate-400">R:R {s.risk_reward.toFixed(1)}</span>
            <span className="text-slate-500">Entry: ${s.entry_price.toLocaleString()}</span>
            <button
              onClick={() => navigateToChart(selectedSymbol, selectedTimeframe)}
              className="ml-auto text-cyan-400 hover:text-cyan-300"
            >
              Chart →
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/SetupScannerPanel.tsx
git commit -m "feat(ui): add SetupScannerPanel for live EW+SMC setup detection"
```

---

### Task 8: Add SetupScannerPanel to indicators page

**Files:**
- Modify: `frontend/app/indicators/IndicatorsClient.tsx`

- [ ] **Step 1: Read the file, find the layout**

- [ ] **Step 2: Add SetupScannerPanel below chart or in sidebar**

```typescript
import { SetupScannerPanel } from "@/components/SetupScannerPanel";

// In the JSX, add below chart or in right panel:
<SetupScannerPanel />
```

- [ ] **Step 3: Commit**

```bash
git add frontend/app/indicators/
git commit -m "feat(indicators): add live setup scanner panel"
```

---

## Chunk 4: Verification + Push

### Task 9: Verify + push

- [ ] **Step 1: Run AI engine tests**

```bash
cd ai-engine && python -m pytest tests/ -v 2>&1 | tail -10
```

- [ ] **Step 2: Verify imports**

```bash
cd ai-engine && python -c "from src.agents.technical_analyst import TechnicalAnalystAgent; print('OK')"
```

- [ ] **Step 3: Push**

```bash
git push origin main
```

---

## Dependency Graph

```
Task 1 (zone extraction) → Task 2 (enrich /scan)
                                    ↓
Task 3 (types) ─────────→ Task 4 (FVG drawing) → Task 5 (chart integration)
                                                          ↓
Task 6 (presets) ────────────────────────────────→ Task 8 (indicators page)
Task 7 (scanner panel) ─────────────────────────→ Task 8
                                                          ↓
                                                   Task 9 (verify)
```

**Parallelizable:** Tasks 1+3+6+7 can all start in parallel (independent files). Task 2 depends on 1. Task 4 depends on 3. Task 5 depends on 4. Task 8 depends on 7.
