/**
 * Unit tests for binance API route
 */

// Mock Next.js server components
const mockJson = jest.fn((data: unknown, opts?: { status?: number }) => ({ data, status: opts?.status || 200 }));

jest.mock("next/server", () => ({
  NextRequest: jest.fn(),
  NextResponse: { json: mockJson },
}));

describe("binance API route", () => {
  beforeEach(() => {
    (global.fetch as jest.Mock) = jest.fn();
    mockJson.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const createMockRequest = (searchParams: URLSearchParams) => ({
    nextUrl: { searchParams },
    headers: new Map([["x-forwarded-for", "127.0.0.1"]]),
  }) as unknown as Request;

  it("exchangeInfo action proxies to Binance", async () => {
    const mockData = { symbols: [{ symbol: "BTCUSDT" }] };
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockData,
    });

    const { GET } = await import("@/app/api/binance/route");
    const url = new URL("http://localhost/api/binance?action=exchangeInfo&symbol=BTCUSDT");
    const req = createMockRequest(url.searchParams);

    await GET(req);

    const fetchUrl = (global.fetch as jest.Mock).mock.calls[0][0] as string;
    expect(fetchUrl).toContain("exchangeInfo");
    expect(fetchUrl).toContain("symbol=BTCUSDT");
    expect(mockJson).toHaveBeenCalledWith(mockData);
  });

  it("klines action passes startTime/endTime", async () => {
    const mockKlines = [[1700000000000, "100", "110", "90", "105", "1000", 1700003600000]];
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockKlines,
    });

    const { GET } = await import("@/app/api/binance/route");
    const url = new URL("http://localhost/api/binance?action=klines&symbol=BTCUSDT&interval=1h&startTime=1000&endTime=2000");
    const req = createMockRequest(url.searchParams);

    await GET(req);

    const fetchUrl = (global.fetch as jest.Mock).mock.calls[0][0] as string;
    expect(fetchUrl).toContain("startTime=1000");
    expect(fetchUrl).toContain("endTime=2000");
    const respData = mockJson.mock.calls[0][0] as Array<Record<string, unknown>>;
    expect(respData[0].openTime).toBe(1700000000000);
    expect(respData[0].open).toBe(100);
  });

  it("klines works without startTime/endTime", async () => {
    const mockKlines = [[1700000000000, "100", "110", "90", "105", "1000", 1700003600000]];
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockKlines,
    });

    const { GET } = await import("@/app/api/binance/route");
    const url = new URL("http://localhost/api/binance?action=klines&symbol=BTCUSDT&interval=1h");
    const req = createMockRequest(url.searchParams);

    await GET(req);

    const fetchUrl = (global.fetch as jest.Mock).mock.calls[0][0] as string;
    expect(fetchUrl).not.toContain("startTime");
    expect(fetchUrl).not.toContain("endTime");
    expect(mockJson).toHaveBeenCalled();
  });

  it("returns 503 when all mirrors fail", async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error("timeout"));

    const { GET } = await import("@/app/api/binance/route");
    const url = new URL("http://localhost/api/binance?action=exchangeInfo&symbol=BTCUSDT");
    const req = createMockRequest(url.searchParams);

    await GET(req);

    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.any(String) }),
      expect.objectContaining({ status: 503 })
    );
  });
});