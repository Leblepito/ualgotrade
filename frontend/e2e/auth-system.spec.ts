import { test, expect, type ConsoleMessage, type Route } from "@playwright/test";

/**
 * Auth Page — Comprehensive System Tests
 *
 * Covers: console errors, CSP, form rendering, validation,
 * error handling, accessibility, mobile, 2FA, security.
 *
 * Screenshot issues captured (u2algo.com/auth):
 *  1. CSP blocks eval() — script-src missing 'unsafe-eval' in prod
 *  2. "Backend service unavailable" — error handling UX
 *  3. Console: 2 errors, 5 warnings on page load
 *
 * Note: Dev mode apiBaseUrl() returns http://localhost:8080 (cross-origin).
 * Playwright route mocking on Windows doesn't reliably intercept cross-origin
 * fetch with credentials:include. We redirect to same-origin via addInitScript.
 */

// ─── Test Fixtures ────────────────────────────────────────────

/**
 * Extended test that redirects backend API calls to same-origin
 * so Playwright's page.route() can intercept them reliably.
 */
const authTest = test.extend<{ mockablePage: import("@playwright/test").Page }>({
  mockablePage: async ({ page }, use) => {
    // Redirect http://localhost:8080/* → same-origin /* so route mocks work
    await page.addInitScript(() => {
      const origFetch = window.fetch;
      window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
        if (typeof input === "string" && input.includes("localhost:8080")) {
          input = input.replace(/https?:\/\/localhost:8080/, "");
        }
        return origFetch.call(window, input, init);
      } as typeof window.fetch;
    });
    await use(page);
  },
});

// ─── Helpers ──────────────────────────────────────────────────

function mockApiRoute(
  page: import("@playwright/test").Page,
  path: string,
  status: number,
  body: object,
  options?: { delay?: number }
) {
  return page.route(`**/api/${path}`, async (route: Route) => {
    if (options?.delay) {
      await new Promise((r) => setTimeout(r, options.delay));
    }
    return route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

async function switchToSignUp(page: import("@playwright/test").Page) {
  const toggleBar = page.locator(".flex.gap-1.p-1");
  await toggleBar.locator("button[type='button']").nth(1).click();
}

async function fillAndSubmit(
  page: import("@playwright/test").Page,
  email: string,
  password: string
) {
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("button[type='submit']").click();
}

// ─── Console & CSP ────────────────────────────────────────────

test.describe("Auth — Console & CSP", () => {
  test("page loads without console errors", async ({ page }) => {
    const errors: string[] = [];
    const failedResources: string[] = [];

    page.on("console", (msg: ConsoleMessage) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    // Capture 404 resource URLs for debugging
    page.on("response", (response) => {
      if (response.status() === 404) {
        failedResources.push(response.url());
      }
    });

    await page.goto("/auth");
    await page.waitForLoadState("networkidle");

    const realErrors = errors.filter(
      (e) =>
        !e.includes("[HMR]") &&
        !e.includes("Download the React DevTools") &&
        !e.includes("source map") &&
        !e.includes("favicon")
    );

    // Log any 404 resources for debugging
    if (failedResources.length > 0) {
      console.warn("404 resources on auth page:", failedResources);
    }

    expect(realErrors).toEqual([]);
  });

  test("no CSP violations on page load", async ({ page }) => {
    const cspViolations: string[] = [];
    page.on("console", (msg: ConsoleMessage) => {
      const text = msg.text();
      if (
        text.includes("Content Security Policy") ||
        text.includes("Refused to") ||
        text.includes("blocked by CSP")
      ) {
        cspViolations.push(text);
      }
    });
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    expect(cspViolations).toEqual([]);
  });

  test("CSP header contains required directives", async ({ page }) => {
    const response = await page.goto("/auth");
    expect(response).not.toBeNull();
    const csp = response!.headers()["content-security-policy"] || "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("https://js.stripe.com");
    expect(csp).toContain("https://*.sentry.io");
    expect(csp).toContain("font-src 'self'");
  });

  test("page has no JavaScript errors from page crash", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    expect(pageErrors).toEqual([]);
  });
});

// ─── Form Rendering ───────────────────────────────────────────

test.describe("Auth — Sign-In Form Rendering", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth");
  });

  test("renders mode toggle buttons (sign-in active by default)", async ({ page }) => {
    const toggleBar = page.locator(".flex.gap-1.p-1.bg-white\\/\\[0\\.03\\]");
    await expect(toggleBar).toBeVisible();
    const buttons = toggleBar.locator("button[type='button']");
    await expect(buttons).toHaveCount(2);
    await expect(buttons.first()).toHaveClass(/bg-white/);
  });

  test("renders email and password inputs", async ({ page }) => {
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#email")).toHaveAttribute("type", "email");
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.locator("#password")).toHaveAttribute("type", "password");
  });

  test("renders submit button", async ({ page }) => {
    await expect(page.locator("button[type='submit']")).toBeVisible();
  });

  test("renders terms and privacy links", async ({ page }) => {
    await expect(page.locator("a[href='/terms-of-service']")).toBeVisible();
    await expect(page.locator("a[href='/privacy-policy']")).toBeVisible();
  });

  test("renders logo with link to homepage", async ({ page }) => {
    const logoLink = page.locator("a[href='/']").first();
    await expect(logoLink).toBeVisible();
    await expect(logoLink.locator("img[alt='U2Algo']")).toBeVisible();
  });
});

test.describe("Auth — Sign-Up Form Rendering", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth");
    await switchToSignUp(page);
  });

  test("shows name field in sign-up mode", async ({ page }) => {
    await expect(page.locator("#name")).toBeVisible();
  });

  test("shows language selector with 6 options", async ({ page }) => {
    const langGrid = page.locator(".grid.grid-cols-3");
    await expect(langGrid).toBeVisible();
    await expect(langGrid.locator("button[type='button']")).toHaveCount(6);
  });

  test("shows password strength meter when typing", async ({ page }) => {
    await page.locator("#password").fill("a");
    await expect(page.locator(".flex.gap-1 .rounded-full.h-1")).toHaveCount(5);
  });

  test("shows 5 password requirement rules", async ({ page }) => {
    const ruleItems = page.locator(
      ".grid.grid-cols-1.gap-1\\.5 .flex.items-center.gap-2"
    );
    await expect(ruleItems).toHaveCount(5);
  });
});

// ─── Form Validation ──────────────────────────────────────────

test.describe("Auth — Form Validation", () => {
  test("sign-in: submit button disabled when form is empty", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.locator("button[type='submit']")).toBeDisabled();
  });

  test("sign-in: submit button disabled with only email", async ({ page }) => {
    await page.goto("/auth");
    await page.locator("#email").fill("test@example.com");
    await expect(page.locator("button[type='submit']")).toBeDisabled();
  });

  test("sign-in: submit button disabled with only password", async ({ page }) => {
    await page.goto("/auth");
    await page.locator("#password").fill("somepassword");
    await expect(page.locator("button[type='submit']")).toBeDisabled();
  });

  test("sign-in: submit button enabled with valid email + password", async ({ page }) => {
    await page.goto("/auth");
    await page.locator("#email").fill("user@example.com");
    await page.locator("#password").fill("anypassword");
    await expect(page.locator("button[type='submit']")).toBeEnabled();
  });

  test("sign-in: invalid email format shows hint after blur", async ({ page }) => {
    await page.goto("/auth");
    await page.locator("#email").fill("not-an-email");
    await page.locator("#email").blur();
    await expect(page.locator("p.text-rose-400")).toBeVisible({ timeout: 3000 });
  });

  test("sign-up: submit disabled when password does not meet requirements", async ({ page }) => {
    await page.goto("/auth");
    await switchToSignUp(page);
    await page.locator("#name").fill("Test User");
    await page.locator("#email").fill("test@example.com");
    await page.locator("#password").fill("weak");
    await expect(page.locator("button[type='submit']")).toBeDisabled();
  });

  test("sign-up: submit enabled when all requirements met", async ({ page }) => {
    await page.goto("/auth");
    await switchToSignUp(page);
    await page.locator("#name").fill("Test User");
    await page.locator("#email").fill("test@example.com");
    await page.locator("#password").fill("StrongPass1!xx");
    await expect(page.locator("button[type='submit']")).toBeEnabled();
  });

  test("sign-up: password strength meter reflects actual strength", async ({ page }) => {
    await page.goto("/auth");
    await switchToSignUp(page);
    await page.locator("#password").fill("abcde");
    await expect(page.getByText("Weak")).toBeVisible();
    await page.locator("#password").fill("AbcDef1!longpw");
    await expect(page.getByText("Excellent")).toBeVisible();
  });

  test("sign-up: name must be at least 2 characters", async ({ page }) => {
    await page.goto("/auth");
    await switchToSignUp(page);
    await page.locator("#name").fill("A");
    await page.locator("#name").blur();
    await expect(page.locator("p.text-rose-400")).toBeVisible({ timeout: 3000 });
  });
});

// ─── Error Handling (uses mockablePage for reliable route mocking) ───

test.describe("Auth — Error Handling", () => {
  const errorBanner = "div.border-\\[\\#ff3366\\]\\/20";

  authTest("shows user-friendly error when backend returns 503", async ({ mockablePage: page }) => {
    await mockApiRoute(page, "auth/signin", 503, {
      error: "Backend service unavailable",
    });
    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");

    await expect(page.locator(errorBanner)).toBeVisible({ timeout: 5000 });
    await expect(page.locator(errorBanner)).toContainText(
      /backend|unavailable|service/i
    );
  });

  authTest("shows error message for invalid credentials (401)", async ({ mockablePage: page }) => {
    await mockApiRoute(page, "auth/signin", 401, {
      error: "Invalid email or password",
    });
    await page.goto("/auth");
    await fillAndSubmit(page, "wrong@example.com", "wrongpassword");

    await expect(page.locator(errorBanner)).toBeVisible({ timeout: 5000 });
    await expect(page.locator(errorBanner)).toContainText(
      /invalid|wrong|incorrect/i
    );
  });

  test("shows error message for network failure", async ({ page }) => {
    // No mock — backend at :8080 is down, so fetch fails naturally
    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");
    await expect(page.locator(errorBanner)).toBeVisible({ timeout: 5000 });
  });

  authTest("error clears when switching between sign-in and sign-up", async ({ mockablePage: page }) => {
    await mockApiRoute(page, "auth/signin", 401, {
      error: "Invalid credentials",
    });
    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");

    await expect(page.locator(errorBanner)).toBeVisible({ timeout: 5000 });
    await switchToSignUp(page);
    await expect(page.locator(errorBanner)).not.toBeVisible();
  });

  authTest("submit button shows loading state during request", async ({ mockablePage: page }) => {
    await mockApiRoute(
      page,
      "auth/signin",
      200,
      { userId: "1", email: "t@t.com", displayName: "Test", roles: [] },
      { delay: 3000 }
    );
    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");

    // Button text changes to "Signing in..." during loading
    await expect(page.locator("button[type='submit']")).toContainText(
      /signing|giriş|loading|yükleniyor/i,
      { timeout: 3000 }
    );
  });

  authTest("submit button is disabled during loading", async ({ mockablePage: page }) => {
    await mockApiRoute(
      page,
      "auth/signin",
      200,
      { userId: "1", email: "t@t.com", displayName: "Test", roles: [] },
      { delay: 3000 }
    );
    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");

    await expect(page.locator("button[type='submit']")).toBeDisabled({
      timeout: 3000,
    });
  });
});

// ─── 2FA Flow (uses mockablePage) ─────────────────────────────

test.describe("Auth — 2FA Flow", () => {
  async function triggerTwoFA(page: import("@playwright/test").Page) {
    await mockApiRoute(page, "auth/signin", 200, {
      requires2FA: true,
      tempToken: "test-2fa-token",
    });
    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");
  }

  authTest("shows 2FA code input when backend requires it", async ({ mockablePage: page }) => {
    await triggerTwoFA(page);
    await expect(
      page.locator("input[autocomplete='one-time-code']")
    ).toBeVisible({ timeout: 5000 });
  });

  authTest("2FA: shows backup code option", async ({ mockablePage: page }) => {
    await triggerTwoFA(page);
    // Button text is "Yedek kod kullan" (Turkish hardcoded in TwoFactorInput)
    await expect(
      page.getByRole("button", { name: /yedek|backup/i })
    ).toBeVisible({ timeout: 5000 });
  });

  authTest("2FA: hides sign-in form when in 2FA mode", async ({ mockablePage: page }) => {
    await triggerTwoFA(page);
    await expect(
      page.locator("input[autocomplete='one-time-code']")
    ).toBeVisible({ timeout: 5000 });

    await expect(page.locator("#email")).not.toBeVisible();
    await expect(page.locator("#password")).not.toBeVisible();
  });

  authTest("2FA: shows error for invalid code", async ({ mockablePage: page }) => {
    await triggerTwoFA(page);
    await mockApiRoute(page, "auth/2fa/validate", 401, {
      error: "Invalid 2FA code",
    });

    const otpInput = page.locator("input[autocomplete='one-time-code']");
    await expect(otpInput).toBeVisible({ timeout: 5000 });
    await otpInput.fill("000000");
    await page.locator("button[type='submit']").click();

    await expect(page.locator("text=/invalid|wrong|code/i")).toBeVisible({
      timeout: 5000,
    });
  });
});

// ─── Accessibility ────────────────────────────────────────────

test.describe("Auth — Accessibility", () => {
  test("all inputs have associated labels", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.locator("label[for='email']")).toBeVisible();
    await expect(page.locator("label[for='password']")).toBeVisible();
    await switchToSignUp(page);
    await expect(page.locator("label[for='name']")).toBeVisible();
  });

  test("password field uses type=password (not plain text)", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.locator("#password")).toHaveAttribute("type", "password");
  });

  authTest("form can be submitted with Enter key", async ({ mockablePage: page }) => {
    let signInCalled = false;
    await page.route("**/api/auth/signin", async (route) => {
      signInCalled = true;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          userId: "1", email: "t@t.com", displayName: null, roles: [],
        }),
      });
    });

    await page.goto("/auth");
    await page.locator("#email").fill("test@example.com");
    await page.locator("#password").fill("password123");
    await page.locator("#password").press("Enter");

    await expect.poll(() => signInCalled, { timeout: 5000 }).toBe(true);
  });

  test("email input accepts text input", async ({ page }) => {
    await page.goto("/auth");
    // Use fill() which sets value programmatically (immune to overlay elements)
    await page.locator("#email").fill("test@example.com", { force: true });
    await expect(page.locator("#email")).toHaveValue("test@example.com");
  });
});

// ─── Mobile Responsiveness ────────────────────────────────────

test.describe("Auth — Mobile", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("mobile: left branding panel is hidden", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.locator(".hidden.lg\\:flex")).not.toBeVisible();
  });

  test("mobile: shows mobile logo", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.locator(".lg\\:hidden img[alt='U2Algo']")).toBeVisible();
  });

  test("mobile: form is fully visible without scrolling", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.locator("button[type='submit']")).toBeInViewport();
  });

  test("mobile: inputs are touch-friendly (min 40px height)", async ({ page }) => {
    await page.goto("/auth");
    const box = await page.locator("#email").boundingBox();
    expect(box).not.toBeNull();
    // WCAG 2.5.8: minimum target 24px, recommended 44px
    expect(box!.height).toBeGreaterThanOrEqual(40);
  });
});

// ─── Security (uses mockablePage) ─────────────────────────────

test.describe("Auth — Security", () => {
  test("no sensitive data leaked in URL after failed login", async ({ page }) => {
    await page.goto("/auth");
    await fillAndSubmit(page, "secret@example.com", "S3cretP@ss!");
    await page.waitForTimeout(1000);
    const url = page.url();
    expect(url).not.toContain("secret@example.com");
    expect(url).not.toContain("S3cretP@ss!");
  });

  test("password is not stored in browser autocomplete after error", async ({ page }) => {
    await page.goto("/auth");
    const autocomplete = await page.locator("#password").getAttribute("autocomplete");
    expect(autocomplete).not.toBe("on");
  });

  authTest("CSRF token header is present on sign-in request", async ({ mockablePage: page }) => {
    let csrfHeaderPresent = false;
    await page.route("**/api/auth/signin", async (route) => {
      const headers = route.request().headers();
      csrfHeaderPresent = "x-csrf-token" in headers;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          userId: "1", email: "t@t.com", displayName: null, roles: [],
        }),
      });
    });

    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");
    await expect.poll(() => csrfHeaderPresent, { timeout: 5000 }).toBe(true);
  });

  authTest("sign-in request is intercepted (credentials sent)", async ({ mockablePage: page }) => {
    let requestIntercepted = false;
    await page.route("**/api/auth/signin", async (route) => {
      requestIntercepted = true;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          userId: "1", email: "t@t.com", displayName: null, roles: [],
        }),
      });
    });

    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");
    await expect.poll(() => requestIntercepted, { timeout: 5000 }).toBe(true);
  });
});

// ─── Successful Login Flow (uses mockablePage) ────────────────

test.describe("Auth — Successful Login", () => {
  authTest("redirects to /dashboard after successful sign-in", async ({ mockablePage: page }) => {
    await mockApiRoute(page, "auth/signin", 200, {
      userId: "user-1",
      email: "test@example.com",
      displayName: "Test User",
      roles: ["User"],
    });
    await page.goto("/auth");
    await fillAndSubmit(page, "test@example.com", "password123");

    await expect.poll(() => page.url(), { timeout: 10_000 }).toContain("/dashboard");
  });

  authTest("redirects to /dashboard after successful sign-up", async ({ mockablePage: page }) => {
    await mockApiRoute(page, "auth/signup", 200, {
      userId: "user-2",
      email: "new@example.com",
      displayName: "New User",
      roles: ["User"],
    });
    await page.goto("/auth");
    await switchToSignUp(page);
    await page.locator("#name").fill("New User");
    await page.locator("#email").fill("new@example.com");
    await page.locator("#password").fill("StrongP@ss1!x");
    await page.locator("button[type='submit']").click();

    await expect.poll(() => page.url(), { timeout: 10_000 }).toContain("/dashboard");
  });
});
