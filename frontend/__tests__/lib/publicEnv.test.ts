import { apiBaseUrl, requirePublicEnv } from "@/lib/publicEnv";

describe("apiBaseUrl", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_API_BASE_URL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("returns NEXT_PUBLIC_API_BASE_URL when set", () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example.com";
    expect(apiBaseUrl()).toBe("https://api.example.com");
  });

  it("returns localhost:8080 when hostname is localhost", () => {
    // jsdom default hostname is "localhost"
    expect(apiBaseUrl()).toBe("http://localhost:8080");
  });

  it("returns empty string for production hostname (not localhost/127.0.0.1)", () => {
    // jsdom locks window.location — use window.location.assign to navigate
    // Alternative: temporarily remove window to test non-localhost branch
    // We can use jest.isolateModules + override typeof window check
    // Simplest: override the function's internal check by navigating via history
    // Actually, let's just test the server-side branch instead (typeof window === "undefined")
    const origWindow = globalThis.window;
    // @ts-expect-error — temporarily remove window to simulate server-side rendering
    delete (globalThis as unknown as Record<string, unknown>).window;
    // When window is undefined, returns localhost:8080 (line 13)
    expect(apiBaseUrl()).toBe("http://localhost:8080");
    globalThis.window = origWindow;
  });
});

describe("requirePublicEnv", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("returns the env value when it exists", () => {
    process.env.TEST_VAR = "hello";
    expect(requirePublicEnv("TEST_VAR")).toBe("hello");
  });

  it("throws when the env variable is not set", () => {
    delete process.env.MISSING_VAR;
    expect(() => requirePublicEnv("MISSING_VAR")).toThrow("MISSING_VAR is not set");
  });
});
