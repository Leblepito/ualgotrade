---
name: DrWaveChat direct backend call
description: DrWaveChat component calls backend directly via apiBaseUrl(), not via a Next.js proxy route — violates project proxy rule
type: feedback
---

DrWaveChat (`school/components/DrWaveChat.tsx`) calls `${apiBaseUrl()}/api/education/drwave/chat` directly from the client component. The project architecture rule requires all backend calls to go through `app/api/` proxy routes, never from components.

**Why:** On production Railway the backend is not publicly exposed; only the Next.js frontend service is. Direct calls from the browser to the backend URL will fail unless that URL is the public frontend origin.

**How to apply:** Any new school/games component that needs to hit the backend must first create a proxy route at `school/app/api/drwave/route.ts` and call `/api/drwave` instead.
