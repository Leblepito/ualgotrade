> **ARCHIVED** — Bu belge artık geçersizdir. Vercel hesabı kapatılmış, tüm servisler Railway'e taşınmıştır (2026-04-10).

# U2Algo Vercel Migration — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate u2Algo frontend from Railway to Vercel by replacing hardcoded Railway detection with platform-agnostic env vars, then deploying to Vercel.

**Architecture:** Two PRs — PR1 removes `isRailway` detection from 10 source files + 2 Dockerfiles, replaces with `BACKEND_URL` / `AI_ENGINE_URL` / `GO_ENGINE_URL` env vars. PR2 adds `vercel.json`, removes `railway.toml`, updates CLAUDE.md, deploys to Vercel.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Vercel, Railway (backend stays)

**Spec:** `docs/superpowers/specs/2026-04-04-vercel-migration-design.md`

**Important:** `signals-v2/route.ts` does NOT import from `server-plan.ts` — they are independent files. No cross-file dependency risk.

---

## Chunk 1: PR1 — isRailway Temizliği

### File Map

| Action | File | Responsibility |
|--------|------|---------------|
| Modify | `frontend/app/api/[...proxy]/route.ts` | Catch-all backend proxy |
| Modify | `frontend/app/api/copy-trade/route.ts` | Copy trade backend proxy |
| Modify | `frontend/app/api/cockpit/route.ts` | Cockpit backend + go-engine proxy |
| Modify | `frontend/app/api/signals-v2/route.ts` | AI engine signals proxy |
| Modify | `frontend/app/api/swarm/route.ts` | AI engine swarm proxy |
| Modify | `frontend/app/api/bot/route.ts` | AI engine bot proxy |
| Modify | `frontend/app/api/smc-scanner/route.ts` | AI engine SMC scanner proxy |
| Modify | `frontend/app/api/strategies/route.ts` | AI engine strategies proxy |
| Modify | `frontend/lib/server-plan.ts` | Server-side plan resolution |
| Modify | `frontend/hooks/useWebSocket.ts` | Client-side WebSocket URL |
| Modify | `frontend/Dockerfile` | Main frontend Docker build |
| Modify | `frontend/cockpit/Dockerfile` | Cockpit Docker build |
| Create | `frontend/.env.example` | Environment variable documentation |

---

### Task 1: Backend proxy routes — `[...proxy]/route.ts`

**Files:**
- Modify: `frontend/app/api/[...proxy]/route.ts`

- [ ] **Step 1: Read the current file and identify all isRailway + BACKEND_URL code**

Run: read the file, note exact line numbers for `isRailway` declaration, `BACKEND_URL` construction, `BACKEND_INTERNAL_URL` references, and Railway-specific error messages.

- [ ] **Step 2: Replace isRailway + BACKEND_URL with env var pattern**

Remove the entire `isRailway` block and `BACKEND_URL` construction. Replace with:

```typescript
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
```

Also remove any `BACKEND_INTERNAL_URL` references from the fallback chain.

- [ ] **Step 3: Update error messages to platform-agnostic**

Replace any Railway-specific hints:

```typescript
// OLD
console.error(`Ensure BACKEND_INTERNAL_URL is set correctly in Railway Variables...`);
hint: isRailway ? "Check Railway backend service" : "Ensure backend on port 8080"

// NEW
console.error(`[api-proxy] DNS resolution failed for ${BACKEND_URL}. Ensure BACKEND_URL env var is correct.`);
hint: "Ensure BACKEND_URL env var points to the correct backend endpoint"
```

- [ ] **Step 4: Verify no isRailway or .railway.internal remains in file**

Run: `grep -n "isRailway\|railway.internal\|BACKEND_INTERNAL_URL" frontend/app/api/\[...proxy\]/route.ts`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add frontend/app/api/\[...proxy\]/route.ts
git commit -m "refactor(u2algo): remove isRailway from catch-all proxy route"
```

---

### Task 2: Backend proxy routes — `copy-trade/route.ts`

**Files:**
- Modify: `frontend/app/api/copy-trade/route.ts`

- [ ] **Step 1: Read file, identify isRailway + BACKEND_URL pattern**

- [ ] **Step 2: Replace with platform-agnostic pattern**

```typescript
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
```

Remove `isRailway` block, `BACKEND_INTERNAL_URL` fallback, Railway-specific error messages.

- [ ] **Step 3: Verify no Railway references remain**

Run: `grep -n "isRailway\|railway.internal\|BACKEND_INTERNAL_URL" frontend/app/api/copy-trade/route.ts`
Expected: no output

- [ ] **Step 4: Commit**

```bash
git add frontend/app/api/copy-trade/route.ts
git commit -m "refactor(u2algo): remove isRailway from copy-trade route"
```

---

### Task 3: Backend + Go proxy — `cockpit/route.ts`

**Files:**
- Modify: `frontend/app/api/cockpit/route.ts`

- [ ] **Step 1: Read file, identify isRailway + BACKEND_URL + GO_ENGINE_URL pattern**

This file has TWO service URLs: backend + go-engine.

- [ ] **Step 2: Replace both URL constructions**

```typescript
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
const GO_ENGINE_URL = process.env.GO_ENGINE_URL || "http://localhost:8081";
```

Remove `isRailway` block, `BACKEND_INTERNAL_URL` fallback, `go-engine.railway.internal` hardcoded URL.

- [ ] **Step 3: Update error messages to platform-agnostic**

- [ ] **Step 4: Verify no Railway references remain**

Run: `grep -n "isRailway\|railway.internal\|BACKEND_INTERNAL_URL" frontend/app/api/cockpit/route.ts`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add frontend/app/api/cockpit/route.ts
git commit -m "refactor(u2algo): remove isRailway from cockpit route, add GO_ENGINE_URL"
```

---

### Task 4: AI Engine proxy — `signals-v2/route.ts`

**Files:**
- Modify: `frontend/app/api/signals-v2/route.ts`

- [ ] **Step 1: Read file, identify isRailway + AI_ENGINE_URL pattern**

- [ ] **Step 2: Replace with platform-agnostic pattern**

```typescript
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
```

Remove `isRailway` block. This file already has `AI_ENGINE_URL` env var as first fallback — just remove the Railway fallback chain.

- [ ] **Step 3: Verify no Railway references remain**

Run: `grep -n "isRailway\|railway.internal" frontend/app/api/signals-v2/route.ts`
Expected: no output

- [ ] **Step 4: Commit**

```bash
git add frontend/app/api/signals-v2/route.ts
git commit -m "refactor(u2algo): remove isRailway from signals-v2 route"
```

---

### Task 5: AI Engine proxy — `swarm/route.ts`

**Files:**
- Modify: `frontend/app/api/swarm/route.ts`

- [ ] **Step 1: Read file, identify isRailway + AI_ENGINE_URL pattern**

Note: this file may also reference `NEXT_PUBLIC_ENGINE_API_BASE_URL` in the fallback chain — remove it (server-side route should not use NEXT_PUBLIC_ vars).

- [ ] **Step 2: Replace with platform-agnostic pattern**

```typescript
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
```

- [ ] **Step 3: Verify no Railway references remain**

Run: `grep -n "isRailway\|railway.internal" frontend/app/api/swarm/route.ts`
Expected: no output

- [ ] **Step 4: Commit**

```bash
git add frontend/app/api/swarm/route.ts
git commit -m "refactor(u2algo): remove isRailway from swarm route"
```

---

### Task 6: AI Engine proxy — `bot/route.ts`

**Files:**
- Modify: `frontend/app/api/bot/route.ts`

- [ ] **Step 1: Read file, identify isRailway + resolveEngineUrl() pattern**

This file uses a `resolveEngineUrl()` helper function that returns `ualgotradeai.railway.internal:8000` on Railway. The entire helper should be removed.

- [ ] **Step 2: Remove resolveEngineUrl() helper, replace with env var**

```typescript
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
```

Remove the `isRailway` block and `resolveEngineUrl()` function entirely. Replace all `resolveEngineUrl()` calls with `AI_ENGINE_URL`.

- [ ] **Step 3: Update error messages to platform-agnostic**

- [ ] **Step 4: Verify no Railway references remain**

Run: `grep -n "isRailway\|railway.internal\|resolveEngineUrl\|BACKEND_INTERNAL_URL" frontend/app/api/bot/route.ts`
Expected: no output

**Note:** This file may also have a `BACKEND_URL` construction with `BACKEND_INTERNAL_URL` fallback (similar to Tasks 1-3). If found, apply the same pattern: `const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";`

- [ ] **Step 5: Commit**

```bash
git add frontend/app/api/bot/route.ts
git commit -m "refactor(u2algo): remove isRailway and resolveEngineUrl from bot route"
```

---

### Task 7: AI Engine proxy — `smc-scanner/route.ts`

**Files:**
- Modify: `frontend/app/api/smc-scanner/route.ts`

- [ ] **Step 1: Read file, identify isRailway + resolveEngineUrl() pattern**

Same pattern as bot/route.ts — `resolveEngineUrl()` helper with `ualgotradeai.railway.internal`.

- [ ] **Step 2: Remove resolveEngineUrl(), replace with env var**

```typescript
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
```

- [ ] **Step 3: Verify no Railway references remain**

Run: `grep -n "isRailway\|railway.internal\|resolveEngineUrl" frontend/app/api/smc-scanner/route.ts`
Expected: no output

- [ ] **Step 4: Commit**

```bash
git add frontend/app/api/smc-scanner/route.ts
git commit -m "refactor(u2algo): remove isRailway from smc-scanner route"
```

---

### Task 8: AI Engine proxy — `strategies/route.ts`

**Files:**
- Modify: `frontend/app/api/strategies/route.ts`

- [ ] **Step 1: Read file, identify isRailway + resolveEngineUrl() pattern**

Same pattern as bot and smc-scanner.

- [ ] **Step 2: Remove resolveEngineUrl(), replace with env var**

```typescript
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
```

- [ ] **Step 3: Verify no Railway references remain**

Run: `grep -n "isRailway\|railway.internal\|resolveEngineUrl" frontend/app/api/strategies/route.ts`
Expected: no output

- [ ] **Step 4: Commit**

```bash
git add frontend/app/api/strategies/route.ts
git commit -m "refactor(u2algo): remove isRailway from strategies route"
```

---

### Task 9: Server-side plan — `lib/server-plan.ts`

**Files:**
- Modify: `frontend/lib/server-plan.ts`

- [ ] **Step 1: Read file, identify isRailway + BACKEND_URL pattern**

Exports: `getUserPlan()` and `filterSignalsByPlan()`. Only `getUserPlan()` uses BACKEND_URL.

- [ ] **Step 2: Replace with platform-agnostic pattern**

```typescript
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
```

Remove `isRailway` block and `BACKEND_INTERNAL_URL` fallback. Export signatures stay identical — no breaking change for importers.

- [ ] **Step 3: Verify no Railway references remain**

Run: `grep -n "isRailway\|railway.internal\|BACKEND_INTERNAL_URL" frontend/lib/server-plan.ts`
Expected: no output

- [ ] **Step 4: Commit**

```bash
git add frontend/lib/server-plan.ts
git commit -m "refactor(u2algo): remove isRailway from server-plan.ts"
```

---

### Task 10: WebSocket warn — `hooks/useWebSocket.ts`

**Files:**
- Modify: `frontend/hooks/useWebSocket.ts`

- [ ] **Step 1: Read file, note existing NEXT_PUBLIC_WS_URL logic**

Current pattern already supports `NEXT_PUBLIC_WS_URL` env var. Just need to add a production warning.

- [ ] **Step 2: Add console.warn for missing NEXT_PUBLIC_WS_URL in production**

Add before or after the existing `WS_BASE` declaration:

```typescript
if (typeof window !== "undefined" && !process.env.NEXT_PUBLIC_WS_URL && window.location.protocol === "https:") {
  console.warn("[useWebSocket] NEXT_PUBLIC_WS_URL not set — WebSocket will connect to frontend host, which may not be the backend.");
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/hooks/useWebSocket.ts
git commit -m "refactor(u2algo): add WebSocket URL warning for cross-origin deployments"
```

---

### Task 11: Dockerfile cleanup — main + cockpit

**Files:**
- Modify: `frontend/Dockerfile`
- Modify: `frontend/cockpit/Dockerfile`

- [ ] **Step 1: Read main Dockerfile, identify Railway-specific ARGs**

Lines to find:
```dockerfile
ARG BACKEND_INTERNAL_URL
ENV BACKEND_INTERNAL_URL=$BACKEND_INTERNAL_URL
```

- [ ] **Step 2: Remove BACKEND_INTERNAL_URL ARG from main Dockerfile**

Keep `ARG BACKEND_URL` and `ENV BACKEND_URL=$BACKEND_URL`. Remove only the `BACKEND_INTERNAL_URL` lines.

- [ ] **Step 3: Read cockpit/Dockerfile, check for Railway-specific ARGs**

Has `NEXT_PUBLIC_GO_ENGINE_URL` and `NEXT_PUBLIC_API_BASE_URL` — these are client-side env vars, not Railway-specific. **Spec row 12 says "ARG kaldır veya GO_ENGINE_URL kullan" but these ARGs don't contain hardcoded `.railway.internal` URLs — they're build-time env vars passed at deploy time. No Railway-specific string to remove in this PR. Renaming to `GO_ENGINE_URL` is a separate concern (env var naming consistency) and can be done in a follow-up.**

- [ ] **Step 4: Verify no Railway-internal references in either Dockerfile**

Run: `grep -n "railway.internal\|BACKEND_INTERNAL_URL" frontend/Dockerfile frontend/cockpit/Dockerfile`
Expected: no output

- [ ] **Step 5: Commit (only main Dockerfile — cockpit/Dockerfile has no changes)**

```bash
git add frontend/Dockerfile
git commit -m "refactor(u2algo): remove BACKEND_INTERNAL_URL ARG from Dockerfile"
```

**Note:** `frontend/cockpit/Dockerfile` is not staged because no changes were made to it. If future inspection reveals Railway-specific content, stage it in a separate commit.

---

### Task 12: Create .env.example

**Files:**
- Create: `frontend/.env.example`

- [ ] **Step 1: Create .env.example with all service URLs**

```env
# ===========================================
# u2Algo Frontend Environment Variables
# ===========================================

# Service URLs (set in deployment platform — Railway, Vercel, etc.)
BACKEND_URL=http://localhost:8080
AI_ENGINE_URL=http://localhost:8000
GO_ENGINE_URL=http://localhost:8081

# WebSocket (client-side, set when frontend host != backend host)
# Example: wss://api.u2algo.com or wss://backend-xxxx.up.railway.app
NEXT_PUBLIC_WS_URL=

# Optional: Alternative API host for WebSocket fallback
# NEXT_PUBLIC_API_HOST=
```

- [ ] **Step 2: Commit**

```bash
git add frontend/.env.example
git commit -m "docs(u2algo): add .env.example with platform-agnostic service URLs"
```

---

### Task 13: Full PR1 verification

- [ ] **Step 1: Build test**

Run: `cd frontend && npm run build`
Expected: successful build, zero errors

- [ ] **Step 2: Lint test**

Run: `cd frontend && npm run lint`
Expected: zero errors (warnings OK)

- [ ] **Step 3: Verify zero isRailway references in frontend**

Run: `grep -r "isRailway" frontend/ --include="*.ts" --include="*.tsx"`
Expected: no output

- [ ] **Step 4: Verify zero .railway.internal references in frontend**

Run: `grep -r "\.railway\.internal" frontend/ --include="*.ts" --include="*.tsx" --include="Dockerfile"`
Expected: no output

- [ ] **Step 5: Verify zero BACKEND_INTERNAL_URL references**

Run: `grep -r "BACKEND_INTERNAL_URL" frontend/ --include="*.ts" --include="*.tsx" --include="Dockerfile"`
Expected: no output

- [ ] **Step 6: Run E2E tests if available**

Run: `cd frontend && npx playwright test` (or project-specific test command)
Expected: existing tests pass

- [ ] **Step 7: Create PR**

```bash
git push -u origin feature/vercel-migration-pr1
gh pr create --title "refactor(u2algo): remove isRailway detection, platform-agnostic env vars" --body "..."
```

---

## Chunk 2: PR2 — Vercel Config + Deploy

### File Map

| Action | File | Responsibility |
|--------|------|---------------|
| Create | `frontend/vercel.json` | Vercel deployment config |
| Delete | `frontend/railway.toml` | Railway config (no longer needed for frontend) |
| Modify | `frontend/CLAUDE.md` | Frontend project documentation |
| Modify | `u2Algo/CLAUDE.md` | Project documentation |
| Modify | `Med-UI-Tra/CLAUDE.md` | Master workspace documentation |

---

### Task 14: Create vercel.json

**Files:**
- Create: `frontend/vercel.json`

- [ ] **Step 1: Create vercel.json**

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "installCommand": "npm install",
  "outputDirectory": ".next",
  "regions": ["fra1"],
  "functions": {
    "app/api/**/*.ts": {
      "maxDuration": 30
    }
  },
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "origin-when-cross-origin" }
      ]
    }
  ]
}
```

- [ ] **Step 2: Validate JSON**

Run: `python -c "import json; json.load(open('frontend/vercel.json')); print('valid')"`
Expected: `valid`

- [ ] **Step 3: Commit**

```bash
git add frontend/vercel.json
git commit -m "feat(u2algo): add vercel.json for Vercel deployment"
```

---

### Task 15: Remove railway.toml

**Files:**
- Delete: `frontend/railway.toml`

- [ ] **Step 1: Delete railway.toml**

```bash
git rm frontend/railway.toml
```

- [ ] **Step 2: Commit**

```bash
git commit -m "refactor(u2algo): remove frontend railway.toml (migrated to Vercel)"
```

---

### Task 16: Update CLAUDE.md files

**Files:**
- Modify: `frontend/CLAUDE.md` (contains isRailway pattern code + "Deploy: Railway" statement)
- Modify: `u2Algo/CLAUDE.md`
- Modify: `Med-UI-Tra/CLAUDE.md`

- [ ] **Step 0: Update frontend/CLAUDE.md**

This file contains `isRailway` pattern examples and a "Deploy: Railway (NOT Vercel)" statement. Update:
- Change deploy statement to "Deploy: Vercel"
- Replace any `isRailway` code examples with the new env var pattern
- Remove Railway-specific instructions

- [ ] **Step 1: Update u2Algo CLAUDE.md Deploy section**

Change:
```
| Deploy | Railway | 3 ayrı servis |
```
To:
```
| Deploy | Hibrit: Frontend → Vercel, Backend + AI Engine → Railway | |
```

Update the API Route Template section — replace the `isRailway` detection pattern with:

```typescript
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
```

Remove the "Railway environment detection (her proxy route'da zorunlu)" rule. Replace with:

```
**2. Service URL env vars (her proxy route'da zorunlu):**
```typescript
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
const GO_ENGINE_URL = process.env.GO_ENGINE_URL || "http://localhost:8081";
```
```

- [ ] **Step 2: Update Med-UI-Tra/CLAUDE.md U2Algo section**

Same Deploy table update. Also update the API Route Template if it exists in master CLAUDE.md.

- [ ] **Step 3: Commit**

```bash
git add frontend/CLAUDE.md u2Algo/CLAUDE.md Med-UI-Tra/CLAUDE.md
git commit -m "docs(u2algo): update CLAUDE.md for hybrid Vercel+Railway deploy"
```

---

### Task 17: Vercel deploy + smoke test

This task is manual (dashboard + CLI operations).

- [ ] **Step 1: Link project to Vercel**

```bash
cd frontend
vercel login
vercel link
```

- [ ] **Step 2: Set environment variables in Vercel dashboard**

Navigate to Vercel project settings → Environment Variables:

| Variable | Value | Scope |
|----------|-------|-------|
| `BACKEND_URL` | `https://<railway-backend>.up.railway.app` | Production + Preview |
| `AI_ENGINE_URL` | `https://<railway-ai-engine>.up.railway.app` | Production + Preview |
| `GO_ENGINE_URL` | `https://<railway-go-engine>.up.railway.app` | Production + Preview |
| `NEXT_PUBLIC_WS_URL` | `wss://<railway-backend>.up.railway.app` | Production + Preview |

Replace `<railway-*>` with actual Railway public URLs from Railway dashboard.

- [ ] **Step 3: Update Railway backend CORS**

In Railway dashboard → backend service → Variables:
Add Vercel domain to `CORS_ORIGINS`:
```
CORS_ORIGINS=https://u2algo.vercel.app,https://u2algo.com,...existing origins...
```

- [ ] **Step 4: Deploy to Vercel**

```bash
vercel --prod
```

- [ ] **Step 5: Smoke test**

Test these on the Vercel deployment URL:

| Test | URL/Action | Expected |
|------|-----------|----------|
| Homepage loads | `/` | 200 OK, renders correctly |
| Auth flow | Login/logout | Redirects work |
| Signals page | `/signals` | Data loads from AI Engine |
| Bot dashboard | `/bot` | Bot status visible |
| WebSocket | Open browser DevTools → Network → WS | Connection established to Railway backend |
| Cockpit | `/cockpit` (if applicable) | Go engine data loads |

- [ ] **Step 6: Create PR**

```bash
git push -u origin feature/vercel-migration-pr2
gh pr create --title "feat(u2algo): Vercel deployment config + CLAUDE.md updates" --body "..."
```
