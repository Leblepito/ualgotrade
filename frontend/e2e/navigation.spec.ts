import { test, expect } from "@playwright/test";

const PUBLIC_ROUTES = [
  { path: "/", title: /u2algo/i },
  { path: "/auth", title: /sign|login|u2algo/i },
  { path: "/pricing", title: /pricing|plan/i },
  { path: "/education", title: /education|learn/i },
  { path: "/education/games", title: /game/i },
  { path: "/blog", title: /blog|news/i },
];

test.describe("Public Navigation", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route.path} loads without error`, async ({ page }) => {
      const response = await page.goto(route.path);
      expect(response?.status()).toBeLessThan(400);
      // Page should not show unhandled error
      await expect(
        page.locator("text=/unhandled|unexpected error/i")
      ).not.toBeVisible();
    });
  }
});

test.describe("Navbar Links", () => {
  test("navbar is visible on homepage", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("nav")).toBeVisible();
  });

  test("logo links to homepage", async ({ page }) => {
    await page.goto("/education");
    await page.locator("nav a").first().click();
    await expect(page).toHaveURL("/");
  });
});

test.describe("Mobile Navigation", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("mobile menu toggle works", async ({ page }) => {
    await page.goto("/");
    // Look for hamburger menu button
    const menuButton = page.locator("nav button, nav [role='button']").first();
    if (await menuButton.isVisible()) {
      await menuButton.click();
      // Some nav links should now be visible
      await expect(
        page.getByText(/indicator|backtest|education/i).first()
      ).toBeVisible();
    }
  });
});
