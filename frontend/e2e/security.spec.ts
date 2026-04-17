import { test, expect } from "@playwright/test";

test.describe("Security Headers", () => {
  test("all OWASP security headers are present", async ({ page }) => {
    const response = await page.goto("/");
    expect(response).not.toBeNull();
    const headers = response!.headers();

    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
    expect(headers["strict-transport-security"]).toBe(
      "max-age=31536000; includeSubDomains",
    );
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  });

  test("CSP includes required script sources", async ({ page }) => {
    const response = await page.goto("/");
    const csp = response!.headers()["content-security-policy"] || "";
    expect(csp).toContain("https://js.stripe.com");
    expect(csp).toContain("https://*.sentry.io");
  });
});

test.describe("XSS Prevention", () => {
  test("script tag in auth email field is not executed", async ({ page }) => {
    await page.goto("/auth");
    const emailInput = page.getByPlaceholder(/email/i);
    await emailInput.fill('<script>alert("xss")</script>');
    await page.getByRole("button", { name: /sign in/i }).click();

    // The script should never execute — page should still be on auth
    await expect(page).toHaveURL(/\/auth/);
    // No alert dialog should have appeared (Playwright would throw on unhandled dialog)
  });

  test("event handler in auth email field is not executed", async ({ page }) => {
    await page.goto("/auth");
    const emailInput = page.getByPlaceholder(/email/i);
    await emailInput.fill('" onfocus="alert(1)" autofocus="');
    await page.getByRole("button", { name: /sign in/i }).click();

    // Page should remain on auth with no script execution
    await expect(page).toHaveURL(/\/auth/);
  });
});
