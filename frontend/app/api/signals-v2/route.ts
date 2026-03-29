import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);

const AI_ENGINE_URL =
  process.env.AI_ENGINE_URL ||
  (isRailway
    ? "http://ai-engine.railway.internal:8000"
    : "http://localhost:8000");

const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";

function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}

/**
 * GET /api/signals-v2?symbol=BTCUSDT
 * → AI Engine GET /signals/v2/{symbol}
 *
 * Enhanced signal with multi-TF confluence (1h RSI + 4h MACD + 1d trend).
 */
export async function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get("symbol") || "BTCUSDT";

  try {
    const res = await fetch(
      `${AI_ENGINE_URL}/signals/v2/${encodeURIComponent(symbol)}`,
      {
        headers: engineHeaders(),
        signal: AbortSignal.timeout(10_000),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine ${res.status}` },
        { status: res.status }
      );
    }

    return NextResponse.json(await res.json());
  } catch (e) {
    return NextResponse.json(
      { error: "AI Engine unreachable", details: String(e) },
      { status: 503 }
    );
  }
}

/**
 * POST /api/signals-v2?action=anomaly&symbol=BTCUSDT
 * → AI Engine POST /signals/anomaly/detect/{symbol}
 *
 * POST /api/signals-v2?action=performance
 * → AI Engine GET /signals/performance/metrics
 */
export async function POST(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action") || "anomaly";
  const symbol = request.nextUrl.searchParams.get("symbol") || "BTCUSDT";

  const pathMap: Record<string, { path: string; method: string }> = {
    anomaly: { path: `/signals/anomaly/detect/${encodeURIComponent(symbol)}`, method: "POST" },
    performance: { path: "/signals/performance/metrics", method: "GET" },
  };

  const target = pathMap[action];
  if (!target) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  try {
    const res = await fetch(`${AI_ENGINE_URL}${target.path}`, {
      method: target.method,
      headers: engineHeaders(),
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine ${res.status}` },
        { status: res.status }
      );
    }

    return NextResponse.json(await res.json());
  } catch (e) {
    return NextResponse.json(
      { error: "AI Engine unreachable", details: String(e) },
      { status: 503 }
    );
  }
}
