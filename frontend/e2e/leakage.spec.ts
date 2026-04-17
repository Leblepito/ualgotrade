import { test, expect } from "@playwright/test";

const PUBLIC_PAGES = [
  "/",
  "/auth",
  "/pricing",
  "/bot",
  "/signals",
  "/analysis",
  "/indicators",
  "/backtest",
  "/performance",
  "/education",
  "/blog",
  "/swarm",
];

const FORBIDDEN_STRINGS = [
  "railway.internal",
  "ai-engine-production",
  "localhost:8000",
  "localhost:3334",
  "X-Internal-Secret",
];

test.describe("Internal URL Leakage", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} does not leak internal URLs or secrets`, async ({ page }) => {
      await page.goto(path);
      // Wait for client-side rendering to settle
      await page.waitForTimeout(1_500);
      const bodyText = await page.locator("body").innerText();
      for (const forbidden of FORBIDDEN_STRINGS) {
        expect(bodyText, `Page ${path} contains forbidden string: ${forbidden}`).not.toContain(forbidden);
      }
    });
  }

  test("swarm API error response does not leak internal URLs", async ({ request }) => {
    // Hit the swarm API — even if AI engine is down, the error should be clean
    const response = await request.get("/api/swarm?action=status");
    const body = await response.json();
    const bodyStr = JSON.stringify(body);
    for (const forbidden of FORBIDDEN_STRINGS) {
      expect(bodyStr, `Swarm API response contains: ${forbidden}`).not.toContain(forbidden);
    }
    // Specifically: no target or details fields exposing internals
    expect(body).not.toHaveProperty("target");
    expect(body).not.toHaveProperty("details");
  });
});
