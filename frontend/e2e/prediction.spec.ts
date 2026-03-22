import { test, expect } from "@playwright/test";

test.describe("Prediction Arena", () => {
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
          planCode: "free",
          maxIndicators: 10,
          maxBacktestsPerDay: 3,
        }),
      });
    });
  });

  test("prediction arena page loads", async ({ page }) => {
    // Mock predictions API
    await page.route("**/api/predictions**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ predictions: [], leaderboard: [] }),
      });
    });
    await page.route("**/proxy/education/predictions**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ predictions: [], leaderboard: [] }),
      });
    });
    await page.goto("/education/games/predict");
    await expect(page).toHaveURL(/\/education\/games\/predict/);
    const body = await page.textContent("body");
    expect(body).not.toContain("Error:");
  });

  test("prediction page does not expose secrets", async ({ page }) => {
    await page.route("**/api/**", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    await page.route("**/proxy/**", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    await page.goto("/education/games/predict");
    const html = await page.content();
    expect(html).not.toContain("BINANCE_API");
    expect(html).not.toContain("sk-");
  });
});
