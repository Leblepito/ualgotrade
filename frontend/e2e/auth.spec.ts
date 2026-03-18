import { test, expect } from "@playwright/test";

test.describe("Auth Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth");
  });

  test("renders sign-in form by default", async ({ page }) => {
    await expect(page.getByPlaceholder(/email/i)).toBeVisible();
    await expect(page.getByPlaceholder(/password/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("switches to sign-up mode", async ({ page }) => {
    await page.getByText(/sign up/i).click();
    await expect(page.getByPlaceholder(/name/i)).toBeVisible();
  });

  test("shows validation error for empty email", async ({ page }) => {
    await page.getByRole("button", { name: /sign in/i }).click();
    // Expect some error text visible
    const errorText = page.locator("text=/email|required/i");
    await expect(errorText).toBeVisible({ timeout: 3_000 });
  });

  test("shows validation error for short password", async ({ page }) => {
    await page.getByPlaceholder(/email/i).fill("test@test.com");
    await page.getByPlaceholder(/password/i).fill("12");
    await page.getByRole("button", { name: /sign in/i }).click();
    const errorText = page.locator("text=/password|short|minimum/i");
    await expect(errorText).toBeVisible({ timeout: 3_000 });
  });
});
