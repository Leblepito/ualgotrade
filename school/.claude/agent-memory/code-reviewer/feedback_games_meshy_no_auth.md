---
name: games/meshy proxy route missing auth guard
description: games/app/api/meshy/route.ts has no user authentication check; anyone can call the Meshy 3D generation API at cost
type: feedback
---

The games-side Meshy proxy route (`games/app/api/meshy/route.ts`) has no auth check before forwarding to the paid Meshy API. The frontend meshy route (`frontend/app/api/meshy/route.ts`) does have in-memory rate limiting, but neither version validates a user session.

**Why:** Meshy text-to-3D is a paid API call. Unauthenticated callers can exhaust the API quota/budget.

**How to apply:** Before calling the external Meshy API, validate the Bearer token in the Authorization header against the backend `/api/account/me` endpoint (or use the existing auth pattern from `school/lib/auth.ts`).
