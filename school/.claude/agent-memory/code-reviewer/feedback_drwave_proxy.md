---
name: DrWaveChat proxy route compliance
description: DrWaveChat now correctly calls /api/drwave proxy route — previously violated the proxy rule by calling the backend directly via apiBaseUrl()
type: feedback
---

As of 2026-03-28 refactor, DrWaveChat (`school/components/DrWaveChat.tsx`) calls `/api/drwave` (the Next.js proxy route) instead of `${apiBaseUrl()}/api/education/drwave/chat` directly. The old violation is resolved.

**Why:** On production Railway the backend is not publicly exposed. Direct calls from the browser to the backend URL fail. The proxy route pattern was enforced.

**How to apply:** Confirm proxy compliance on all new components. The existing main proxy is at `school/app/api/drwave/route.ts`. Note that two additional proxy routes (`hint/route.ts`, `explain/route.ts`) exist but are currently dead code — no caller sends to those paths. DrWaveChat constructs hint/explain messages inline and routes them through the main `/api/drwave` endpoint.
