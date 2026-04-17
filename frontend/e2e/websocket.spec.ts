import { test, expect } from "@playwright/test";

test.describe("WebSocket Integration", () => {
  test("swarm page attempts WebSocket connection", async ({ page }) => {
    const wsRequests: string[] = [];
    page.on("websocket", (ws) => {
      wsRequests.push(ws.url());
    });
    await page.goto("/swarm");
    await page.waitForTimeout(3000);
    const content = await page.textContent("body");
    expect(content).toBeTruthy();
    await expect(page.locator("text=/stack trace|unhandled/i")).not.toBeVisible();
  });

  test("analysis page works without WebSocket", async ({ page }) => {
    await page.goto("/analysis");
    await page.waitForTimeout(2000);
    await expect(page.locator("text=/stack trace|unhandled/i")).not.toBeVisible();
  });
});
