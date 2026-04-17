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
 * Proxy to AI Engine's CCXT-powered multi-exchange Open Interest endpoint.
 *
 * GET /api/open-interest?action=top              → top 20 coins by OI
 * GET /api/open-interest?action=detail&symbol=BTC/USDT:USDT → single coin breakdown
 */
export async function GET(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action") || "top";
  const symbol = request.nextUrl.searchParams.get("symbol") || "BTC/USDT:USDT";

  const path =
    action === "detail"
      ? `/api/v1/open-interest?symbol=${encodeURIComponent(symbol)}`
      : `/api/v1/open-interest/top`;

  try {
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
