import { test, expect } from "@playwright/test";

/**
 * Auth Page — Basic smoke tests.
 * For comprehensive coverage, see auth-system.spec.ts (46 tests).
 */
test.describe("Auth Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth");
  });

  test("renders sign-in form by default", async ({ page }) => {
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.locator("button[type='submit']")).toBeVisible();
  });

  test("switches to sign-up mode", async ({ page }) => {
    const toggleBar = page.locator(".flex.gap-1.p-1");
    await toggleBar.locator("button[type='button']").nth(1).click();
    await expect(page.locator("#name")).toBeVisible();
  });

  test("shows validation error for invalid email", async ({ page }) => {
    await page.locator("#email").fill("not-an-email");
    await page.locator("#email").blur();
    const hint = page.locator("p.text-rose-400");
    await expect(hint).toBeVisible({ timeout: 3_000 });
  });

  test("submit disabled with weak password in signup", async ({ page }) => {
    const toggleBar = page.locator(".flex.gap-1.p-1");
    await toggleBar.locator("button[type='button']").nth(1).click();
    await page.locator("#name").fill("Test");
    await page.locator("#email").fill("test@test.com");
    await page.locator("#password").fill("12");
    await expect(page.locator("button[type='submit']")).toBeDisabled();
  });
});
