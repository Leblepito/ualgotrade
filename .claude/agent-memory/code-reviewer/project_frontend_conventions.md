---
name: frontend_conventions
description: u2Algo frontend code conventions discovered during reviews — component patterns, type sharing, error boundaries
type: project
---

Bot dashboard modules live in `frontend/app/bot/`:
- `bot-types.ts` is the single source of truth for all shared types and API fetch helpers
- Sub-components (BotStatusPanel, BotWalletPanel, BotTradeControls, BotConfigPanel) import all types and helpers from `bot-types.ts`
- `BotStatusPanel` also exports `KpiCard`, `TradeRow`, `SetupCard` for cross-component use

Chart modules live in `frontend/components/chart/`:
- `ChartCore.ts` — pure setup/fetch logic, no JSX
- `IndicatorOverlays.ts` — canvas drawing for SR/OB/EW overlays
- `ChartControls.tsx` — OHLC HUD + WS badge (presentational only)
- `FinancialChart.tsx` — orchestrates the three chart modules

Error boundaries: each app route has a `error.tsx` using the standard Next.js App Router pattern (`'use client'`, `useEffect` log, `reset` button).

**Why:** After a major 2000-line component was split, these conventions keep concerns separated.
**How to apply:** When reviewing new bot or chart files, check that types live in `bot-types.ts`, chart concerns land in the right file, and error boundaries follow the established 20-line template.
