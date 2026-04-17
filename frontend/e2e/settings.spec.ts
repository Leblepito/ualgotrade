import { test, expect } from "@playwright/test";

test.describe("Settings Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.context().addCookies([
      { name: "access_token", value: "mock-jwt", domain: "localhost", path: "/" },
    ]);
    await page.route("**/api/account/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          userId: "test-user",
          email: "test@test.com",
          displayName: "Test User",
          roles: [],
          planCode: "pro",
          maxIndicators: 50,
          maxBacktestsPerDay: 20,
          isEmailVerified: true,
        }),
      });
    });
  });

  test("settings page loads", async ({ page }) => {
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/settings/);
    const body = await page.textContent("body");
    expect(body).not.toContain("Error:");
  });

  test("settings page shows profile section", async ({ page }) => {
    await page.goto("/settings");
    // Should have some settings-related content
    const html = await page.content();
    // Look for settings-related keywords
    const hasSettingsContent = /settings|profile|language|plan|account/i.test(html);
    expect(hasSettingsContent).toBe(true);
  });

  test("language selector exists on settings page", async ({ page }) => {
    await page.goto("/settings");
    // There should be language-related UI
    const html = await page.content();
    const hasLanguage = /language|English|Türkçe|dil/i.test(html);
    expect(hasLanguage).toBe(true);
  });

  test("settings page does not leak internal URLs", async ({ page }) => {
    await page.goto("/settings");
    const html = await page.content();
    expect(html).not.toContain("railway.internal");
    expect(html).not.toContain("localhost:8000");
    expect(html).not.toContain("localhost:8080");
  });
});
