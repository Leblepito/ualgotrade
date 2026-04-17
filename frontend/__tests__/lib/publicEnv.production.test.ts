/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://app.u2algo.com"}
 */
import { apiBaseUrl } from "@/lib/publicEnv";

describe("apiBaseUrl (production hostname)", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_API_BASE_URL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("returns empty string when hostname is not localhost or 127.0.0.1", () => {
    // This test file runs with url https://app.u2algo.com
    // so window.location.hostname === "app.u2algo.com"
    expect(window.location.hostname).toBe("app.u2algo.com");
    expect(apiBaseUrl()).toBe("");
  });
});
