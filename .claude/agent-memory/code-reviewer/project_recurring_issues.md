---
name: recurring_issues
description: Recurring frontend code quality issues seen across reviews — type duplication, unused props, kill switch pattern
type: project
---

## Recurring patterns found (as of 2026-03-18)

### Type re-declaration instead of import
`BotStatusPanel.tsx` re-declares `BinanceBalance` and `WalletData` as local interfaces even though identical types exist in `bot-types.ts`. This is a repeated risk — always verify sub-components import from `bot-types.ts` rather than redeclaring.

### Unused props in decomposed components
After refactoring a monolith, props that were used in the original component sometimes remain in the sub-component's interface but are never consumed. Found: `swarmSignals` and `trades` in `BotStatusPanelProps` are declared and received by `BotStatusPanel` but not used in its render output.

### Kill switch trigger pattern (BotConfigPanel)
`AlertDialogTrigger` uses `render=` prop (base-ui pattern). Children content is placed *outside* the `render` prop as children of the trigger itself. This is the project's established base-ui pattern — do not flag as an error.

### `handleStart` loose risk limits
`BotConfigPanel.handleStart` uses fallback values `max_drawdown_pct: parseFloat(cfgMaxDrawdown) || 100` and `max_daily_trades: parseInt(cfgMaxDaily) || 999`, which effectively disable those limits if the user clears the field. The correct fallback should match the enforced platform limits (15% drawdown, 10 daily trades).

### R:R badge hardcoded
`IndicatorOverlays.ts` line 597: `const rrLabel = "1:2 R:R"` — hardcoded, not calculated from `setup.entryPrice / setup.stopLoss / setup.takeProfit`. The actual R:R can be arbitrary.

### SVG gradient ID collision (global SVG namespace)
Inline SVGs in page-level components that use static string IDs (e.g. `id="acct-grad"`) will collide when the component is rendered more than once or alongside other SVGs with the same ID. Pattern seen in `DashboardClient.tsx`. The correct fix is `useId()` as already done in `AdminKPICard.tsx` and `BotStatusCard.tsx`.

### Hardcoded drawdown value in risk gauge
`BotPageClient.tsx` passes `drawdown={4.2}` as a literal to `RiskGauge`. The live value `status?.current_drawdown_pct` is available from the bot API (already used in `BotDashboard.tsx`). Static risk data in a safety-critical widget is misleading.

### Duplicate RiskGauge components at different paths
Two separate `RiskGauge` components exist: `components/RiskGauge.tsx` (exposure bar, ARIA `role="meter"`) and `components/trading/RiskGauge.tsx` (SVG arc, no ARIA). Both export the same name. This is a naming collision that will confuse auto-imports and makes the accessibility regression invisible.

### stale `pct` closure in RiskGauge animation effect
`useEffect` in `components/trading/RiskGauge.tsx` depends on `[pct]` but `hasAnimated.current = true` prevents the animation from re-running when `pct` changes after initial render. If `drawdown` updates live the gauge needle will freeze at the first value.
