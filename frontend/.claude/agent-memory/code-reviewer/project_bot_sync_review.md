---
name: Bot Sync + Production Polish Review (2026-03-27)
description: Patterns and issues found in bot-types/BotStatusPanel/BotDashboard/analysis/signals/route.ts changes
type: project
---

Reviewed: AlgoOrder interface, fetchAlgoOrders, StatusBar ago-timer, DEMO badge, kill switch animation, wallet error Railway hint, UNPROTECTED badge, TP2 display, sealed order banner, 429 backoff in SignalsClient, algo-orders proxy action.

**Key recurring patterns to remember:**

- Position-order matching uses `o.direction === p.side` (string match) instead of `positionSide` field. This is the established pattern in this codebase but is a known weak point — hedge mode needs `(symbol, positionSide)` tuple per invariant #4/#9.
- `AlgoOrder` interface is placed BELOW the `fetchAlgoOrders` function that uses it (lines 390 vs 502 in bot-types.ts). TypeScript hoists interfaces so it compiles, but the ordering is inconsistent with all other interfaces in the same file.
- `normalizeSignals` is defined inside a `useEffect` (closure) but duplicated verbatim in `handleRetry`. This duplication was not fixed in this PR.
- The `scan` proxy action passes `symbol` and `timeframe` query params to the engine without `encodeURIComponent`. Values come from a controlled dropdown so risk is low, but it's a pattern to flag.
- `_engineHealth` is module-level mutable state in bot-types.ts — survives hot reload in dev, resets on cold start in prod. Acceptable for UI health indicator, not for trading decisions.
- Kill switch deactivation sends `user?.email` as operator in the POST body. Email is display-only; the real auth check is the `isAdmin` guard on the proxy.

**Why:** Flags recurring weaknesses so future reviews don't re-discover them.
**How to apply:** When reviewing bot-related files, check positionSide matching, normalizeSignals duplication, and scan param encoding first.
