# Phase 5: Final QA + Security + Communicating Agent Teams

**Date:** 2026-03-19
**Status:** Approved
**Author:** Claude + User consensus
**Phase:** 5 of 5 (Final)

---

## Problem

Phase 1-4 delivered full platform integration, SMC+EW optimization, Binance demo + Telegram alerts, and pricing/admin real data. But:

1. **Security gaps**: No CSP headers, no input sanitization, no DOMPurify — OWASP Top 10 not fully covered
2. **Marketing dashboard**: 4 buttons disabled as Phase 5 placeholders — no AI Engine connection
3. **E2E test coverage**: Only ~10 tests across 4 files — no admin, security, WebSocket, or trading tests
4. **Agent dashboard**: Still polling REST instead of WebSocket for real-time updates
5. **No cross-domain verification**: Each phase was tested in isolation, no end-to-end regression

## Solution

Deploy 5 parallel communicating agent teams, each owning a domain. Agents share findings via SendMessage and coordinate fixes across boundaries.

---

## 1. Agent Team Architecture

### Communication Model
```
┌─────────────┐     SendMessage      ┌──────────────┐
│  Security   │◄────────────────────►│   Frontend   │
│   Agent     │   "found XSS in     │    Agent     │
│             │    AdminNav input"   │              │
└──────┬──────┘                      └──────┬───────┘
       │                                     │
       │  SendMessage                        │  SendMessage
       │  "validate CSRF                     │  "fix responsive
       │   on these endpoints"               │   on bot page"
       │                                     │
┌──────▼──────┐     SendMessage      ┌──────▼───────┐
│  Backend    │◄────────────────────►│ Integration  │
│   Agent     │   "rate limit        │    Agent     │
│             │    missing on X"     │              │
└──────┬──────┘                      └──────┬───────┘
       │                                     │
       │           SendMessage               │
       │     ┌──────────────┐                │
       └────►│   Trading    │◄───────────────┘
             │    Agent     │
             │              │
             └──────────────┘
```

### Agent Responsibilities

**Security Agent** (OWASP Top 10):
- Add security headers middleware (CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy)
- Scan for XSS vulnerabilities in user-facing inputs
- Verify CSRF token enforcement on all state-changing endpoints
- Check for SQL injection vectors (parameterized queries audit)
- Validate rate limiting on auth endpoints
- Write security-focused E2E tests

**Frontend Agent** (UI/UX Quality):
- Responsive design audit across all pages (mobile/tablet/desktop)
- Accessibility audit (ARIA labels, keyboard navigation, color contrast)
- Performance check (bundle size, LCP, CLS)
- Design system consistency (shadcn/ui patterns, spacing, typography)
- Fix any issues found by security agent in frontend components

**Backend Agent** (API Hardening):
- Error handling review — consistent error response format
- Rate limiting verification on sensitive endpoints (/auth/*, /admin/*)
- Logging gaps — ensure all admin actions are audit-logged
- API response validation — no internal data leakage
- Fix any issues found by security agent in API layer

**Trading Agent** (Bot Logic Integrity):
- Order seal system verification — immutable TP/SL after placement
- Reconciliation logic validation — 30s batch buffer, position sync
- Kill switch E2E — verify bot stops within acceptable latency
- Demo mode isolation — no real trades in demo mode
- WebSocket fill handling verification (<200ms target)

**Integration Agent** (Cross-System + Marketing):
- Marketing dashboard completion — wire 4 placeholder buttons to AI Engine
- WebSocket reliability tests — reconnection, message ordering
- Cross-page data flow validation — TradingContext state sync
- Agent dashboard: upgrade from REST polling to WebSocket where possible
- E2E integration tests spanning multiple pages

---

## 2. Security Hardening

### 2a. Security Headers Middleware

Create `frontend/middleware.ts` security headers (or extend existing):

```typescript
// Add to next.config.ts headers() function
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://js.stripe.com https://*.sentry.io",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https: blob:",
      "font-src 'self' data:",
      "connect-src 'self' ws://localhost:* wss://*.u2algo.com https://*.u2algo.com https://*.sentry.io https://api.stripe.com https://data-api.binance.vision wss://stream.binance.com https://api.binance.com",
      "frame-src https://js.stripe.com",
      "frame-ancestors 'none'",
    ].join('; '),
  },
];
```

**Note:** CSP uses `'unsafe-eval'` + `'unsafe-inline'` because Next.js requires them. This is a Phase 5 baseline; nonce-based CSP is a post-launch hardening target. Binance domains are required for trading data feeds. Sentry domains are required for error reporting.

### 2b. Input Sanitization

Add DOMPurify for any user-generated content rendering:
- Admin notes/comments
- User profile display names
- Any `dangerouslySetInnerHTML` usage (search and fix)

### 2c. Security E2E Tests

New file `frontend/e2e/security.spec.ts`:
- XSS injection in auth forms (script tags, event handlers)
- CSRF token present on POST requests
- Admin pages redirect unauthenticated users
- Admin pages show "Access Denied" for non-admin users
- No internal API URLs exposed in page source
- Security headers present in responses

---

## 3. Marketing Dashboard Completion

### Current State
4 disabled buttons in `MarketingDashboard.tsx` with Phase 5 badges.

### Target State
All 4 buttons functional with proper UX:

| Button | Endpoint (via swarm proxy) | AI Engine Path | UX |
|--------|---------------------------|----------------|-----|
| Weekly Content Cycle | `POST /api/swarm?action=marketing-weekly-cycle` | `/marketing/run-weekly-cycle` | Region dropdown + article count → "Task submitted" status → check reports |
| Quick Social Post | `POST /api/swarm?action=marketing-social-cycle` | `/marketing/run-social-cycle` | Platform selector + topic input → "Task submitted" status |
| SEO Audit | `POST /api/swarm?action=marketing-seo-audit` | `/marketing/seo-audit` | One-click → "Task submitted, results saved to reports" |
| Meta Tags | `POST /api/swarm?action=marketing-meta-tags` | `/marketing/generate-all-meta-tags` | One-click → "Task submitted for all pages + locales" |

**Note:** All 4 AI Engine marketing endpoints use `BackgroundTasks` and return `{"status": "started", "message": "..."}` immediately. There is no polling endpoint for task completion. UX should reflect this: show "Task submitted" confirmation, not a progress bar. Users check `docs/marketing/reports/` for results.

### Implementation

**3a. Swarm API Route Extensions**
Add to `frontend/app/api/swarm/route.ts` POST handler (not GET):
```typescript
case "marketing-weekly-cycle":
  path = "/marketing/run-weekly-cycle";
  break;
case "marketing-social-cycle":
  path = "/marketing/run-social-cycle";
  break;
case "marketing-seo-audit":
  path = "/marketing/seo-audit";
  break;
case "marketing-meta-tags":
  path = "/marketing/generate-all-meta-tags";
  break;
```

**3b. Marketing Dashboard UI**
Replace disabled placeholders with:
- Region selector (TR, US, EU, TH, AR, RU, ZH) — dropdown using AI Engine's 6 regions
- Platform selector for social post (twitter, facebook, instagram, tradingview)
- Article count input preserved for weekly cycle
- Topic input preserved for social post
- Loading states while API call in flight
- "Task submitted" success message (not progress bar — background tasks)
- Error handling with toast notifications for AI Engine unreachable

**3c. AI Engine Request Formats**
- Weekly Cycle: `{ num_articles: 3, target_locales: ["en","tr"], primary_locale: "en" }`
- Social Cycle: `{ topic: "BTC breakout", locale: "en", platforms: ["twitter","facebook"] }`
- SEO Audit: `{}` (no body, background task)
- Meta Tags: `{}` (no body, generates for all pages + all 6 locales)

---

## 4. E2E Test Coverage Expansion

### New Test Files

**`e2e/admin.spec.ts`** (~8 tests):
- Admin dashboard loads with stats
- Users page: search, filter, pagination
- Bots page: kill switch toggle
- Payments page: filter by provider
- Audit page: filter by action, CSV export
- Marketing page: content generation flow
- Non-admin user gets "Access Denied"
- Unauthenticated user redirected to /auth

**`e2e/security.spec.ts`** (~6 tests):
- XSS injection attempts blocked
- CSRF token in POST requests
- Security headers present
- No API URLs in page source
- Rate limiting on auth endpoints
- Admin routes protected

**`e2e/trading.spec.ts`** (~6 tests):
- Bot page loads with status
- Symbol selection syncs across pages (TradingContext)
- Signal click navigates to chart
- Kill switch activates/deactivates
- Demo mode indicator visible
- Portfolio summary bar displays

**`e2e/websocket.spec.ts`** (~4 tests):
- WebSocket connects on page load
- Reconnects after disconnect
- Signal toast appears on new signal
- Risk alert toast appears on alert

### Target: 30+ new tests across 4 files

---

## 5. Agent Dashboard WebSocket Upgrade

### Current
`AgentDashboard.tsx` polls `/api/swarm?action=status` every 10 seconds.

### Change
Add WebSocket event types for agent status updates:
- `agent:status_change` — agent goes online/offline/busy
- `agent:task_update` — task started/completed/failed

Keep REST polling as fallback (30s instead of 10s) when WebSocket is disconnected.

---

## 6. File Changes

### New Files
- `frontend/e2e/admin.spec.ts` — Admin page E2E tests
- `frontend/e2e/security.spec.ts` — Security E2E tests
- `frontend/e2e/trading.spec.ts` — Trading flow E2E tests
- `frontend/e2e/websocket.spec.ts` — WebSocket E2E tests

### Modified Files
- `frontend/middleware.ts` — Add security headers (or create if not exists)
- `frontend/app/admin/marketing/MarketingDashboard.tsx` — Wire placeholders to real endpoints
- `frontend/app/admin/agents/AgentDashboard.tsx` — WebSocket upgrade + remove mock comment
- `frontend/app/api/swarm/route.ts` — Add content-generate, content-bulk, seo-audit, meta-tags actions
- `frontend/next.config.ts` — Security headers config (if middleware approach not used)

### Protected (NO changes)
- `backend/**` — No backend modifications without explicit approval
- `ai-engine/**` — Existing endpoints sufficient
- `database/**` — No schema changes

---

## 7. Edge Cases

- **AI Engine offline**: Marketing buttons show "AI Engine unavailable" with retry button
- **Content generation timeout**: 30s timeout with abort controller, show timeout message
- **Empty SEO audit**: Show "No issues found" with green checkmark
- **WebSocket + Security headers**: CSP must allow ws:// connections to localhost and production WS URL
- **DOMPurify + React**: Use `dompurify` package with `sanitize()` before any raw HTML rendering
- **E2E tests + auth**: Use Playwright's storageState for authenticated test sessions
- **Rate limiting false positives**: E2E tests should use unique test accounts to avoid triggering rate limits
- **Mobile marketing dashboard**: Stack action cards vertically, full-width forms

---

## 8. Success Criteria

- [ ] All security headers present in responses (CSP, X-Frame-Options, etc.)
- [ ] No XSS vulnerabilities in user-facing inputs
- [ ] Marketing dashboard: all 4 buttons functional
- [ ] E2E test count: 30+ tests (up from ~10)
- [ ] Agent dashboard: WebSocket real-time updates
- [ ] All existing functionality regression-free
- [ ] Platform ready for production launch
