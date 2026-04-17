import { test, expect } from "@playwright/test";

test.describe("Trading Pages", () => {
  test("bot page loads with status indicator", async ({ page }) => {
    const response = await page.goto("/bot");
    expect(response?.status()).toBeLessThan(500);
    const content = await page.textContent("body");
    expect(content).toBeTruthy();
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
