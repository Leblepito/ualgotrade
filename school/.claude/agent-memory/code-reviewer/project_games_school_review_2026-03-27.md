---
name: games+school review 2026-03-27
description: Review findings for health routes, block-master, bollinger-storm, wallet, bot-bet, meshy proxy, webgl-detect, DrWaveChat, school page expansion
type: project
---

Reviewed 2026-03-27. Key findings:

**CRITICAL**
- DrWaveChat calls backend directly (violates proxy rule); must add school/app/api/drwave/route.ts
- games/meshy proxy has no auth guard — anyone can trigger paid Meshy API calls

**WARNING**
- block-master uses WebGL detection but renders via Canvas 2D — misleading gate blocks valid devices
- bot-bet customAmount: parseInt() without NaN guard; amounts above wallet balance are not client-side validated
- wallet: breakdown maxAbs calculated inside render loop (O(n²)) — use useMemo
- health routes: uptime uses module-level Date.now(); on serverless this resets per cold start, making the value misleading
- school/page.tsx: "Ask Dr. Wave" button is available to all signed-in users (free tier) but the upgrade banner says tutor is available to all — minor inconsistency with DrWaveChat which sends auth token anyway

**SUGGESTION**
- Bollinger Storm stdev uses population variance (divide by n) — standard finance convention is sample variance (divide by n-1); fine for a game but worth noting
- Both new games lack XP reward on completion (other games call addXP) — consider adding
- Dr. Wave chat history in localStorage: no per-user namespacing; if two accounts share a device they see each other's history

**Why:** Financial and security quality audit.
**How to apply:** Fix CRITICALs before next production deploy.
