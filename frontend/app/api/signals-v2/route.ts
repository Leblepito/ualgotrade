import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";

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
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) return NextResponse.json({ error: "Rate limit exceeded", remaining: 0 }, { status: 429 });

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
      { status: isTimeout ? 504 : 503 }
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
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) return NextResponse.json({ error: "Rate limit exceeded", remaining: 0 }, { status: 429 });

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
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine ${res.status}` },
        { status: res.status }
      );
    }

    return NextResponse.json(await res.json());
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
      { status: isTimeout ? 504 : 503 }
    );
  }
}
