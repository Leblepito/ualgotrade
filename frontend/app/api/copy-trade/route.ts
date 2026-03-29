import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  process.env.BACKEND_URL ||
  (isRailway
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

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
  } catch (e) {
    return NextResponse.json(
      { error: "Backend unreachable", details: String(e) },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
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
    const body = await request.json();
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: "POST",
      headers: forwardHeaders(request),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Backend ${res.status}` },
        { status: res.status }
      );
    }

    return NextResponse.json(await res.json());
  } catch (e) {
    return NextResponse.json(
      { error: "Backend unreachable", details: String(e) },
      { status: 503 }
    );
  }
}
