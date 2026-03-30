import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Proxy /api/strategies requests to the AI Engine's /strategies/* endpoints.
 *
 * GET  /api/strategies                → GET  /strategies
 * GET  /api/strategies?id=xyz         → GET  /strategies/xyz
 * POST /api/strategies?action=generate → POST /strategies/generate
 * POST /api/strategies?action=backtest → POST /strategies/backtest
 * PUT  /api/strategies?id=xyz         → PUT  /strategies/xyz
 * DELETE /api/strategies?id=xyz       → DELETE /strategies/xyz
 */

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);

function resolveEngineUrl(): string {
  const candidates = [
    process.env.AI_ENGINE_URL,
    process.env.NEXT_PUBLIC_ENGINE_API_BASE_URL,
  ];
  for (const url of candidates) {
    if (url && url.length > 10 && !url.endsWith("://")) return url;
  }
  return isRailway
    ? "http://ualgotradeai.railway.internal:8000"
    : "http://localhost:8000";
}

const AI_ENGINE_URL = resolveEngineUrl();
const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";

function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const id = request.nextUrl.searchParams.get("id");
  const userId = request.nextUrl.searchParams.get("user_id");

  let path: string;
  if (id) {
    path = `/strategies/${id}`;
  } else if (userId) {
    path = `/strategies?user_id=${encodeURIComponent(userId)}`;
  } else {
    path = "/strategies";
  }

  try {
    console.log(`[api/strategies] GET → ${AI_ENGINE_URL}${path}`);
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      headers: engineHeaders(),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
    console.error(`[api/strategies] GET ${AI_ENGINE_URL}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable", target: `${AI_ENGINE_URL}${path}`, details: String(e) },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const action = request.nextUrl.searchParams.get("action") || "generate";

  let path: string;
  let timeout = 10_000;
  switch (action) {
    case "backtest":
      path = "/strategies/backtest";
      break;
    case "indicator-backtest":
      path = "/strategies/indicator-backtest";
      timeout = 60_000; // Binance data fetch can be slow
      break;
    case "save":
      path = "/strategies";
      break;
    case "generate":
    default:
      path = "/strategies/generate";
      break;
  }

  try {
    const body = await request.json().catch(() => ({}));
    console.log(`[api/strategies] POST → ${AI_ENGINE_URL}${path}`);
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      method: "POST",
      headers: engineHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
    console.error(`[api/strategies] POST ${AI_ENGINE_URL}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable", target: `${AI_ENGINE_URL}${path}`, details: String(e) },
      { status: 503 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing strategy id" }, { status: 400 });
  }

  const path = `/strategies/${id}`;

  try {
    const body = await request.json().catch(() => ({}));
    console.log(`[api/strategies] PUT → ${AI_ENGINE_URL}${path}`);
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      method: "PUT",
      headers: engineHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
    console.error(`[api/strategies] PUT ${AI_ENGINE_URL}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable", target: `${AI_ENGINE_URL}${path}`, details: String(e) },
      { status: 503 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing strategy id" }, { status: 400 });
  }

  const path = `/strategies/${id}`;

  try {
    console.log(`[api/strategies] DELETE → ${AI_ENGINE_URL}${path}`);
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      method: "DELETE",
      headers: engineHeaders(),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
    console.error(`[api/strategies] DELETE ${AI_ENGINE_URL}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable", target: `${AI_ENGINE_URL}${path}`, details: String(e) },
      { status: 503 },
    );
  }
}
