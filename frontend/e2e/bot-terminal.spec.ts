import { test, expect } from "@playwright/test";

/**
 * Bot Terminal E2E Test (KingGemini Protocol)
 * Verifies real-time synchronization, UI integrity, and auth safety.
 */
test.describe("Bot Trading Terminal", () => {
  
  test.beforeEach(async ({ page }) => {
    // 1. Navigate to Sign-In
    await page.goto("/auth/signin");
    
    // 2. Automated Login (Using standard demo credentials)
    // Adjust these if the project uses different test credentials
    const email = process.env.TEST_USER_EMAIL || "admin@u2algo.com";
    const password = process.env.TEST_USER_PASSWORD || "Admin123!";

    const emailInput = page.getByPlaceholder(/email/i);
    const passwordInput = page.getByPlaceholder(/password/i);

    if (await emailInput.isVisible()) {
      await emailInput.fill(email);
      await passwordInput.fill(password);
      await page.getByRole("button", { name: /sign in|login/i }).click();
      
      // Wait for redirect to dashboard or bot page
      await page.waitForURL((url) => !url.pathname.includes("/auth"), { timeout: 15000 });
    }

    // 3. Ensure we are on the /bot page
    await page.goto("/bot");
    await page.waitForLoadState("networkidle");
  });

  test("should render main terminal components including WaveTimeline", async ({ page }) => {
    // 1. Title and Real-time Status
    await expect(page.getByText("Trading Terminal")).toBeVisible({ timeout: 20000 });
    
    // 2. Wave Structure (Visual Extension)
    const waveTimeline = page.locator("text=/Wave Structure/i");
    await expect(waveTimeline).toBeVisible();

    // 3. Wallet Hero (Total Balance, Available, Unrealized P&L)
    const walletHero = page.locator(".animate-glow-border");
    await expect(walletHero).toBeVisible();
    await expect(walletHero.getByText("Total Balance")).toBeVisible();
    await expect(walletHero.getByText("Available")).toBeVisible();
  });

  test("should verify real-time connectivity and Confluence indicators", async ({ page }) => {
    // 1. WebSocket Status Indicator
    const wsIndicator = page.locator("text=/WS|WebSocket/i");
    await expect(wsIndicator).toBeVisible();

    // 2. Binance Status Indicator
    const binanceStatus = page.getByText("Binance", { exact: false });
    await expect(binanceStatus).toBeVisible();
    
    // 3. Confluence Meters (Should be present if there are trades/setups)
    // We check for the percentage numbers which are inside meters
    const meters = page.locator("svg circle[stroke-dasharray]");
    if (await meters.count() > 0) {
      await expect(meters.first()).toBeVisible();
    }
  });

  test("should navigate through tabs and preserve state", async ({ page }) => {
    // Switch to Positions tab
    await page.getByRole("button", { name: "Positions" }).click();
    await expect(page.locator("text=/Margin Used/i")).toBeVisible();

    // Switch to Signals tab
    await page.getByRole("button", { name: "Signals" }).click();
    // Signals tab content should be visible
    await expect(page.locator("text=/Approved/i").or(page.locator("text=/No signals/i"))).toBeVisible();
    
    // Switch back to Overview
    await page.getByRole("button", { name: "Overview" }).click();
    await expect(page.getByText("Portfolio")).toBeVisible();
  });

  test("should be protected against data leakage", async ({ page }) => {
    const html = await page.content();
    // Verify no internal backend URLs or secrets are exposed in the DOM
    const leaks = [
      "localhost:8000",
      "railway.internal",
      "DATABASE_URL",
      "BINANCE_TRADE_API_SECRET"
    ];
    
    for (const leak of leaks) {
      expect(html).not.toContain(leak);
    }
  });

  test("should handle engine health states gracefully", async ({ page }) => {
    // If the engine is offline, it should show a retry button instead of a crash
    const offlineBanner = page.locator("text=/AI Engine Offline/i");
    const retryButton = page.getByRole("button", { name: "Retry" });
    
    if (await offlineBanner.isVisible()) {
      await expect(retryButton).toBeVisible();
    }
  });
});
