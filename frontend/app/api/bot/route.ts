import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// v3 — added admin-only guard for modifying actions

/**
 * Proxy /api/bot requests to the AI Engine's /setups/bot/* endpoints.
 *
 * GET  /api/bot?action=status    → GET  /setups/bot/status
 * GET  /api/bot?action=trades    → GET  /setups/bot/trades
 * POST /api/bot?action=start     → POST /setups/bot/start
 * POST /api/bot?action=stop      → POST /setups/bot/stop
 * GET  /api/bot?action=scan&symbol=BTCUSDT&timeframe=4h → GET /setups/scan?symbol=...
 */

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

const BOT_SERVICES: Record<string, string> = {
  "ew-smc": process.env.EW_SMC_BOT_URL || AI_ENGINE_URL,
  "hedge": process.env.HEDGE_BOT_URL || AI_ENGINE_URL, // Hedge runs inside AI Engine (no separate service)
};

const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";

function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}

async function isAdmin(request: NextRequest): Promise<boolean> {
  const cookie = request.headers.get("cookie") || "";
  try {
    const res = await fetch(`${BACKEND_URL}/api/account/me`, {
      headers: { cookie },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data.roles?.includes("admin") ?? false;
  } catch {
    return false;
  }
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
    // Bot path prefixes: ew-smc uses /setups/bot, hedge uses /setups/hedge/bot
    const BOT_PATH_PREFIX: Record<string, string> = {
      "ew-smc": "/setups/bot",
      "hedge": "/setups/hedge/bot",
    };

    const results = await Promise.allSettled(
      Object.entries(BOT_SERVICES).map(async ([botId, baseUrl]) => {
        const prefix = BOT_PATH_PREFIX[botId] || "/setups/bot";
        const res = await fetch(`${baseUrl}${prefix}/status`, {
          headers: engineHeaders(),
          signal: AbortSignal.timeout(5_000),
        });
        if (!res.ok) throw new Error(`${res.status}`);
        const data = await res.json();
        return { botId, ...data, status: data.is_running ? "running" : "stopped" };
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
  // Hedge bot uses /setups/hedge/bot/* prefix, EW-SMC uses /setups/bot/*
  const botPathPrefix = botId === "hedge" ? "/setups/hedge/bot" : "/setups/bot";

  let path: string;
  switch (action) {
    case "trades":
      path = `${botPathPrefix}/trades`;
      break;
    case "scan": {
      const symbol = request.nextUrl.searchParams.get("symbol") || "BTCUSDT";
      const timeframe = request.nextUrl.searchParams.get("timeframe") || "4h";
      if (!/^[A-Z0-9]{2,20}$/.test(symbol)) return NextResponse.json({ error: "Invalid symbol" }, { status: 400 });
      if (!/^[0-9]+(m|h|d|w)$/.test(timeframe)) return NextResponse.json({ error: "Invalid timeframe" }, { status: 400 });
      path = `/setups/scan?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`;
      break;
    }
    case "top":
      path = "/setups/top";
      break;
    case "balance":
      path = `${botPathPrefix}/balance`;
      break;
    case "wallet":
      path = `${botPathPrefix}/wallet`;
      break;
    case "config":
      path = `${botPathPrefix}/config`;
      break;
    case "positions":
      path = `${botPathPrefix}/positions`;
      break;
    case "open-orders":
      path = `${botPathPrefix}/open-orders`;
      break;
    case "sealed-orders": {
      const symbol = request.nextUrl.searchParams.get("symbol") || "";
      if (!/^[A-Z0-9]{2,20}$/.test(symbol)) {
        return NextResponse.json({ error: "Invalid symbol" }, { status: 400 });
      }
      path = `${botPathPrefix}/sealed-orders?symbol=${symbol}`;
      break;
    }
    case "algo-orders":
      path = `${botPathPrefix}/algo-orders`;
      break;
    case "gateway-status":
      path = `${botPathPrefix}/gateway-status`;
      break;
    case "trade-history": {
      const thSymbol = request.nextUrl.searchParams.get("symbol") || "";
      const thLimit = request.nextUrl.searchParams.get("limit") || "20";
      if (thSymbol && !/^[A-Z0-9]{2,20}$/.test(thSymbol)) return NextResponse.json({ error: "Invalid symbol" }, { status: 400 });
      if (!/^[0-9]{1,3}$/.test(thLimit)) return NextResponse.json({ error: "Invalid limit" }, { status: 400 });
      const qs = new URLSearchParams();
      if (thSymbol) qs.set("symbol", thSymbol);
      qs.set("limit", thLimit);
      path = `${botPathPrefix}/trade-history?${qs.toString()}`;
      break;
    }
    case "close-all": {
      // Admin-only: close-all is a modifying action
      if (!(await isAdmin(request))) {
        return NextResponse.json({ error: "Only admin can control bots" }, { status: 403 });
      }
      // Proxy close-all as POST to backend (even though this is a GET handler)
      try {
        console.log(`[api/bot] GET close-all → POST ${targetUrl}${botPathPrefix}/close-all`);
        const closeRes = await fetch(`${targetUrl}${botPathPrefix}/close-all`, {
          method: "POST",
          headers: engineHeaders(),
          body: "{}",
          signal: AbortSignal.timeout(30_000),
        });
        const closeData = await closeRes.json();
        return NextResponse.json(closeData);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        const isTimeout = e instanceof DOMException && e.name === "TimeoutError";
        const isDNS = msg.includes("ENOTFOUND") || msg.includes("fetch failed");
        return NextResponse.json(
          {
            error: isTimeout ? "timeout" : isDNS ? "service_unavailable" : "internal_error",
            message: isTimeout ? "Request timed out" : isDNS ? "Service temporarily unavailable" : "close-all failed",
            code: isTimeout ? "TIMEOUT" : isDNS ? "SERVICE_DOWN" : "INTERNAL",
          },
          { status: isTimeout ? 504 : 503 }
        );
      }
    }
    case "events": {
      try {
        const eventRes = await fetch(`${targetUrl}/events`, {
          headers: { ...engineHeaders(), "Accept": "text/event-stream" },
          signal: AbortSignal.timeout(60_000),
        });

        return new Response(eventRes.body as unknown as ReadableStream, {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
          },
        });
      } catch (_e) {
        return NextResponse.json({ error: "SSE connection failed" }, { status: 503 });
      }
    }
    case "status":
    default:
      path = `${botPathPrefix}/status`;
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
  } catch (e: unknown) {
    console.error(`[api/bot] GET ${targetUrl}${path} failed:`, e);
    const msg = e instanceof Error ? e.message : String(e);
    const isTimeout = e instanceof DOMException && e.name === "TimeoutError";
    const isDNS = msg.includes("ENOTFOUND") || msg.includes("fetch failed");
    return NextResponse.json(
      {
        error: isTimeout ? "timeout" : isDNS ? "service_unavailable" : "internal_error",
        message: isTimeout ? "Request timed out" : isDNS ? "Service temporarily unavailable" : "Unexpected error",
        code: isTimeout ? "TIMEOUT" : isDNS ? "SERVICE_DOWN" : "INTERNAL",
        target: `${targetUrl}${path}`,
      },
      { status: isTimeout ? 504 : 503 },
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

  // Guard: only admin can perform modifying actions
  const modifyingActions = ["start", "stop", "config", "close-all", "manual-order", "close-position", "close-partial", "kill_switch_deactivate"];
  if (modifyingActions.includes(action)) {
    if (!(await isAdmin(request))) {
      return NextResponse.json({ error: "Only admin can control bots" }, { status: 403 });
    }
  }

  const postBotId = request.nextUrl.searchParams.get("botId");
  const postTargetUrl = postBotId ? (BOT_SERVICES[postBotId] || AI_ENGINE_URL) : AI_ENGINE_URL;
  const postBotPrefix = postBotId === "hedge" ? "/setups/hedge/bot" : "/setups/bot";

  let path: string;
  switch (action) {
    case "stop":
      path = `${postBotPrefix}/stop`;
      break;
    case "close-all":
      path = `${postBotPrefix}/close-all`;
      break;
    case "scan":
      path = "/setups/scan";
      break;
    case "config":
      path = `${postBotPrefix}/config`;
      break;
    case "manual-order":
      path = `${postBotPrefix}/manual-order`;
      break;
    case "close-position":
      path = `${postBotPrefix}/close-position`;
      break;
    case "close-partial":
      path = `${postBotPrefix}/close-partial`;
      break;
    case "kill_switch_deactivate":
      path = `${postBotPrefix}/kill-switch/deactivate`;
      break;
    case "start":
    default:
      path = `${postBotPrefix}/start`;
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
  } catch (e: unknown) {
    console.error(`[api/bot] POST ${postTargetUrl}${path} failed:`, e);
    const msg = e instanceof Error ? e.message : String(e);
    const isTimeout = e instanceof DOMException && e.name === "TimeoutError";
    const isDNS = msg.includes("ENOTFOUND") || msg.includes("fetch failed");
    return NextResponse.json(
      {
        error: isTimeout ? "timeout" : isDNS ? "service_unavailable" : "internal_error",
        message: isTimeout ? "Request timed out" : isDNS ? "Service temporarily unavailable" : "Unexpected error",
        code: isTimeout ? "TIMEOUT" : isDNS ? "SERVICE_DOWN" : "INTERNAL",
        target: `${postTargetUrl}${path}`,
      },
      { status: isTimeout ? 504 : 503 },
    );
  }
}
