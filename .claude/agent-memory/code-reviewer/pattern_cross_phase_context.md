---
name: pattern_cross_phase_context
description: Cross-phase integration patterns found in Phase 1-3 cumulative review (2026-03-19) — TradingContext polling scope, zone extraction duplication, fake consensus votes
type: project
---

Observed in the Phase 1–3 cumulative review.

**TradingContext polls /api/bot on every page including non-trading pages:**
- `TradingProvider` is mounted in the root layout, so it polls `/api/bot?action=status` every 15s on every page including `/blog`, `/pricing`, `/education/*`
- This is unnecessary load for unauthenticated or non-trading users
- Should either skip polling when user is not admin/logged-in, or lazy-mount the provider only for trading routes

**Zone extraction is duplicated between `technical_analyst.py` and `setups.py`:**
- `_extract_zone_coordinates` in `technical_analyst.py` and `_extract_scan_zones` in `setups.py` are ~90% identical
- Both call the same `detect_order_blocks` / `detect_fvg` / `detect_breaker_blocks` with the same lookback assumptions
- Should be extracted to a shared utility in `src/indicators/` to avoid drift

**ConsensusViewer uses fabricated votes:**
- `SwarmDashboard.tsx` passes hardcoded synthetic votes to `ConsensusViewer` (e.g. `confidence * 0.9`, `confidence * 0.85`) rather than fetching real per-agent votes from `/api/swarm?action=consensus&signal_id=...`
- The `/api/swarm` route already has the `consensus` case wired — the data exists but is not fetched
- Displays misleading information to the operator

**`isDemo === false` styling requires botStatus to be loaded:**
- When `botStatus` is `null` (first 15s of page load), `isDemo` is `undefined`
- The LIVE button uses `isDemo === false` to highlight — correct, it won't highlight
- The DEMO button uses `isDemo ? ... : ...` — also safe since `undefined` is falsy
- Not a bug, but documents intentional behavior to avoid future regressions

**Why:** Correctness of displayed information is critical for a trading operator dashboard; fake votes could cause false confidence in signal quality.
**How to apply:** When reviewing swarm/consensus UI, always verify that the displayed vote data comes from the actual AI Engine response, not synthetic interpolations.
