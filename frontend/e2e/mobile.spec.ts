import { test, expect } from "@playwright/test";

/**
 * Mobile Responsive E2E Tests
 * Viewport: iPhone 14 (375 x 812) — uses the "mobile" project from playwright.config.ts
 */

test.use({ viewport: { width: 375, height: 812 } });

const KEY_PAGES = [
  "/",
  "/auth",
  "/pricing",
  "/bot",
  "/signals",
  "/education",
  "/blog",
];

test.describe("Mobile Responsive — No Horizontal Overflow", () => {
  for (const path of KEY_PAGES) {
    test(`${path} has no horizontal overflow on mobile`, async ({ page }) => {
      await page.goto(path, { waitUntil: "domcontentloaded" });

      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });

      expect(hasOverflow, `Page ${path} has horizontal overflow on mobile viewport`).toBe(false);
    });
  }
});

test.describe("Mobile Responsive — Pricing Page Stability", () => {
  test("/pricing loads without crash on mobile", async ({ page }) => {
    const response = await page.goto("/pricing", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBeLessThan(400);

    // No unhandled runtime errors visible
    await expect(
      page.locator("text=/unhandled|unexpected error/i")
    ).not.toBeVisible();

    // Page should render meaningful content (not a blank screen)
    const bodyText = await page.locator("body").innerText();
    expect(bodyText.length).toBeGreaterThan(0);
  });
});

test.describe("Mobile Responsive — Navigation Accessible", () => {
  for (const path of KEY_PAGES) {
    test(`${path} has a visible nav element on mobile`, async ({ page }) => {
      await page.goto(path, { waitUntil: "domcontentloaded" });

      const nav = page.locator("nav");
      await expect(nav.first()).toBeVisible();
    });
  }
});
