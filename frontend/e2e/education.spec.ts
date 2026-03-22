import { test, expect } from "@playwright/test";

test.describe("Education Pages", () => {
  test("education hub loads", async ({ page }) => {
    await page.goto("/education");
    await expect(page).toHaveURL(/\/education/);
    const body = await page.textContent("body");
    expect(body).not.toContain("Error:");
  });

  test("school page loads", async ({ page }) => {
    await page.goto("/education/school");
    await expect(page).toHaveURL(/\/education\/school/);
  });

  test("games page loads", async ({ page }) => {
    await page.goto("/education/games");
    await expect(page).toHaveURL(/\/education\/games/);
  });

  test("education pages have no internal URL leakage", async ({ page }) => {
    await page.goto("/education");
    const html = await page.content();
    expect(html).not.toContain("railway.internal");
    expect(html).not.toContain("localhost:8000");
  });
});
