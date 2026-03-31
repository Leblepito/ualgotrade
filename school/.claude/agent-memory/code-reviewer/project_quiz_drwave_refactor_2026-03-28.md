---
name: QuizEngine + DrWaveChat refactor review 2026-03-28
description: Review of QuizEngine component, DrWaveChat forwardRef upgrade, hint/explain proxy routes, and module refactoring
type: project
---

QuizEngine extracted as shared component with timer, XP, streak, and onRequestHint callback. DrWaveChat upgraded to forwardRef with sendHint/sendExplain imperative API. Two new proxy routes added (hint, explain) but neither is called — all traffic still flows through /api/drwave main route via DrWaveChat.

**Why:** The hint/explain proxy routes exist but are unreachable dead code. DrWaveChat constructs the hint message inline and POSTs to /api/drwave directly, bypassing the specialised routes. The routes may have been intended for a future server-side path or a different caller.

**How to apply:** Flag hint/explain routes as dead code in future reviews until a caller is added. The prior memory note about DrWaveChat calling the backend directly is now resolved — it correctly goes through /api/drwave.
