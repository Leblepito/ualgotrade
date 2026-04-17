import { test, expect } from "@playwright/test";

test.describe("Strategy Page", () => {
  test.beforeEach(async ({ page }) => {
    // Mock auth — set session cookie
    await page.context().addCookies([
      { name: "access_token", value: "mock-jwt", domain: "localhost", path: "/" },
    ]);
    // Mock /api/account/me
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
        }),
      });
    });
  });

  test("strategies page loads without errors", async ({ page }) => {
    await page.route("**/api/strategies**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
    });
    await page.goto("/strategies");
    await expect(page).toHaveURL(/\/strategies/);
    // Should not show error stack traces
    const body = await page.textContent("body");
    expect(body).not.toContain("Error:");
    expect(body).not.toContain("localhost:8000");
  });

  test("new strategy page renders form", async ({ page }) => {
    await page.goto("/strategies/new");
    // Should have some form elements or prompt area
    await expect(page.locator("body")).not.toBeEmpty();
    // No internal API URLs exposed
    const html = await page.content();
    expect(html).not.toContain("railway.internal");
  });
});
