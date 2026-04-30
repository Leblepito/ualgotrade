import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { fetchWithRetry, retryErrorToNextResponse } from "@/lib/fetchWithRetry";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // Bot operations can involve network calls to exchanges

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

// Both bots run in-process inside ai-engine; bot-id only selects path prefix.
const BOT_SERVICES: Record<string, string> = {
  "ew-smc": AI_ENGINE_URL,
  "hedge": AI_ENGINE_URL,
};

const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";

function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}

function handleError(e: unknown, target: string) {
  console.error(`[api/bot] failed:`, e);
  const msg = e instanceof Error ? e.message : String(e);
  const isTimeout = e instanceof DOMException && e.name === "TimeoutError";
  const isNetwork = msg.includes("ENOTFOUND") || msg.includes("fetch failed");

  if (isTimeout) {
    return NextResponse.json(
      { error: "timeout", message: "İşlem zaman aşımına uğradı. Tekrar deneyin.", code: "TIMEOUT" },
      { status: 504 }
    );
  }
  if (isNetwork) {
    return NextResponse.json(
      { error: "unreachable", message: "Bot servisine erişilemiyor.", code: "SERVICE_DOWN", target },
      { status: 503 }
    );
  }
  return NextResponse.json(
    { error: "unknown", message: "Beklenmeyen hata.", code: "INTERNAL", details: msg },
    { status: 500 }
  );
}

// Emails that are always treated as admin regardless of DB roles.
// Set ADMIN_EMAILS env var (comma-separated) to override in Railway.
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "utkucanuysall@gmail.com")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

async function isAdmin(request: NextRequest): Promise<boolean> {
  const cookie = request.headers.get("cookie") || "";
  try {
    const res = await fetch(`${BACKEND_URL}/api/account/me`, {
      headers: { cookie },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data.roles?.includes("admin")) return true;
    // ADMIN_EMAILS fallback: specific accounts treated as admin even without DB role
    const email: string = (data.email || data.userEmail || data.userName || "").toLowerCase();
    return email !== "" && ADMIN_EMAILS.includes(email);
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
    const BOT_PATH_PREFIX: Record<string, string> = {
      "ew-smc": "/setups/bot",
      "hedge": "/setups/hedge/bot",
    };

    const results = await Promise.allSettled(
      Object.entries(BOT_SERVICES).map(async ([botId, baseUrl]) => {
        const prefix = BOT_PATH_PREFIX[botId] || "/setups/bot";
        const res = await fetch(`${baseUrl}${prefix}/status`, {
          headers: engineHeaders(),
          signal: AbortSignal.timeout(10_000), // Quick lookups: 10s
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

  const botId = request.nextUrl.searchParams.get("botId");
  const targetUrl = botId ? (BOT_SERVICES[botId] || AI_ENGINE_URL) : AI_ENGINE_URL;
  const botPathPrefix = botId === "hedge" ? "/setups/hedge/bot" : "/setups/bot";

  let path: string;
  switch (action) {
    case "trades": path = `${botPathPrefix}/trades`; break;
    case "scan": {
      const symbol = request.nextUrl.searchParams.get("symbol") || "BTCUSDT";
      const timeframe = request.nextUrl.searchParams.get("timeframe") || "4h";
      path = `/setups/scan?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`;
      break;
    }
    case "top": path = "/setups/top"; break;
    case "balance": path = `${botPathPrefix}/balance`; break;
    case "wallet": path = `${botPathPrefix}/wallet`; break;
    case "config": path = `${botPathPrefix}/config`; break;
    case "strategy": path = `${botPathPrefix}/strategy`; break;
    case "positions": path = `${botPathPrefix}/positions`; break;
    case "open-orders": path = `${botPathPrefix}/open-orders`; break;
    case "sealed-orders": {
      const symbol = request.nextUrl.searchParams.get("symbol") || "";
      path = `${botPathPrefix}/sealed-orders?symbol=${symbol}`;
      break;
    }
    case "algo-orders": path = `${botPathPrefix}/algo-orders`; break;
    case "gateway-status": path = `${botPathPrefix}/gateway-status`; break;
    case "trade-history": {
      const thSymbol = request.nextUrl.searchParams.get("symbol") || "";
      const thLimit = request.nextUrl.searchParams.get("limit") || "20";
      const qs = new URLSearchParams();
      if (thSymbol) qs.set("symbol", thSymbol);
      qs.set("limit", thLimit);
      path = `${botPathPrefix}/trade-history?${qs.toString()}`;
      break;
    }
    case "events": {
      try {
        const eventRes = await fetch(`${targetUrl}/events`, {
          headers: { ...engineHeaders(), "Accept": "text/event-stream" },
          signal: AbortSignal.timeout(60_000), // SSE connection: 60s
        });
        return new Response(eventRes.body as unknown as ReadableStream, {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
          },
        });
      } catch (e) {
        return handleError(e, `${targetUrl}/events`);
      }
    }
    case "status":
    default:
      path = `${botPathPrefix}/status`;
      break;
  }

  const target = `${targetUrl}${path}`;
  try {
    const res = await fetchWithRetry(target, { headers: engineHeaders() });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }

    return NextResponse.json(await res.json());
  } catch (e) {
    return retryErrorToNextResponse(e);
  }
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const action = request.nextUrl.searchParams.get("action") || "start";

  const modifyingActions = ["start", "stop", "config", "strategy", "close-all", "emergency-stop", "manual-order", "close-position", "close-partial", "kill_switch_deactivate"];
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
    case "stop": path = `${postBotPrefix}/stop`; break;
    case "close-all": path = `${postBotPrefix}/close-all`; break;
    case "emergency-stop": path = `${postBotPrefix}/emergency-stop`; break;
    case "scan": path = "/setups/scan"; break;
    case "config": path = `${postBotPrefix}/config`; break;
    case "strategy": path = `${postBotPrefix}/strategy`; break;
    case "manual-order": path = `${postBotPrefix}/manual-order`; break;
    case "close-position": path = `${postBotPrefix}/close-position`; break;
    case "close-partial": path = `${postBotPrefix}/close-partial`; break;
    case "kill_switch_deactivate": path = `${postBotPrefix}/kill-switch/deactivate`; break;
    case "start":
    default:
      path = `${postBotPrefix}/start`;
      break;
  }

  const target = `${postTargetUrl}${path}`;
  try {
    const body = await request.json().catch(() => ({}));
    const method = (action === "config" || action === "strategy") ? "PATCH" : "POST";
    const res = await fetchWithRetry(target, {
      method,
      headers: engineHeaders(),
      body: JSON.stringify(body),
      timeoutMs: 60_000, // Scanner/Modifying actions: 60s
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }

    return NextResponse.json(await res.json());
  } catch (e) {
    return retryErrorToNextResponse(e);
  }
}
