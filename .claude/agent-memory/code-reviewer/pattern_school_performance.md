---
name: School Service — Memory and Performance Patterns
description: InteractiveChart hydration mismatch from Math.random IIFEs, DrWaveChat history loaded as guest due to undefined userId at init, QuizEngine timer race, no lazy loading of heavy components
type: project
---

Reviewed 2026-04-01. Key findings across school/components/ and school/app/modules/:

**InteractiveChart.tsx — Math.random in module-level IIFEs (lines 734-973)**
Five IIFE sample data arrays call Math.random() at module load time. SSR and client produce different candle values → React 19 hydration mismatch risk. Fix: seed deterministic RNG or hardcode arrays.

**InteractiveChart.tsx — O(n) scale recomputation in hot path**
prices flatMap + Math.min/max spread runs inside the macd.map crossover loop (line 693) and is duplicated across renderCandlesticks, renderMACDSubplot, renderDivergenceLines. No useMemo. Fix: compute scales once at top of component, pass down.

**InteractiveChart.tsx — "use client" is unnecessary**
Component has zero hooks, zero side effects. Being "use client" forces all sample data + chart logic into the client bundle. Should be a Server Component.

**All PageClient.tsx modules — no dynamic imports**
QuizEngine, DrWaveChat, InteractiveChart are all eagerly imported even though QuizEngine is gated on showQuiz===true and DrWaveChat renders null until drWaveOpen===true. Each module page bundle is ~30-40KB heavier than it needs to be.

**DrWaveChat.tsx — userId undefined at useState init (line 55)**
Parent is in loading===true state when DrWaveChat mounts; userId is undefined. History loads under "guest" key. When real userId arrives, no useEffect re-loads under correct key. Logged-in users always see guest history.

**DrWaveChat.tsx — saveHistory race (line 83-88)**
snapshot is captured inside setState updater but read outside it immediately after. React 19 batches setMessages; snapshot is [] at the saveHistory call. User's sent message is lost from localStorage if tab closes before reply arrives.

**QuizEngine.tsx — timer interval can fire after question advance**
clearInterval is called inside setTimeLeft updater, which React can defer. A fast answer + Next click lets the interval fire once more, appending a spurious wrong answer record for the already-answered question.

**page.tsx (school hub) — useMemo keyed on `me` reads localStorage**
getAllModuleLockInfo() reads localStorage, not me. Lock status goes stale after quiz completion without reload. Double renders during auth resolution.

**page.tsx line 311 — /dashboard relative link resolves to school domain**
School is a separate Railway service. /dashboard is a dead link on the school domain. Should be https://u2algo.com/dashboard.

**Why:** These are structural patterns that will repeat in new modules if not addressed at the InteractiveChart / module scaffold level.

**How to apply:** Flag Math.random in module-level constants, missing dynamic() imports on gated components, and relative cross-service links in any future school module review.
