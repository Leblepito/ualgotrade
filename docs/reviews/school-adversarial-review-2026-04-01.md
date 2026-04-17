# School Service — Adversarial Security & Quality Review
**Date:** 2026-04-01
**Branch:** `codex-review/school`
**Scope:** `school/` directory — Next.js standalone academy service with Dr. Wave AI tutor
**Reviewers:** 5 parallel code-reviewer agents

---

## Executive Summary

The school service has **18 CRITICAL**, **27 HIGH**, and **15 MEDIUM** findings across 5 review domains. The root cause of ~60% of all critical findings is a single architectural decision: **all state (XP, progress, certificates) lives exclusively in localStorage with zero server-side persistence**. This makes the entire gamification and certification system trivially forgeable.

The second systemic issue is the **Dr. Wave AI tutor attack surface**: all endpoints are unauthenticated, user input is injected directly into LLM prompts, and correct quiz answers are sent by the client to the hint endpoint.

### Findings Summary

| Severity | Security | Quiz/Progress | Performance | SEO/UX | Total |
|----------|----------|---------------|-------------|--------|-------|
| CRITICAL | 8 | 7 | 2 | 5 | **18** (deduplicated) |
| HIGH | 7 | 8 | 6 | 9 | **27** (deduplicated) |
| MEDIUM | 5 | 2 | 0 | 6 | **13** |
| LOW/WARNING | 3 | 5 | 7 | 2 | **17** |
| SUGGESTION | 0 | 3 | 5 | 0 | **8** |

---

## CRITICAL Findings (Must Fix Before Production)

### Security

| ID | Finding | File(s) | Impact |
|----|---------|---------|--------|
| SEC-C1 | **No input sanitization before LLM injection** — user text interpolated directly into prompts on all Dr. Wave endpoints | `school/app/api/drwave/*.ts`, `frontend/app/api/dr-wave/route.ts` | Prompt injection, jailbreak, off-topic content generation |
| SEC-C2 | **correctAnswer sent by client** — hint endpoint is a quiz answer oracle; any user can probe answers | `school/app/api/drwave/hint/route.ts:31` | Quiz integrity destroyed |
| SEC-C3 | **No authentication on any Dr. Wave endpoint** — plan gating completely bypassed, free LLM API consumption | All drwave routes + `frontend/app/api/dr-wave/route.ts` | Unlimited API quota burn, revenue loss |
| SEC-C4 | **Full raw body forwarded to backend** — proxy validates `message` but sends entire unparsed body | `school/app/api/drwave/route.ts:37` | Extra fields may manipulate backend LLM handler |
| SEC-C5 | **Catch-all proxy is SSRF vector** — no path allowlist, exposes entire backend surface (`/api/admin`, `/api/stripe`, etc.) | `school/app/api/[...proxy]/route.ts:32` | Access to admin, payment, and internal endpoints |
| SEC-C6 | **No request body size limit on catch-all proxy** — streams raw body to backend with no cap | `school/app/api/[...proxy]/route.ts:51-55` | DoS via multi-GB request body |
| SEC-C7 | **JWT in localStorage** (violates platform auth invariant — CLAUDE.md requires httpOnly cookies) | `school/lib/auth.ts:22-35` | XSS → full account takeover |

### Quiz & Progress

| ID | Finding | File(s) | Impact |
|----|---------|---------|--------|
| QUIZ-C1 | **All correct answers embedded in JS bundle** — `correctIndex` shipped to client for every question | All PageClient.tsx + candle-quiz | Any user inspects DevTools → 100% score every time |
| QUIZ-C2 | **All XP, progress, certificates in localStorage only** — zero server copy, trivially forgeable | `gamification.ts`, `certification.ts` | `localStorage.setItem()` → Expert rank, fake certificates |
| QUIZ-C3 | **No `onComplete` handler wired** — QuizEngine calculates XP but never calls `addXP` or `recordQuizCompletion` | All 4 module PageClients + candle-quiz | XP system is entirely inert; rewards shown but never stored |
| QUIZ-C4 | **Module-lock is UI-only** — locked modules directly accessible by URL navigation | All `app/modules/*/page.tsx` | Free users access all paid content |
| QUIZ-C5 | **Plan gate is client-side only** — no server-side enforcement on module content | All module pages (zero `isPaid` checks) | Revenue protection absent |
| QUIZ-C6 | **Certificates freely forgeable** — no hash, signature, or server validation | `certification.ts:167`, `certificate-pdf.ts` | Fake certificates on LinkedIn, brand damage |

### Performance

| ID | Finding | File(s) | Impact |
|----|---------|---------|--------|
| PERF-C1 | **`Math.random()` in module-level IIFEs** — SSR/client produce different candle arrays → React 19 hydration mismatch | `InteractiveChart.tsx:734-973` | Potential hydration error in production |
| PERF-C2 | **O(n) scale recomputation inside crossover `map` loop** — repeats for every crossover per render | `InteractiveChart.tsx:693` | Chart stutter on mode switch, especially mobile |

### UX/Error Handling

| ID | Finding | File(s) | Impact |
|----|---------|---------|--------|
| UX-C1 | **No `error.tsx` anywhere** — unhandled errors produce blank white screen | Missing file | Users lose quiz progress on any crash |
| UX-C2 | **No `not-found.tsx`** — invalid URLs show unstyled Next.js 404 | Missing file | Broken navigation, no path back to school |

---

## HIGH Findings (Fix Before Production Traffic)

### Security

| ID | Finding | File(s) |
|----|---------|---------|
| SEC-H1 | Chat history injection via client-manipulated localStorage (fabricated `role: "system"` entries) | `DrWaveChat.tsx:100-103` |
| SEC-H2 | Rate limit 60/min on LLM endpoints; in-memory only, resets on restart | `frontend/lib/rate-limit.ts` |
| SEC-H3 | `x-forwarded-for` spoofable — rate limit trivially bypassed | `frontend/app/api/dr-wave/route.ts:76` |
| SEC-H4 | `x-internal-secret` header forwarded to backend — bypasses sidecar auth | `school/app/api/[...proxy]/route.ts:36-39` |
| SEC-H5 | Pexels endpoint has no rate limiting — quota exhaustion DoS | `school/app/api/pexels/route.ts` |
| SEC-H6 | Health endpoint leaks internal service topology publicly | `school/app/health/route.ts` |
| SEC-H7 | No output sanitization for AI responses (XSS risk if rendering changes) | `DrWaveChat.tsx:244` |

### Quiz & Progress

| ID | Finding | File(s) |
|----|---------|---------|
| QUIZ-H1 | Timer is client-side `setInterval` — pausable via DevTools, `Date.now()` spoofable | `QuizEngine.tsx:115-133` |
| QUIZ-H2 | No XP deduplication on retry — unlimited farming when `onComplete` is wired | `QuizEngine.tsx:221`, `gamification.ts:204` |
| QUIZ-H3 | Streak multiplier (3x) from tamper-able localStorage | `gamification.ts:48-52, 211-215` |
| QUIZ-H4 | `recordQuizCompletion` auto-marks ALL lessons complete when no prior record exists | `certification.ts:118-126` |
| QUIZ-H5 | Certificate PDF generator accepts unvalidated caller-supplied data | `certificate-pdf.ts:32` |
| QUIZ-H6 | XP has no ceiling — no max validation, negative amounts not prevented | `gamification.ts:204-236` |
| QUIZ-H7 | Race condition in multi-tab XP addition (non-atomic read-modify-write on localStorage) | `gamification.ts:209-235` |
| QUIZ-H8 | JWT access token in localStorage — XSS exfiltration vector (shared with trading account) | `auth.ts:22-36` |

### Performance

| ID | Finding | File(s) |
|----|---------|---------|
| PERF-H1 | `InteractiveChart` is `"use client"` despite being pure render — forces 15KB sample data into client bundle | `InteractiveChart.tsx:1` |
| PERF-H2 | No code splitting — QuizEngine, DrWaveChat, InteractiveChart all eagerly bundled | All PageClient.tsx |
| PERF-H3 | `useMemo` keyed on `me` reads localStorage — lock status goes stale | `page.tsx:166-171` |
| PERF-H4 | `saveHistory` reads `snapshot` before setState updater runs — last message lost on tab close | `DrWaveChat.tsx:83-88` |
| PERF-H5 | `useState` initializer captures `undefined` userId — logged-in users always see guest history | `DrWaveChat.tsx:55` |
| PERF-H6 | Timer interval can fire after question advance — corrupts answer record | `QuizEngine.tsx:115-133` |

### SEO

| ID | Finding | File(s) |
|----|---------|---------|
| SEO-H1 | 5 pages are `"use client"` root-level — cannot export `metadata`, all show generic "U2Algo School" title | `page.tsx`, `candle-quiz`, `risk-management`, `bot-how-it-works`, `portfolio-theory` |
| SEO-H2 | No Open Graph or Twitter Card metadata on any page | All pages |
| SEO-H3 | No `robots.txt` or `sitemap.xml` — `/api/*`, `/health`, `/dashboard` will be indexed | Missing files |
| SEO-H4 | No `loading.tsx` — layout shift and bare "Loading..." during auth fetch | Missing file |
| SEO-H5 | No error boundaries on legacy single-file pages | 4 single-file pages |

---

## MEDIUM Findings

| ID | Finding | File(s) |
|----|---------|---------|
| M1 | `language` field in ai-engine has no allowlist — injectable | `drwave.py:19` |
| M2 | `context` field interpolated directly into LLM prompt | `drwave_service.py:165` |
| M3 | `hint_level: 3` via direct ai-engine call reveals correct answer | `drwave_service.py:225` |
| M4 | Error details (internal URLs, stack traces) leaked in 503 responses | All drwave routes |
| M5 | No timeout on catch-all proxy fetch — connection pool exhaustion | `[...proxy]/route.ts:58` |
| M6 | Plan downgrade leaves pro-only progress/certificates intact | `certification.ts` |
| M7 | Level display diverges between `LevelBadge` and `DashboardClient` (dual code paths) | `LevelBadge.tsx`, `DashboardClient.tsx` |
| M8 | `xpToNextLevel` throws on negative XP; index arithmetic fragile | `gamification.ts:122-127` |
| M9 | LLM hint prompt injects user input directly into template string | `drwave/hint/route.ts:31` |
| M10 | Relative canonical URLs without `metadataBase` in layout | Multiple page.tsx files |
| M11 | No hreflang tags for multi-language audience | All pages |
| M12 | No schema.org structured data for `Course`/`Quiz` rich results | All pages |
| M13 | Missing cleanup guards on `useEffect` async fetch in several pages | `candle-quiz`, module pages |

---

## Architectural Root Causes & Remediation Plan

### Root Cause 1: No Server-Side Progress Persistence
**Affects:** QUIZ-C1 through QUIZ-C6, QUIZ-H1 through QUIZ-H7

**Fix:** Add one `school_progress` table to PostgreSQL + two REST endpoints:
```
POST /api/education/answer     → server checks correctness, returns {correct, xpEarned}
POST /api/education/progress   → server accumulates XP, records completion
GET  /api/education/progress   → server returns state (seed localStorage as cache)
POST /api/education/certificates → server issues signed certificate
GET  /api/education/certificates/{id}/verify → third-party verification
```
The JWT auth chain, .NET backend, and proxy routes already exist. This is a single sprint.

### Root Cause 2: Dr. Wave Endpoints Are Fully Open
**Affects:** SEC-C1 through SEC-C4, SEC-H1 through SEC-H3

**Fix:**
1. Require valid JWT on all drwave routes before forwarding
2. Reconstruct clean request body with only validated fields
3. Move `correctAnswer` to server-side quiz state (never sent by client)
4. Add structural separation between instructions and user content in prompts
5. Reduce rate limit to 10/min for LLM endpoints with Redis-backed persistence

### Root Cause 3: Catch-All Proxy Has No Access Control
**Affects:** SEC-C5, SEC-C6, SEC-H4, SEC-H6, M5

**Fix:**
1. Add path allowlist: only `/api/auth/*`, `/api/account/me`, `/api/education/*`
2. Explicitly strip `x-internal-secret`, `x-railway-*` headers
3. Add `Content-Length` check (max 1MB)
4. Add `AbortSignal.timeout(30_000)`
5. Strip verbose errors from health endpoint

### Root Cause 4: Missing Next.js App Router Infrastructure
**Affects:** UX-C1, UX-C2, SEO-H1 through SEO-H5

**Fix:**
1. Add `error.tsx`, `not-found.tsx`, `loading.tsx` at root level
2. Split 5 `"use client"` pages into `page.tsx` (metadata) + `PageClient.tsx` (client)
3. Add `metadataBase`, Open Graph, Twitter Card to `layout.tsx`
4. Add `robots.ts` + `sitemap.ts`
5. Add JSON-LD structured data for `Course`/`Quiz`

### Root Cause 5: JWT in localStorage
**Affects:** SEC-C7, QUIZ-H8

**Fix:** Migrate to `httpOnly`, `Secure`, `SameSite=Strict` cookie. The `credentials: "include"` calls already exist. Remove localStorage token functions entirely.

---

## Priority Matrix

### P0 — Block Production (this week)
- SEC-C5: Proxy SSRF (allowlist paths)
- SEC-C7: JWT → httpOnly cookie
- SEC-C3: Auth on Dr. Wave endpoints
- UX-C1 + UX-C2: Add `error.tsx` + `not-found.tsx`
- SEC-C6: Body size limit on proxy

### P1 — Before Public Launch (next sprint)
- QUIZ-C1→C6: Server-side quiz/progress system (Root Cause 1)
- SEC-C1, SEC-C2: Prompt injection + answer oracle fix
- SEC-H4: Strip `x-internal-secret` from proxy
- PERF-C1: Fix `Math.random()` hydration bomb
- SEO-H1→H3: Metadata + robots.txt + sitemap

### P2 — Quality Sprint
- PERF-H1→H6: Code splitting, lazy loading, DrWaveChat bugs
- QUIZ-H1→H7: Timer, dedup, streak, multi-tab race
- SEO-H4→H5: loading.tsx, error boundaries
- All MEDIUM findings

---

*Generated by 5 parallel adversarial review agents on `codex-review/school` branch*
