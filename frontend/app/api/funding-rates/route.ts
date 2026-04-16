import { NextRequest, NextResponse } from "next/server";
import { fetchWithRetry, retryErrorToNextResponse } from "@/lib/fetchWithRetry";

export const dynamic = "force-dynamic";

const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
const AI_ENGINE_URL =
  process.env.AI_ENGINE_URL ||
  (isRailway ? "http://ai-engine.railway.internal:8000" : "http://localhost:8000");

function engineHeaders(): Record<string, string> {
  const secret = process.env.INTERNAL_SECRET || process.env.AI_ENGINE_SECRET || "";
  return {
    "Content-Type": "application/json",
    ...(secret ? { "X-Internal-Secret": secret } : {}),
  };
}

/**
 * Proxy to AI Engine's CCXT-powered multi-exchange funding rate endpoint.
 *
 * GET /api/funding-rates?action=all                  → all exchanges, BTC
 * GET /api/funding-rates?action=all&symbol=ETH/USDT:USDT → specific symbol
 * GET /api/funding-rates?action=multi&symbols=BTC/USDT:USDT,ETH/USDT:USDT
 */
export async function GET(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action") || "all";
  const symbol = request.nextUrl.searchParams.get("symbol") || "BTC/USDT:USDT";
  const symbols = request.nextUrl.searchParams.get("symbols") || "BTC/USDT:USDT,ETH/USDT:USDT,SOL/USDT:USDT";

  try {
    const path =
      action === "multi"
        ? `/api/v1/funding-rates/multi?symbols=${encodeURIComponent(symbols)}`
        : `/api/v1/funding-rates?symbol=${encodeURIComponent(symbol)}`;

    const res = await fetchWithRetry(`${AI_ENGINE_URL}${path}`, {
      headers: engineHeaders(),
      timeoutMs: 30_000,
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Engine ${res.status}` }, { status: res.status });
    }

    return NextResponse.json(await res.json());
  } catch (e) {
    return retryErrorToNextResponse(e);
  }
}
