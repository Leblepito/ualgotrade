# Day 1: E2E Test Setup + Playwright

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Playwright E2E test framework kurulumu ve kritik akislar (auth, navigation, bot page) icin ilk testler.

**Architecture:** Playwright Next.js dev server'a karsi calisir. Test helper'lar auth state'i mock'lar. CI'da headless chrome ile kosar.

**Tech Stack:** @playwright/test, Playwright Test Runner, GitHub Actions

---

## Chunk 1: Playwright Setup

### Task 1: Install Playwright

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/playwright.config.ts`
- Create: `frontend/.gitignore` entry for test artifacts

- [ ] **Step 1: Install Playwright and browsers**

```bash
cd frontend && npm install -D @playwright/test && npx playwright install chromium
```

- [ ] **Step 2: Create playwright.config.ts**

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "github" : "html",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile",
      use: { ...devices["iPhone 14"] },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
```

- [ ] **Step 3: Add test scripts to package.json**

Add to `scripts` in package.json:
```json
"test:e2e": "playwright test",
"test:e2e:ui": "playwright test --ui",
"test:e2e:headed": "playwright test --headed"
```

- [ ] **Step 4: Add gitignore entries**

Append to `frontend/.gitignore`:
```
# Playwright
/test-results/
/playwright-report/
/blob-report/
/playwright/.cache/
/e2e/.auth/
```

- [ ] **Step 5: Create e2e directory structure**

```bash
mkdir -p frontend/e2e/fixtures
```

- [ ] **Step 6: Verify Playwright runs**

```bash
cd frontend && npx playwright test --version
```
Expected: version number printed, no errors.

- [ ] **Step 7: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/playwright.config.ts frontend/.gitignore
git commit -m "chore: add Playwright E2E test framework setup"
```

---

### Task 2: Test Helper — Auth Fixture

**Files:**
- Create: `frontend/e2e/fixtures/auth.ts`

- [ ] **Step 1: Create auth fixture for reusable login state**

```ts
import { test as base, expect } from "@playwright/test";

// Extend base test with auth helpers
export const test = base.extend<{ authPage: void }>({
  authPage: [
    async ({ page }, use) => {
      // Navigate to auth page
      await page.goto("/auth");
      await use();
    },
    { auto: false },
  ],
});

export { expect };

// Helper: fill sign-in form
export async function fillSignIn(
  page: import("@playwright/test").Page,
  email: string,
  password: string
) {
  await page.getByPlaceholder(/email/i).fill(email);
  await page.getByPlaceholder(/password/i).fill(password);
}

// Helper: wait for navigation away from auth
export async function waitForAuthRedirect(page: import("@playwright/test").Page) {
  await page.waitForURL((url) => !url.pathname.startsWith("/auth"), {
    timeout: 10_000,
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/e2e/fixtures/auth.ts
git commit -m "test: add auth E2E test fixtures"
```

---

## Chunk 2: Critical Flow Tests

### Task 3: Auth Page Tests

**Files:**
- Create: `frontend/e2e/auth.spec.ts`

- [ ] **Step 1: Write auth page load and form tests**

```ts
import { test, expect } from "@playwright/test";

test.describe("Auth Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth");
  });

  test("renders sign-in form by default", async ({ page }) => {
    await expect(page.getByPlaceholder(/email/i)).toBeVisible();
    await expect(page.getByPlaceholder(/password/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("switches to sign-up mode", async ({ page }) => {
    await page.getByText(/sign up/i).click();
    await expect(page.getByPlaceholder(/name/i)).toBeVisible();
  });

  test("shows validation error for empty email", async ({ page }) => {
    await page.getByRole("button", { name: /sign in/i }).click();
    // Expect some error text visible
    const errorText = page.locator("text=/email|required/i");
    await expect(errorText).toBeVisible({ timeout: 3_000 });
  });

  test("shows validation error for short password", async ({ page }) => {
    await page.getByPlaceholder(/email/i).fill("test@test.com");
    await page.getByPlaceholder(/password/i).fill("12");
    await page.getByRole("button", { name: /sign in/i }).click();
    const errorText = page.locator("text=/password|short|minimum/i");
    await expect(errorText).toBeVisible({ timeout: 3_000 });
  });
});
```

- [ ] **Step 2: Run tests to verify they work**

```bash
cd frontend && npx playwright test auth.spec.ts --project=chromium
```
Expected: Tests run against dev server. Form render tests should PASS. Validation tests depend on actual UI behavior.

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/auth.spec.ts
git commit -m "test(e2e): add auth page form and validation tests"
```

---

### Task 4: Navigation Tests

**Files:**
- Create: `frontend/e2e/navigation.spec.ts`

- [ ] **Step 1: Write navigation tests for all major routes**

```ts
import { test, expect } from "@playwright/test";

const PUBLIC_ROUTES = [
  { path: "/", title: /u2algo/i },
  { path: "/auth", title: /sign|login|u2algo/i },
  { path: "/pricing", title: /pricing|plan/i },
  { path: "/education", title: /education|learn/i },
  { path: "/education/games", title: /game/i },
  { path: "/blog", title: /blog|news/i },
];

test.describe("Public Navigation", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route.path} loads without error`, async ({ page }) => {
      const response = await page.goto(route.path);
      expect(response?.status()).toBeLessThan(400);
      // Page should not show unhandled error
      await expect(page.locator("text=/unhandled|unexpected error/i")).not.toBeVisible();
    });
  }
});

test.describe("Navbar Links", () => {
  test("navbar is visible on homepage", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("nav")).toBeVisible();
  });

  test("logo links to homepage", async ({ page }) => {
    await page.goto("/education");
    await page.locator("nav a").first().click();
    await expect(page).toHaveURL("/");
  });
});

test.describe("Mobile Navigation", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("mobile menu toggle works", async ({ page }) => {
    await page.goto("/");
    // Look for hamburger menu button
    const menuButton = page.locator("nav button, nav [role='button']").first();
    if (await menuButton.isVisible()) {
      await menuButton.click();
      // Some nav links should now be visible
      await expect(page.getByText(/indicator|backtest|education/i).first()).toBeVisible();
    }
  });
});
```

- [ ] **Step 2: Run navigation tests**

```bash
cd frontend && npx playwright test navigation.spec.ts --project=chromium
```
Expected: All public routes return 200, no error screens.

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/navigation.spec.ts
git commit -m "test(e2e): add navigation and route accessibility tests"
```

---

### Task 5: Bot Page Tests

**Files:**
- Create: `frontend/e2e/bot.spec.ts`

- [ ] **Step 1: Write bot page graceful degradation tests**

```ts
import { test, expect } from "@playwright/test";

test.describe("Bot Page", () => {
  test("bot page loads without crash", async ({ page }) => {
    const response = await page.goto("/bot");
    expect(response?.status()).toBeLessThan(500);
  });

  test("shows loading or status indicator", async ({ page }) => {
    await page.goto("/bot");
    // Should show some UI even if ai-engine is down
    const pageContent = await page.textContent("body");
    expect(pageContent).toBeTruthy();
    // Should not show raw error/stack trace
    await expect(page.locator("text=/stack trace|Error:/")).not.toBeVisible();
  });

  test("does not expose internal API URLs", async ({ page }) => {
    await page.goto("/bot");
    const html = await page.content();
    expect(html).not.toContain("railway.internal");
    expect(html).not.toContain("ai-engine-production");
    expect(html).not.toContain("localhost:8000");
  });
});
```

- [ ] **Step 2: Run bot tests**

```bash
cd frontend && npx playwright test bot.spec.ts --project=chromium
```
Expected: Bot page loads, no crash, no leaked internal URLs.

- [ ] **Step 3: Commit**

```bash
git add frontend/e2e/bot.spec.ts
git commit -m "test(e2e): add bot page graceful degradation tests"
```

---

## Chunk 3: CI Integration

### Task 6: Add Playwright to GitHub Actions

**Files:**
- Modify: `.github/workflows/ci.yml`

- [ ] **Step 1: Add E2E test job to CI pipeline**

Add after `build-frontend` job:

```yaml
  test-e2e:
    runs-on: ubuntu-latest
    needs: build-frontend
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: "npm"
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci --legacy-peer-deps
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test --project=chromium
        env:
          CI: true
      - uses: actions/upload-artifact@v4
        if: ${{ !cancelled() }}
        with:
          name: playwright-report
          path: frontend/playwright-report/
          retention-days: 7
```

- [ ] **Step 2: Update deploy job to require test-e2e**

Change deploy job `needs` from:
```yaml
needs: [build-backend, build-frontend, build-ai-engine]
```
to:
```yaml
needs: [build-backend, build-frontend, build-ai-engine, test-e2e]
```

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add Playwright E2E tests to pipeline, require before deploy"
```

---

### Task 7: Verify Full Suite

- [ ] **Step 1: Run complete E2E suite locally**

```bash
cd frontend && npx playwright test --project=chromium
```
Expected: 10+ tests, all passing.

- [ ] **Step 2: Run with mobile project too**

```bash
cd frontend && npx playwright test
```
Expected: Both chromium and mobile projects pass.

- [ ] **Step 3: Final commit and push**

```bash
git push origin main
```

---

## Success Criteria

- [ ] Playwright installed and configured
- [ ] 10+ E2E tests covering auth, navigation, bot page
- [ ] Auth: form render, mode switch, validation errors
- [ ] Navigation: all public routes load, navbar works, mobile menu
- [ ] Bot: graceful degradation, no leaked URLs
- [ ] CI pipeline includes E2E tests
- [ ] Deploy blocked until E2E tests pass
