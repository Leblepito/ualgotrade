import { test, expect } from "@playwright/test";

test.describe("Backtest Page", () => {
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
          displayName: "Test",
          roles: [],
          planCode: "pro",
          maxIndicators: 50,
          maxBacktestsPerDay: 20,
        }),
      });
    });
  });

  test("backtest page loads with settings form", async ({ page }) => {
    await page.goto("/backtest");
    await expect(page).toHaveURL(/\/backtest/);
    // Should show some UI elements
    const body = await page.textContent("body");
    expect(body).not.toContain("Error:");
  });

  test("backtest page does not expose internal URLs", async ({ page }) => {
    await page.goto("/backtest");
    const html = await page.content();
    expect(html).not.toContain("railway.internal");
    expect(html).not.toContain("localhost:8000");
    expect(html).not.toContain("localhost:8080");
  });

  test("backtest page has run button", async ({ page }) => {
    await page.goto("/backtest");
    // Look for a button related to running backtest
    const buttons = await page.getByRole("button").allTextContents();
    const hasRunButton = buttons.some(t => /run|backtest|start/i.test(t));
    expect(hasRunButton).toBe(true);
  });
});
