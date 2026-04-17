import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 30;

/**
 * Proxy to Binance REST API for initial data snapshots.
 * Used before WebSocket connects and for server-side data fetching.
 * Multi-mirror fallback for geo-blocked regions.
 */

const BINANCE_MIRRORS = [
  "https://data-api.binance.vision",
  "https://api1.binance.com",
  "https://api2.binance.com",
  "https://api3.binance.com",
  "https://api.binance.com",
];

async function fetchFromBinance(path: string, params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();

  for (const base of BINANCE_MIRRORS) {
    try {
      const url = `${base}${path}?${qs}`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(10_000),
        headers: { Accept: "application/json" },
      });
      if (res.status === 451) continue; // geo-blocked
      if (!res.ok) continue;
      return await res.json();
    } catch {
      continue;
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip, { maxRequests: 120 });
  if (!rl.allowed) return NextResponse.json({ error: "Rate limit exceeded", remaining: 0 }, { status: 429 });

  const action = request.nextUrl.searchParams.get("action") || "price";
  const symbol = request.nextUrl.searchParams.get("symbol") || "BTCUSDT";

  try {
    switch (action) {
      case "price": {
        const data = await fetchFromBinance("/api/v3/ticker/price", { symbol });
        if (!data) {
          return NextResponse.json({ error: "All Binance mirrors failed" }, { status: 503 });
        }
        return NextResponse.json(data);
      }

      case "ticker24h": {
        const data = await fetchFromBinance("/api/v3/ticker/24hr", { symbol });
        if (!data) {
          return NextResponse.json({ error: "All Binance mirrors failed" }, { status: 503 });
        }
        return NextResponse.json(data);
      }

      case "tickers": {
        // Multiple symbols: comma-separated
        const symbols = request.nextUrl.searchParams.get("symbols") || "BTCUSDT,ETHUSDT";
        const symbolList = JSON.stringify(symbols.split(",").map((s) => s.trim()));
        const data = await fetchFromBinance("/api/v3/ticker/24hr", { symbols: symbolList });
        if (!data) {
          return NextResponse.json({ error: "All Binance mirrors failed" }, { status: 503 });
        }
        return NextResponse.json(data);
      }

      case "exchangeInfo": {
        const data = await fetchFromBinance("/api/v3/exchangeInfo", { symbol });
        if (!data) {
          return NextResponse.json({ error: "All Binance mirrors failed" }, { status: 503 });
        }
        return NextResponse.json(data);
      }

      case "klines": {
        const interval = request.nextUrl.searchParams.get("interval") || "1h";
        const limit = request.nextUrl.searchParams.get("limit") || "100";
        const startTime = request.nextUrl.searchParams.get("startTime");
        const endTime = request.nextUrl.searchParams.get("endTime");
        const params: Record<string, string> = { symbol, interval, limit };
        if (startTime) params.startTime = startTime;
        if (endTime) params.endTime = endTime;
        const data = await fetchFromBinance("/api/v3/klines", params);
        if (!data) {
          return NextResponse.json({ error: "All Binance mirrors failed" }, { status: 503 });
        }
        // Transform kline array to objects.
        // 'time' (unix seconds) added for ChartCore / useBinanceKline compatibility.
        const candles = (data as unknown[][]).map((k: unknown[]) => ({
          openTime: k[0],
          time: Math.floor((k[0] as number) / 1000),
          open: parseFloat(k[1] as string),
          high: parseFloat(k[2] as string),
          low: parseFloat(k[3] as string),
          close: parseFloat(k[4] as string),
          volume: parseFloat(k[5] as string),
          closeTime: k[6],
        }));
        return NextResponse.json(candles);
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    const isTimeout = e instanceof DOMException && e.name === "TimeoutError";
    const isDNS = msg.includes("ENOTFOUND") || msg.includes("fetch failed");
    return NextResponse.json(
      {
        error: isTimeout ? "timeout" : isDNS ? "service_unavailable" : "internal_error",
        message: isTimeout ? "Request timed out" : isDNS ? "Service temporarily unavailable" : "Unexpected error",
        code: isTimeout ? "TIMEOUT" : isDNS ? "SERVICE_DOWN" : "INTERNAL",
      },
      { status: isTimeout ? 504 : 503 },
    );
  }
}
