# Education Modules: MACD Mastery + Multi-Timeframe Analysis

**Date**: 2026-03-28
**Status**: Approved
**Author**: Claude (brainstorming session)

## Overview

Two new education modules for the School app, following the existing module pattern with an upgraded page.tsx + PageClient.tsx split for SEO metadata support. Static content (no AI-ENGINE dependency), reusable SVG chart component.

## Module 1: MACD Mastery

**Path**: `school/app/modules/macd-mastery/`
**Color**: Emerald (`from-emerald-400 to-teal-500`)
**Icon**: `MC`
**Level**: Intermediate

### Lessons

1. **MACD Nedir?** (Beginner)
   - EMA(12) = fast line, EMA(26) = slow line
   - MACD line = EMA(12) - EMA(26)
   - Signal line = EMA(MACD, 9)
   - Histogram = MACD - Signal (momentum visual)
   - Zero line significance
   - Interactive: SVG chart showing MACD components separately

2. **Crossover Stratejileri** (Intermediate)
   - Bullish crossover: MACD crosses above signal line
   - Bearish crossover: MACD crosses below signal line
   - Zero-line crossover: trend direction confirmation
   - False signals and filtering (volume, trend context)
   - Interactive: Chart with crossover points marked

3. **MACD Divergence** (Advanced)
   - Regular bullish divergence: price lower low, MACD higher low → reversal up
   - Regular bearish divergence: price higher high, MACD lower high → reversal down
   - Hidden bullish divergence: price higher low, MACD lower low → continuation up
   - Hidden bearish divergence: price lower high, MACD higher high → continuation down
   - Interactive: Price vs MACD comparison chart

4. **MACD + Diğer İndikatörler** (Advanced)
   - MACD + RSI: divergence confirmation, overbought/oversold filter
   - MACD + Bollinger Bands: squeeze + MACD crossover = breakout signal
   - MACD + Volume: volume spike confirms crossover strength
   - Combo strategy example with entry/exit rules
   - Interactive: Multi-indicator overlay

### Quiz (10 Questions)
Pattern recognition + formula knowledge. Questions cover:
- Component identification (what is the histogram?)
- Crossover direction (bullish vs bearish)
- Divergence type classification (regular vs hidden)
- Combo strategy logic
- Real scenario calculations

## Module 2: Multi-Timeframe Analysis

**Path**: `school/app/modules/multi-timeframe/`
**Color**: Blue/Indigo (`from-blue-400 to-indigo-500`)
**Icon**: `TF`
**Level**: Intermediate

### Lessons

1. **Timeframe Nedir?** (Beginner)
   - Timeframe definitions: 1m, 5m, 15m, 1h, 4h, 1D, 1W
   - Each TF's purpose: scalping, day trading, swing, position
   - Noise vs signal at different TFs
   - Table: TF → typical use case → hold time
   - Interactive: Same price data at different TF resolutions

2. **Top-Down Analysis** (Intermediate)
   - Start from highest TF (weekly/daily) for trend direction
   - Move to medium TF (4H/1H) for structure
   - Zoom to low TF (15m/5m) for entry precision
   - Rule: never trade against the higher TF trend
   - Interactive: Cascading TF zoom visualization

3. **Timeframe Alignment** (Intermediate)
   - Alignment = all TFs showing same direction → strong signal
   - Misalignment = conflicting signals → stay out or reduce size
   - Scoring: 3/3 TFs aligned = A+ setup, 2/3 = B, 1/3 = avoid
   - Real example: BTC daily bullish, 4H bullish, 1H pullback → entry zone
   - Interactive: Multi-TF signal alignment table

4. **Entry Timing** (Advanced)
   - Higher TF defines bias (long/short)
   - Lower TF defines entry trigger (crossover, pattern, S/R touch)
   - SL placement based on higher TF structure
   - TP targets from higher TF levels
   - Example: Daily uptrend → 4H pullback to support → 1H bullish candle = entry
   - Interactive: Entry scenario with marked levels

### Quiz (10 Questions)
Multi-TF chart comparison + strategy questions:
- TF selection for trading styles
- Top-down analysis order
- Alignment scoring
- Entry timing scenarios
- SL/TP placement logic

## Shared Component: InteractiveChart

**Path**: `school/components/InteractiveChart.tsx`
**Type**: SVG-based, no external dependencies

### Props
```typescript
interface InteractiveChartProps {
  mode: "candlestick" | "macd" | "multi-tf" | "divergence" | "combo";
  data: CandleData[];
  indicators?: IndicatorOverlay[];
  highlights?: ChartHighlight[];
  height?: number;
  showLegend?: boolean;
}
```

### Features
- Candlestick rendering (green/red bodies, wicks)
- MACD subplot (MACD line, signal line, histogram bars)
- Multi-TF comparison (side-by-side mini charts)
- Highlight zones (crossover points, divergence lines, entry/exit markers)
- Responsive width, fixed aspect ratio
- Dark theme native (slate backgrounds, cyan/emerald/rose accents)
- Hardcoded sample data arrays (no API calls)

## File Structure
```
school/app/modules/
├── macd-mastery/
│   ├── page.tsx           # metadata export + MACDMasteryClient wrapper
│   └── PageClient.tsx     # "use client" — lessons, quiz, chart integration
└── multi-timeframe/
    ├── page.tsx           # metadata export + MultiTimeframeClient wrapper
    └── PageClient.tsx     # "use client" — lessons, quiz, chart integration

school/components/
└── InteractiveChart.tsx   # NEW — SVG chart component
```

## Design Patterns

- **page.tsx**: Server component with `Metadata` export, `dynamic = "force-dynamic"`, imports PageClient
- **PageClient.tsx**: `"use client"`, contains LESSONS[], QUIZ[], state machine, all UI
- **State machine**: `activeLesson` (0-3) + `showQuiz` boolean
- **Auth**: `getMe()` for user info, plan gating via `isPaid`
- **Navigation**: Lesson tab buttons + prev/next + quiz trigger
- **Content rendering**: `**bold**` → `<strong>` split pattern (existing)
- **Quiz**: Existing `QuizComponent` with `Question[]` type

## Color Assignments
| Module | Badge | Icon Gradient | Accent |
|--------|-------|---------------|--------|
| MACD Mastery | emerald | from-emerald-400 to-teal-500 | emerald-400/500 |
| Multi-Timeframe | blue | from-blue-400 to-indigo-500 | blue-400/500 |

## Homepage Integration
Update `school/app/page.tsx` module cards:
- "MACD & Divergence" card → link to `/modules/macd-mastery`
- Add "Multi-Timeframe Analysis" card or reuse existing slot → link to `/modules/multi-timeframe`

## Non-Goals
- No AI-ENGINE API dependency (static content like existing modules)
- No real-time market data (hardcoded sample data for charts)
- No progress persistence to backend (future enhancement)
- No external charting library (lightweight SVG only)
