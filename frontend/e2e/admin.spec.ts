import { test, expect } from "@playwright/test";

const ADMIN_PAGES = [
  "/admin",
  "/admin/users",
  "/admin/bots",
  "/admin/payments",
  "/admin/audit",
  "/admin/agents",
  "/admin/marketing",
];

const FORBIDDEN_STRINGS = [
  "railway.internal",
  "localhost:8000",
  "localhost:3334",
];

test.describe("Admin Access Control", () => {
  test("unauthenticated user is redirected from /admin", async ({ page }) => {
    await page.goto("/admin");
    // Should either redirect away from /admin or show Access Denied
    await Promise.race([
      page.waitForURL(/(?!.*\/admin)/, { timeout: 5_000 }).catch(() => null),
      expect(page.getByText(/access denied/i)).toBeVisible({ timeout: 5_000 }).catch(() => null),
    ]);
    const url = page.url();
    const hasAccessDenied = await page.getByText(/access denied/i).isVisible().catch(() => false);
    expect(url.endsWith("/admin") ? hasAccessDenied : true).toBeTruthy();
  });

  for (const path of ADMIN_PAGES.slice(1)) {
    test(`admin sub-page ${path} is protected`, async ({ page }) => {
      await page.goto(path);
      await Promise.race([
        page.waitForURL((url) => !url.pathname.startsWith("/admin"), { timeout: 5_000 }).catch(() => null),
        expect(page.getByText(/access denied/i)).toBeVisible({ timeout: 5_000 }).catch(() => null),
      ]);
      const url = page.url();
      const hasAccessDenied = await page.getByText(/access denied/i).isVisible().catch(() => false);
      const redirectedAway = !new URL(url).pathname.startsWith("/admin");
      expect(redirectedAway || hasAccessDenied).toBeTruthy();
    });
  }

  for (const path of ADMIN_PAGES) {
    test(`${path} does not expose internal URLs`, async ({ page }) => {
      await page.goto(path);
      // Wait for page to settle
      await page.waitForTimeout(1_000);
      const bodyText = await page.locator("body").innerText();
      for (const forbidden of FORBIDDEN_STRINGS) {
        expect(bodyText).not.toContain(forbidden);
      }
    });
  }

  for (const path of ADMIN_PAGES) {
    test(`${path} loads without 500 error`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response).not.toBeNull();
      expect(response!.status()).not.toBe(500);
    });
  }
});

test.describe("Marketing Dashboard", () => {
  test("marketing page shows enabled action buttons", async ({ page }) => {
    await page.goto("/admin/marketing");
    const buttons = page.locator("button");
    const buttonTexts = await buttons.allTextContents();
    const hasRunButton = buttonTexts.some(t => /run|generate/i.test(t));
    expect(hasRunButton).toBeTruthy();
  });

  test("marketing page has region selector", async ({ page }) => {
    await page.goto("/admin/marketing");
    const regionSelector = page.locator("select").first();
    await expect(regionSelector).toBeVisible();
  });

  test("marketing page does not show Phase 5 disabled state", async ({ page }) => {
    await page.goto("/admin/marketing");
    const content = await page.textContent("body");
    expect(content).not.toContain("(Phase 5)");
  });
});
