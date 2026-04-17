/**
 * Tests for the unified Trading Hub BFF route — path resolution and admin guard.
 *
 * Uses the same mock pattern as binance-route.test.ts — mock next/server,
 * use plain objects as NextRequest stubs.
 */

const mockJson = jest.fn((data: unknown, opts?: { status?: number }) => ({
  data,
  status: opts?.status || 200,
}));

jest.mock("next/server", () => ({
  NextRequest: jest.fn(),
  NextResponse: { json: mockJson },
}));

jest.mock("@/lib/rate-limit", () => ({
  rateLimit: () => ({ allowed: true, remaining: 10 }),
}));

jest.mock("@/lib/server-plan", () => ({
  getUserPlan: async () => "pro",
  filterSignalsByPlan: (signals: unknown[]) => signals,
}));

let lastFetchUrl = "";

function createMockRequest(
  method: string,
  params: Record<string, string>,
): unknown {
  const sp = new URLSearchParams(params);
  return {
    method,
    nextUrl: { searchParams: sp },
    headers: {
      get: (key: string) => (key === "x-forwarded-for" ? "127.0.0.1" : key === "cookie" ? "" : null),
    },
    json: async () => ({}),
  };
}

describe("Unified Trading BFF Route — GET path resolution", () => {
  beforeEach(() => {
    lastFetchUrl = "";
    mockJson.mockClear();
    (global.fetch as jest.Mock) = jest.fn(async (url: string) => {
      lastFetchUrl = url;
      return { ok: true, status: 200, json: async () => ({ status: "ok" }) };
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("domain=bot&action=status → /setups/bot/status", async () => {
    const { GET } = await import("@/app/api/trading/route");
    const req = createMockRequest("GET", { domain: "bot", action: "status" });
    await GET(req as any);
    expect(lastFetchUrl).toContain("/setups/bot/status");
  });

  it("domain=signals → /signals/recent", async () => {
    const { GET } = await import("@/app/api/trading/route");
    const req = createMockRequest("GET", { domain: "signals", action: "recent" });
    await GET(req as any);
    expect(lastFetchUrl).toContain("/signals/recent");
  });

  it("domain=smc&action=scan → /smc/scan", async () => {
    const { GET } = await import("@/app/api/trading/route");
    const req = createMockRequest("GET", { domain: "smc", action: "scan" });
    await GET(req as any);
    expect(lastFetchUrl).toContain("/smc/scan");
  });

  it("domain=swarm&action=status → /agents/status", async () => {
    const { GET } = await import("@/app/api/trading/route");
    const req = createMockRequest("GET", { domain: "swarm", action: "status" });
    await GET(req as any);
    expect(lastFetchUrl).toContain("/agents/status");
  });

  it("domain=bot&action=wallet → /setups/bot/wallet", async () => {
    const { GET } = await import("@/app/api/trading/route");
    const req = createMockRequest("GET", { domain: "bot", action: "wallet" });
    await GET(req as any);
    expect(lastFetchUrl).toContain("/setups/bot/wallet");
  });

  it("domain=bot&action=positions → /setups/bot/positions", async () => {
    const { GET } = await import("@/app/api/trading/route");
    const req = createMockRequest("GET", { domain: "bot", action: "positions" });
    await GET(req as any);
    expect(lastFetchUrl).toContain("/setups/bot/positions");
  });
});

describe("Unified Trading BFF Route — POST admin guard", () => {
  beforeEach(() => {
    mockJson.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("rejects emergency-stop from non-admin with 403", async () => {
    (global.fetch as jest.Mock) = jest.fn(async (url: string) => {
      if (url.includes("/api/account/me")) {
        return { ok: true, json: async () => ({ roles: ["user"] }) };
      }
      return { ok: true, status: 200, json: async () => ({ status: "ok" }) };
    });

    const { POST } = await import("@/app/api/trading/route");
    const req = createMockRequest("POST", { domain: "bot", action: "emergency-stop" });
    await POST(req as any);

    // Should have returned 403
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ error: "Only admin can control bots" }),
      expect.objectContaining({ status: 403 }),
    );
  });

  it("rejects start from non-admin with 403", async () => {
    (global.fetch as jest.Mock) = jest.fn(async (url: string) => {
      if (url.includes("/api/account/me")) {
        return { ok: true, json: async () => ({ roles: ["user"] }) };
      }
      return { ok: true, status: 200, json: async () => ({ status: "ok" }) };
    });

    const { POST } = await import("@/app/api/trading/route");
    const req = createMockRequest("POST", { domain: "bot", action: "start" });
    await POST(req as any);

    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ error: "Only admin can control bots" }),
      expect.objectContaining({ status: 403 }),
    );
  });

  it("allows admin to execute emergency-stop", async () => {
    (global.fetch as jest.Mock) = jest.fn(async (url: string) => {
      if (url.includes("/api/account/me")) {
        return { ok: true, json: async () => ({ roles: ["admin"] }) };
      }
      return { ok: true, status: 200, json: async () => ({ status: "stopped" }) };
    });

    const { POST } = await import("@/app/api/trading/route");
    const req = createMockRequest("POST", { domain: "bot", action: "emergency-stop" });
    await POST(req as any);

    // Should NOT have returned 403
    const calls = mockJson.mock.calls;
    const lastCall = calls[calls.length - 1];
    expect(lastCall[1]?.status).not.toBe(403);
  });
});
