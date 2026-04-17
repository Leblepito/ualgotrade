import { test as base, expect } from "@playwright/test";

// Extend base test with auth helpers
export const test = base.extend<{ authPage: void }>({
  authPage: [
    async ({ page }, use) => {
      // Navigate to auth page
      await page.goto("/auth");
      await use();
    },
    { auto: false },
  ],
});

export { expect };

// Helper: fill sign-in form
export async function fillSignIn(
  page: import("@playwright/test").Page,
  email: string,
  password: string
) {
  await page.getByPlaceholder(/email/i).fill(email);
  await page.getByPlaceholder(/password/i).fill(password);
}

// Helper: wait for navigation away from auth
export async function waitForAuthRedirect(
  page: import("@playwright/test").Page
) {
  await page.waitForURL((url) => !url.pathname.startsWith("/auth"), {
    timeout: 10_000,
  });
}
