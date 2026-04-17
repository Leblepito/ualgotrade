import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

/**
 * Proxy /api/copy-trade → Backend /api/copy-trade
 *
 * GET /api/copy-trade?action=leaders       → GET /api/copy-trade/leaders
 * GET /api/copy-trade?action=subscriptions → GET /api/copy-trade/my-subscriptions
 * POST /api/copy-trade?action=subscribe    → POST /api/copy-trade/subscribe (body: { leaderId, riskMultiplier })
 * POST /api/copy-trade?action=unsubscribe  → POST /api/copy-trade/unsubscribe (body: { subscriptionId })
 */

function forwardHeaders(req: NextRequest): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  const auth = req.headers.get("authorization");
  if (auth) h["Authorization"] = auth;
  const cookie = req.headers.get("cookie");
  if (cookie) h["Cookie"] = cookie;
  return h;
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) return NextResponse.json({ error: "Rate limit exceeded", remaining: 0 }, { status: 429 });

  const action = request.nextUrl.searchParams.get("action") || "leaders";

  const pathMap: Record<string, string> = {
    leaders: "/api/copy-trade/leaders",
    subscriptions: "/api/copy-trade/my-subscriptions",
  };

  const path = pathMap[action] ?? "/api/copy-trade/leaders";

  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      headers: forwardHeaders(request),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Backend ${res.status}` },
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

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) return NextResponse.json({ error: "Rate limit exceeded", remaining: 0 }, { status: 429 });

  const action = request.nextUrl.searchParams.get("action") || "subscribe";

  const pathMap: Record<string, string> = {
    subscribe: "/api/copy-trade/subscribe",
    unsubscribe: "/api/copy-trade/unsubscribe",
  };

  const path = pathMap[action];
  if (!path) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: "POST",
      headers: forwardHeaders(request),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Backend ${res.status}` },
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
