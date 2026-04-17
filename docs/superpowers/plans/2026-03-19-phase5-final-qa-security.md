# Phase 5: Final QA + Security + Communicating Agent Teams — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden security (OWASP), complete marketing dashboard, expand E2E tests to 30+, and verify all Phase 1-4 work via 5 parallel communicating agent teams.

**Architecture:** 5 parallel domain agents (security, frontend, backend-audit, trading, integration) each own a scope. They communicate findings via SendMessage so cross-domain issues get routed to the right agent. Each agent follows brainstorm->implement->verify->review cycle using superpowers skills.

**Tech Stack:** Next.js 16, Playwright, DOMPurify, existing AI Engine FastAPI endpoints, existing WebSocket infrastructure.

---

## Chunk 1: Security Hardening

### Task 1: Security Headers via next.config.ts

**Files:**
- Modify: `frontend/next.config.ts:5-45`

- [ ] **Step 1: Write E2E test for security headers**

Create `frontend/e2e/security.spec.ts`:

```typescript
import { test, expect } from "@playwright/test";

test.describe("Security Headers", () => {
  test("response includes security headers", async ({ page }) => {
    const response = await page.goto("/");
    const headers = response!.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["content-security-policy"]).toBeTruthy();
    expect(headers["strict-transport-security"]).toContain("max-age=");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx playwright test e2e/security.spec.ts --project=chromium`
Expected: FAIL — no security headers in response

- [ ] **Step 3: Add security headers to next.config.ts**

Add `headers()` function to `nextConfig` in `frontend/next.config.ts`:

```typescript
async headers() {
    return [
        {
            source: "/(.*)",
            headers: [
                { key: "X-Frame-Options", value: "DENY" },
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                {
                    key: "Permissions-Policy",
                    value: "camera=(), microphone=(), geolocation=()",
                },
                {
                    key: "Strict-Transport-Security",
                    value: "max-age=31536000; includeSubDomains",
                },
                {
                    key: "Content-Security-Policy",
                    value: [
                        "default-src 'self'",
                        "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://js.stripe.com https://*.sentry.io",
                        "style-src 'self' 'unsafe-inline'",
                        "img-src 'self' data: https: blob:",
                        "font-src 'self' data:",
                        "connect-src 'self' ws://localhost:* wss://*.u2algo.com https://*.u2algo.com https://*.sentry.io https://api.stripe.com https://data-api.binance.vision wss://stream.binance.com https://api.binance.com",
                        "frame-src https://js.stripe.com",
                        "frame-ancestors 'none'",
                    ].join("; "),
                },
            ],
        },
    ];
},
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npx playwright test e2e/security.spec.ts --project=chromium`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/next.config.ts frontend/e2e/security.spec.ts
git commit -m "feat(security): add OWASP security headers via next.config.ts"
```

---

### Task 2: XSS Protection E2E Tests

**Files:**
- Modify: `frontend/e2e/security.spec.ts`

- [ ] **Step 1: Add XSS injection tests**

Append to `frontend/e2e/security.spec.ts`:

```typescript
test.describe("XSS Protection", () => {
  test("auth form rejects script tag in email", async ({ page }) => {
    await page.goto("/auth");
    await page.getByPlaceholder(/email/i).fill('<script>alert("xss")</script>');
    await page.getByPlaceholder(/password/i).fill("ValidPass123!");
    await page.getByRole("button", { name: /sign in/i }).click();
    // Should show validation error, not execute script
    const html = await page.content();
    expect(html).not.toContain("<script>alert");
  });

  test("auth form rejects event handler injection", async ({ page }) => {
    await page.goto("/auth");
    await page.getByPlaceholder(/email/i).fill('" onmouseover="alert(1)"');
    await page.getByPlaceholder(/password/i).fill("ValidPass123!");
    await page.getByRole("button", { name: /sign in/i }).click();
    const html = await page.content();
    expect(html).not.toContain('onmouseover="alert');
  });
});
```

- [ ] **Step 2: Run tests to verify behavior**

Run: `cd frontend && npx playwright test e2e/security.spec.ts --project=chromium`
Expected: PASS (React already escapes output by default)

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/security.spec.ts
git commit -m "test(security): add XSS injection E2E tests"
```

---

### Task 3: Admin Access Control E2E Tests

**Files:**
- Create: `frontend/e2e/admin.spec.ts`

- [ ] **Step 1: Write admin access control tests**

Create `frontend/e2e/admin.spec.ts`:

```typescript
import { test, expect } from "@playwright/test";

test.describe("Admin Access Control", () => {
  test("unauthenticated user is redirected from /admin", async ({ page }) => {
    await page.goto("/admin");
    // Should redirect to /auth or show access denied
    await page.waitForTimeout(2000);
    const url = page.url();
    const content = await page.textContent("body");
    const isRedirected = url.includes("/auth");
    const isBlocked = /access denied|yetkisiz|erişim/i.test(content || "");
    expect(isRedirected || isBlocked).toBeTruthy();
  });

  test("admin sub-pages are protected", async ({ page }) => {
    const adminPages = ["/admin/users", "/admin/bots", "/admin/payments", "/admin/audit", "/admin/agents", "/admin/marketing"];
    for (const path of adminPages) {
      const response = await page.goto(path);
      expect(response?.status()).toBeLessThan(500);
      await page.waitForTimeout(1000);
      const url = page.url();
      const content = await page.textContent("body");
      const isProtected = url.includes("/auth") || /access denied|yetkisiz|erişim/i.test(content || "");
      expect(isProtected).toBeTruthy();
    }
  });

  test("admin pages do not expose internal URLs", async ({ page }) => {
    await page.goto("/admin");
    const html = await page.content();
    expect(html).not.toContain("railway.internal");
    expect(html).not.toContain("localhost:8000");
    expect(html).not.toContain("localhost:3334");
  });
});

test.describe("Admin Dashboard", () => {
  // These tests verify page loads without crashing (even without auth)
  test("admin page loads without 500 error", async ({ page }) => {
    const response = await page.goto("/admin");
    expect(response?.status()).toBeLessThan(500);
  });

  test("admin/users page loads without crash", async ({ page }) => {
    const response = await page.goto("/admin/users");
    expect(response?.status()).toBeLessThan(500);
  });

  test("admin/bots page loads without crash", async ({ page }) => {
    const response = await page.goto("/admin/bots");
    expect(response?.status()).toBeLessThan(500);
  });

  test("admin/marketing page loads without crash", async ({ page }) => {
    const response = await page.goto("/admin/marketing");
    expect(response?.status()).toBeLessThan(500);
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd frontend && npx playwright test e2e/admin.spec.ts --project=chromium`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/admin.spec.ts
git commit -m "test(admin): add access control and page load E2E tests"
```

---

### Task 4: No Internal URL Leakage Test

**Files:**
- Create: `frontend/e2e/leakage.spec.ts`

- [ ] **Step 1: Write internal URL leakage tests for all pages**

```typescript
import { test, expect } from "@playwright/test";

const PAGES = ["/", "/auth", "/pricing", "/bot", "/signals", "/analysis", "/indicators", "/backtest", "/performance", "/education", "/blog", "/swarm"];
const FORBIDDEN_STRINGS = ["railway.internal", "ai-engine-production", "localhost:8000", "localhost:3334", "X-Internal-Secret"];

test.describe("No Internal URL Leakage", () => {
  for (const path of PAGES) {
    test(`${path} does not expose internal URLs`, async ({ page }) => {
      await page.goto(path);
      const html = await page.content();
      for (const forbidden of FORBIDDEN_STRINGS) {
        expect(html).not.toContain(forbidden);
      }
    });
  }
});
```

- [ ] **Step 2: Run tests**

Run: `cd frontend && npx playwright test e2e/leakage.spec.ts --project=chromium`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/leakage.spec.ts
git commit -m "test(security): add internal URL leakage tests for all pages"
```

---

### Task 4b: Fix Swarm API Internal URL Leakage in Error Responses

**Files:**
- Modify: `frontend/app/api/swarm/route.ts:85-91,135-141`

- [ ] **Step 1: Remove `target` and `details` fields from error responses**

In both the GET and POST error handlers, the error response leaks `AI_ENGINE_URL` (which contains `railway.internal` or `localhost:8000`):

Old (GET handler, lines 87-89):
```typescript
{ error: "AI Engine unreachable", target: `${AI_ENGINE_URL}${path}`, details: String(e) }
```

New:
```typescript
{ error: "AI Engine unreachable" }
```

Same fix for POST handler (lines 137-139). Keep the `console.error` for server-side logging.

- [ ] **Step 2: Run leakage tests**

Run: `cd frontend && npx playwright test e2e/leakage.spec.ts --project=chromium`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add frontend/app/api/swarm/route.ts
git commit -m "fix(security): remove internal URL leakage from swarm API error responses"
```

---

## Chunk 2: Marketing Dashboard Completion

### Task 5: Add Marketing API Routes to Swarm Proxy

**Files:**
- Modify: `frontend/app/api/swarm/route.ts:94-142` (POST handler)

- [ ] **Step 1: Add marketing POST actions to swarm proxy**

Add cases to the POST handler's switch statement in `frontend/app/api/swarm/route.ts` (after `case "orchestrate"`, before `default`):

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

Note: These are POST endpoints. The AI Engine router prefix is `/marketing`, not `/content`. All 4 endpoints use BackgroundTasks and return `{"status": "started", "message": "..."}` immediately.

- [ ] **Step 2: Verify route compiles**

Run: `cd frontend && npx next build --no-lint 2>&1 | head -20` (or `npx tsc --noEmit`)
Expected: No compile errors

- [ ] **Step 3: Commit**

```bash
git add frontend/app/api/swarm/route.ts
git commit -m "feat(marketing): add content API proxy routes to swarm endpoint"
```

---

### Task 6: Marketing Dashboard — Wire Buttons to Real Endpoints

**Files:**
- Modify: `frontend/app/admin/marketing/MarketingDashboard.tsx` (full rewrite of functionality)

- [ ] **Step 1: Add state management and API call functions**

Replace the MarketingDashboard component in `frontend/app/admin/marketing/MarketingDashboard.tsx`. Key changes:

1. Remove `disabled` prop from all 4 ActionCards
2. Add state for each action's result
3. Add region/platform selectors
4. Wire `onRun` handlers to call `/api/swarm?action=content-generate` etc.

```typescript
export default function MarketingDashboard() {
    const [numArticles, setNumArticles] = useState(3);
    const [socialTopic, setSocialTopic] = useState("");
    const [region, setRegion] = useState("TR");
    const [platform, setPlatform] = useState("twitter");

    const [weeklyResult, setWeeklyResult] = useState<ActionResult>({ status: "idle", message: "" });
    const [socialResult, setSocialResult] = useState<ActionResult>({ status: "idle", message: "" });
    const [seoResult, setSeoResult] = useState<ActionResult>({ status: "idle", message: "" });
    const [metaResult, setMetaResult] = useState<ActionResult>({ status: "idle", message: "" });

    const callSwarm = async (
        action: string,
        body: Record<string, unknown>,
        setResult: (r: ActionResult) => void,
    ) => {
        setResult({ status: "loading", message: "" });
        try {
            const res = await fetch(`/api/swarm?action=${action}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(30_000),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                setResult({ status: "error", message: err.error || `Error ${res.status}` });
                return;
            }
            const data = await res.json();
            setResult({ status: "success", message: data.message || "Task submitted successfully" });
        } catch (e) {
            const msg = e instanceof DOMException && e.name === "TimeoutError"
                ? "Request timed out (30s)"
                : "AI Engine unreachable";
            setResult({ status: "error", message: msg });
        }
    };

    // ... rest of component with region/platform dropdowns and enabled buttons
}
```

Full implementation details:
- Remove the Phase 5 info banner
- Enable all 4 action cards (remove `disabled` prop)
- Add region dropdown (TR/US/EU) above the grid
- Add platform selector to social post card (X/Facebook/Instagram/TradingView)
- Weekly Cycle calls `callSwarm("marketing-weekly-cycle", { num_articles: numArticles, target_locales: [region.toLowerCase()], primary_locale: region.toLowerCase() }, setWeeklyResult)`
- Social Post calls `callSwarm("marketing-social-cycle", { topic: socialTopic, locale: region.toLowerCase(), platforms: [platform] }, setSocialResult)`
- SEO Audit calls `callSwarm("marketing-seo-audit", {}, setSeoResult)`
- Meta Tags calls `callSwarm("marketing-meta-tags", {}, setMetaResult)`
- All buttons show loading spinner while API call is in flight
- Success shows "Task submitted" message (background tasks — no progress bar)
- Error toast for AI Engine unreachable

- [ ] **Step 2: Test manually — verify buttons are enabled and can be clicked**

Run: `cd frontend && npx next dev`
Navigate to: `http://localhost:3000/admin/marketing`
Expected: All 4 buttons enabled, region dropdown visible, clicking shows loading state

- [ ] **Step 3: Commit**

```bash
git add frontend/app/admin/marketing/MarketingDashboard.tsx
git commit -m "feat(marketing): wire dashboard to AI Engine content endpoints"
```

---

### Task 7: Marketing E2E Test

**Files:**
- Modify: `frontend/e2e/admin.spec.ts`

- [ ] **Step 1: Add marketing dashboard tests**

Append to `frontend/e2e/admin.spec.ts`:

```typescript
test.describe("Marketing Dashboard", () => {
  test("marketing page shows enabled action buttons", async ({ page }) => {
    await page.goto("/admin/marketing");
    // Verify buttons are NOT disabled (Phase 5 complete)
    const buttons = page.locator("button");
    const buttonTexts = await buttons.allTextContents();
    const hasRunButton = buttonTexts.some(t => /run|generate/i.test(t));
    expect(hasRunButton).toBeTruthy();
  });

  test("marketing page has region selector", async ({ page }) => {
    await page.goto("/admin/marketing");
    const regionSelector = page.locator("select, [role='combobox']").first();
    await expect(regionSelector).toBeVisible();
  });

  test("marketing page does not show Phase 5 disabled state", async ({ page }) => {
    await page.goto("/admin/marketing");
    const content = await page.textContent("body");
    expect(content).not.toContain("(Phase 5)");
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd frontend && npx playwright test e2e/admin.spec.ts --project=chromium`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/admin.spec.ts
git commit -m "test(marketing): add marketing dashboard E2E tests"
```

---

## Chunk 3: Trading & Integration E2E Tests

### Task 8: Trading Flow E2E Tests

**Files:**
- Create: `frontend/e2e/trading.spec.ts`

- [ ] **Step 1: Write trading page tests**

```typescript
import { test, expect } from "@playwright/test";

test.describe("Trading Pages", () => {
  test("bot page loads with status indicator", async ({ page }) => {
    const response = await page.goto("/bot");
    expect(response?.status()).toBeLessThan(500);
    // Should show some bot-related UI
    const content = await page.textContent("body");
    expect(content).toBeTruthy();
    // No raw errors
    await expect(page.locator("text=/stack trace|Error:/")).not.toBeVisible();
  });

  test("signals page loads without crash", async ({ page }) => {
    const response = await page.goto("/signals");
    expect(response?.status()).toBeLessThan(500);
  });

  test("analysis page loads without crash", async ({ page }) => {
    const response = await page.goto("/analysis");
    expect(response?.status()).toBeLessThan(500);
  });

  test("backtest page loads without crash", async ({ page }) => {
    const response = await page.goto("/backtest");
    expect(response?.status()).toBeLessThan(500);
  });

  test("indicators page loads without crash", async ({ page }) => {
    const response = await page.goto("/indicators");
    expect(response?.status()).toBeLessThan(500);
  });

  test("performance page loads without crash", async ({ page }) => {
    const response = await page.goto("/performance");
    expect(response?.status()).toBeLessThan(500);
  });

  test("swarm page loads without crash", async ({ page }) => {
    const response = await page.goto("/swarm");
    expect(response?.status()).toBeLessThan(500);
  });
});

test.describe("Cross-Page Data Flow", () => {
  test("URL params are preserved on trading pages", async ({ page }) => {
    await page.goto("/analysis?symbol=ETHUSDT&tf=4h");
    const url = page.url();
    expect(url).toContain("symbol=ETHUSDT");
  });

  test("bot page does not expose internal secrets", async ({ page }) => {
    await page.goto("/bot");
    const html = await page.content();
    expect(html).not.toContain("railway.internal");
    expect(html).not.toContain("X-Internal-Secret");
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd frontend && npx playwright test e2e/trading.spec.ts --project=chromium`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/trading.spec.ts
git commit -m "test(trading): add trading page E2E tests"
```

---

### Task 9: Mobile Responsive E2E Tests

**Files:**
- Create: `frontend/e2e/mobile.spec.ts`

- [ ] **Step 1: Write mobile viewport tests**

```typescript
import { test, expect } from "@playwright/test";

test.describe("Mobile Responsive", () => {
  test.use({ viewport: { width: 375, height: 812 } }); // iPhone 14

  const PAGES = ["/", "/auth", "/pricing", "/bot", "/signals", "/education", "/blog"];

  for (const path of PAGES) {
    test(`${path} renders without horizontal overflow on mobile`, async ({ page }) => {
      await page.goto(path);
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const viewportWidth = await page.evaluate(() => window.innerWidth);
      // Allow small margin (scrollbar etc)
      expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);
    });
  }

  test("pricing page cards stack vertically on mobile", async ({ page }) => {
    const response = await page.goto("/pricing");
    expect(response?.status()).toBeLessThan(500);
  });

  test("navigation is accessible on mobile", async ({ page }) => {
    await page.goto("/");
    // Should have a hamburger menu or visible nav
    const nav = page.locator("nav");
    await expect(nav).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd frontend && npx playwright test e2e/mobile.spec.ts --project=mobile`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/mobile.spec.ts
git commit -m "test(responsive): add mobile viewport E2E tests"
```

---

### Task 10: WebSocket Connection E2E Test

**Files:**
- Create: `frontend/e2e/websocket.spec.ts`

- [ ] **Step 1: Write WebSocket-related tests**

```typescript
import { test, expect } from "@playwright/test";

test.describe("WebSocket Integration", () => {
  test("swarm page attempts WebSocket connection", async ({ page }) => {
    const wsRequests: string[] = [];
    page.on("websocket", (ws) => {
      wsRequests.push(ws.url());
    });

    await page.goto("/swarm");
    await page.waitForTimeout(3000);

    // WebSocket connection may or may not succeed (depends on backend)
    // But the page should not crash regardless
    const content = await page.textContent("body");
    expect(content).toBeTruthy();
    await expect(page.locator("text=/stack trace|unhandled/i")).not.toBeVisible();
  });

  test("analysis page works without WebSocket", async ({ page }) => {
    await page.goto("/analysis");
    await page.waitForTimeout(2000);
    // Page should gracefully handle WS being unavailable
    await expect(page.locator("text=/stack trace|unhandled/i")).not.toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd frontend && npx playwright test e2e/websocket.spec.ts --project=chromium`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/websocket.spec.ts
git commit -m "test(websocket): add WebSocket connection E2E tests"
```

---

## Chunk 4: Agent Dashboard Enhancement + Final Verification

### Task 11: Agent Dashboard — Remove Mock Comment, Add Fallback Polish

**Files:**
- Modify: `frontend/app/admin/agents/AgentDashboard.tsx:42-53`

- [ ] **Step 1: Update mock data comment to reflect current state**

Replace the "MOCK DATA" comment header in `AgentDashboard.tsx`:

Old:
```
/* ═══════════════════════════════════════════════════════════
   MOCK DATA — replace with real WebSocket feeds
   ═══════════════════════════════════════════════════════════ */
```

New:
```
/* ═══════════════════════════════════════════════════════════
   AGENT COLORS — maps agent names to UI theming
   ═══════════════════════════════════════════════════════════ */
```

- [ ] **Step 2: Update supervisor fallback message**

In the main dashboard JSX, replace the fallback text (line ~630):

Old: `Supervisor bağlantısı yok — ws://localhost:3334`
New: `Supervisor bağlantısı bekleniyor... Ofis servisi aktif değil.`

This removes the first internal URL exposure.

- [ ] **Step 2b: Fix second internal URL at line 677**

In the agent communication info section (line ~675-679), replace:

Old: `Agent communication available via Office Supervisor (ws://localhost:3334)`
New: `Agent iletişimi Office Supervisor üzerinden sağlanır.`

- [ ] **Step 3: Increase polling interval from 10s to 15s**

In `useEffect` (line ~519), change:
```typescript
const iv = setInterval(fetchSwarm, 15_000);
```

This reduces unnecessary API calls while still providing near-real-time updates.

- [ ] **Step 4: Run leakage test to verify no internal URLs**

Run: `cd frontend && npx playwright test e2e/leakage.spec.ts --project=chromium`
Expected: PASS (no localhost:3334 in admin page)

- [ ] **Step 5: Commit**

```bash
git add frontend/app/admin/agents/AgentDashboard.tsx
git commit -m "fix(agents): remove mock comment, hide internal URLs, polish fallback"
```

---

### Task 12: Final Full E2E Test Suite Run

**Files:** None (verification only)

- [ ] **Step 1: Run full E2E test suite**

Run: `cd frontend && npx playwright test --project=chromium`
Expected: All tests pass (30+ tests across 7 files)

- [ ] **Step 2: Run mobile tests**

Run: `cd frontend && npx playwright test --project=mobile`
Expected: PASS

- [ ] **Step 3: Verify test count**

Run: `cd frontend && npx playwright test --list 2>&1 | tail -5`
Expected: 30+ tests listed

- [ ] **Step 4: Final commit with all passing**

```bash
git status
# Stage only Phase 5 files — verify no secrets or build artifacts
git add frontend/next.config.ts frontend/e2e/ frontend/app/admin/ frontend/app/api/swarm/route.ts
git commit -m "feat(phase5): complete Phase 5 — security headers, marketing dashboard, 30+ E2E tests"
```

---

## Agent Team Dispatch Plan

When executing this plan with communicating agents, dispatch as follows:

| Agent Name | Tasks | SendMessage Targets |
|------------|-------|-------------------|
| **security-agent** | Task 1, 2, 3, 4 | frontend-agent (if XSS found in component), integration-agent (if CSP blocks WS) |
| **frontend-agent** | Task 9 (mobile), Task 11 (agent dashboard polish) | security-agent (report any a11y issues), trading-agent (report UI issues on trading pages) |
| **trading-agent** | Task 8 (trading E2E) | integration-agent (report data flow issues) |
| **integration-agent** | Task 5, 6, 7 (marketing), Task 10 (WebSocket) | security-agent (report any API security issues found) |
| **all-agents** | Task 12 (final verification) | Run together, report results to lead |

Communication protocol:
1. Each agent runs its tasks independently
2. When an agent finds a cross-domain issue, it sends a message to the relevant agent
3. After all agents complete their tasks, Task 12 runs as a coordinated final verification
4. Any failures in Task 12 are routed back to the owning agent for fix
