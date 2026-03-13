import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// v2 — added close-all action support

/**
 * Proxy /api/bot requests to the AI Engine's /setups/bot/* endpoints.
 *
 * GET  /api/bot?action=status    → GET  /setups/bot/status
 * GET  /api/bot?action=trades    → GET  /setups/bot/trades
 * POST /api/bot?action=start     → POST /setups/bot/start
 * POST /api/bot?action=stop      → POST /setups/bot/stop
 * GET  /api/bot?action=scan&symbol=BTCUSDT&timeframe=4h → GET /setups/scan?symbol=...
 */

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);

const AI_ENGINE_URL =
  process.env.AI_ENGINE_URL ||
  process.env.NEXT_PUBLIC_ENGINE_API_BASE_URL ||
  (isRailway
    ? "http://ai-engine.railway.internal:8000"
    : "http://localhost:8000");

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

  const action = request.nextUrl.searchParams.get("action") || "status";

  let path: string;
  switch (action) {
    case "trades":
      path = "/setups/bot/trades";
      break;
    case "scan": {
      const symbol = request.nextUrl.searchParams.get("symbol") || "BTCUSDT";
      const timeframe = request.nextUrl.searchParams.get("timeframe") || "4h";
      path = `/setups/scan?symbol=${symbol}&timeframe=${timeframe}`;
      break;
    }
    case "top":
      path = "/setups/top";
      break;
    case "balance":
      path = "/setups/bot/balance";
      break;
    case "wallet":
      path = "/setups/bot/wallet";
      break;
    case "config":
      path = "/setups/bot/config";
      break;
    case "positions":
      path = "/setups/bot/positions";
      break;
    case "open-orders":
      path = "/setups/bot/open-orders";
      break;
    case "close-all": {
      // Proxy close-all as POST to backend (even though this is a GET handler)
      try {
        console.log(`[api/bot] GET close-all → POST ${AI_ENGINE_URL}/setups/bot/close-all`);
        const closeRes = await fetch(`${AI_ENGINE_URL}/setups/bot/close-all`, {
          method: "POST",
          headers: engineHeaders(),
          body: "{}",
          signal: AbortSignal.timeout(30_000),
        });
        const closeData = await closeRes.json();
        return NextResponse.json(closeData);
      } catch (e) {
        return NextResponse.json({ error: "close-all failed", details: String(e) }, { status: 503 });
      }
    }
    case "status":
    default:
      path = "/setups/bot/status";
      break;
  }

  try {
    console.log(`[api/bot] GET → ${AI_ENGINE_URL}${path}`);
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
    console.error(`[api/bot] GET ${AI_ENGINE_URL}${path} failed:`, e);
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

  const action = request.nextUrl.searchParams.get("action") || "start";

  let path: string;
  switch (action) {
    case "stop":
      path = "/setups/bot/stop";
      break;
    case "close-all":
      path = "/setups/bot/close-all";
      break;
    case "scan":
      path = "/setups/scan";
      break;
    case "config":
      path = "/setups/bot/config";
      break;
    case "start":
    default:
      path = "/setups/bot/start";
      break;
  }

  try {
    const body = await request.json().catch(() => ({}));
    const method = action === "config" ? "PATCH" : "POST";
    console.log(`[api/bot] ${method} → ${AI_ENGINE_URL}${path}`);
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      method,
      headers: engineHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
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
    console.error(`[api/bot] POST ${AI_ENGINE_URL}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable", target: `${AI_ENGINE_URL}${path}`, details: String(e) },
      { status: 503 },
    );
  }
}
