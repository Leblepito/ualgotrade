---
name: project_ui_improvements_2026-03-19
description: Sweep of Trading Core UI improvements completed 2026-03-19
type: project
---

Completed a full improvement sweep of Trading Core pages on 2026-03-19.

**Why:** User requested real, deep improvements visible to end users across all trading pages.

**How to apply:** These patterns are now established — use them for future page work.

## What was done

### bot-types.ts
- Added `EngineHealth` type and module-level health tracker with `getEngineHealth()`
- Added `fetchWithRetry()` with exponential backoff (2 attempts, base 300ms, doubles per retry)
- Engine health records success/failure on every API call; status: online/degraded/offline

### BotDashboard.tsx
- Added `DashboardSkeleton` component with proper bone structure matching the real layout
- Replaced spinner with full skeleton on initial load
- Added engine offline/degraded banners with Retry button
- Added `lastRefresh` timestamp shown in the status bar
- Status bar now shows engine health dot (green/yellow/red)

### signals/page.tsx
- Added `SortKey` (time/confidence/coin) and `StrengthFilter` (all/high/medium/low) state
- Added `directionFilter` (all/LONG/SHORT) with Bull/Bear/Both buttons
- Added coin search input with × clear button
- Added summary stats bar: total, bullish, bearish, avg conf, executed counts
- `filteredAndSortedSignals` memo applies all filters then sorts
- Added empty state with "Clear all filters" CTA when filters return nothing
- Source indicator now shows "N of M shown" count

### backtest/BacktestClient.tsx
- `CompareEntry` now has `running` and `error` fields
- `handleRunAll` runs strategies sequentially, updating each card individually as it completes
- Compare banner shows per-entry status: spinner while running, ✓ + return% on success, ! + error on failure
- Added a progress bar showing how many strategies have finished
- Buttons get a spinner inside when running

### performance/page.tsx
- Full rewrite of the stats section: 4 hero cards (Total PnL, Win Rate, Best Day, Worst Day) with USD values
- Added `computeDailyStats()` helper: best/worst day, winDays/lossDays, streaks, avgDailyReturn
- Added separate risk metrics row: Sharpe, Profit Factor, Calmar, Avg Daily, Portfolio Now
- Added `PerformanceSkeleton` instead of plain "Loading..." text
- Added proper empty state with CTA when no data
- Table now shows Daily Change column (not just cumulative PnL %)
- Table has "Load more" pagination (shows 10, loads 20 more each click)
- Added drawdown and sharpe columns (hidden on smaller screens via responsive classes)
- `MetricCard` now shows tooltip text inline as caption

### analysis/page.tsx
- Added `multiTfMode` toggle — when on, scans all timeframes in parallel with per-TF state
- Multi-TF results displayed as a 4-column grid of cards with loading spinners per TF
- Clicking a TF card switches to single-TF mode for that timeframe
- Chart tab: added `chartTf` state separate from scan `selectedTf`
- Chart toolbar unified: TF selector + SMC overlay switches + live price badge in one row
- Chart height increased from 500px to 560px
- Empty state for scan tab shows context-aware hint (multi-TF vs single)
- Added `CHART_TIMEFRAMES` const including "1d"
