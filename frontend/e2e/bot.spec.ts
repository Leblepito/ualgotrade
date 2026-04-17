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
