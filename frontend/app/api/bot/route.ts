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

const BOT_SERVICES: Record<string, string> = {
  "ew-smc": process.env.EW_SMC_BOT_URL || AI_ENGINE_URL,
  "hedge": process.env.HEDGE_BOT_URL || (isRailway ? "http://hedge-bot.railway.internal:8081" : "http://localhost:8081"),
};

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

  // --- Multi-bot list action ---
  if (action === "list") {
    const results = await Promise.allSettled(
      Object.entries(BOT_SERVICES).map(async ([botId, baseUrl]) => {
        const res = await fetch(`${baseUrl}/setups/bot/status`, {
          headers: engineHeaders(),
          signal: AbortSignal.timeout(5_000),
        });
        if (!res.ok) throw new Error(`${res.status}`);
        const data = await res.json();
        return { botId, ...data, status: "running" };
      })
    );

    const bots = Object.keys(BOT_SERVICES).map((botId, i) => {
      const result = results[i];
      if (result.status === "fulfilled") return result.value;
      return { botId, status: "error", is_running: false };
    });

    return NextResponse.json({ bots });
  }

  // --- Route to specific bot service if botId is provided ---
  const botId = request.nextUrl.searchParams.get("botId");
  const targetUrl = botId ? (BOT_SERVICES[botId] || AI_ENGINE_URL) : AI_ENGINE_URL;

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
        console.log(`[api/bot] GET close-all → POST ${targetUrl}/setups/bot/close-all`);
        const closeRes = await fetch(`${targetUrl}/setups/bot/close-all`, {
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
    console.log(`[api/bot] GET → ${targetUrl}${path}`);
    const res = await fetch(`${targetUrl}${path}`, {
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
    console.error(`[api/bot] GET ${targetUrl}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable", target: `${targetUrl}${path}`, details: String(e) },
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
  const postBotId = request.nextUrl.searchParams.get("botId");
  const postTargetUrl = postBotId ? (BOT_SERVICES[postBotId] || AI_ENGINE_URL) : AI_ENGINE_URL;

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
    console.log(`[api/bot] ${method} → ${postTargetUrl}${path}`);
    const res = await fetch(`${postTargetUrl}${path}`, {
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
    console.error(`[api/bot] POST ${postTargetUrl}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable", target: `${postTargetUrl}${path}`, details: String(e) },
      { status: 503 },
    );
  }
}
