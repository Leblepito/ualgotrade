import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { getUserPlan, filterSignalsByPlan } from "@/lib/server-plan";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Unified Trading Hub BFF route.
 *
 * Consolidates /api/bot, /api/swarm, and /api/smc-scanner into a single
 * endpoint with domain-based routing:
 *
 *   GET  /api/trading?domain=bot&action=status      → /setups/bot/status
 *   GET  /api/trading?domain=bot&action=positions    → /setups/bot/positions
 *   GET  /api/trading?domain=signals&action=recent   → /signals/recent
 *   GET  /api/trading?domain=swarm&action=status     → /agents/status
 *   GET  /api/trading?domain=smc&action=scan         → /smc/scan
 *   POST /api/trading?domain=bot&action=start        → /setups/bot/start
 *   POST /api/trading?domain=bot&action=emergency-stop → /setups/bot/emergency-stop
 *
 * Old routes (/api/bot, /api/swarm, /api/smc-scanner) remain for backward compat.
 */

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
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

function errorResponse(e: unknown, prefix: string) {
  console.error(`[api/trading] ${prefix} failed:`, e);
  const msg = e instanceof Error ? e.message : String(e);
  const isTimeout = e instanceof DOMException && e.name === "TimeoutError";
  const isDNS = msg.includes("ENOTFOUND") || msg.includes("fetch failed");
  return NextResponse.json(
    {
      error: isTimeout ? "timeout" : isDNS ? "service_unavailable" : "internal_error",
      message: isTimeout ? "Request timed out" : isDNS ? "Service temporarily unavailable" : "Unexpected error",
      code: isTimeout ? "TIMEOUT" : isDNS ? "SERVICE_DOWN" : "INTERNAL",
    },
    { status: isTimeout ? 504 : 503 },
  );
}

/* ── Resolve GET path by domain + action ─────────────────────────────── */

function resolveGetPath(
  domain: string,
  action: string,
  sp: URLSearchParams,
): string | null {
  const botPrefix = "/setups/bot";

  switch (domain) {
    case "bot": {
      switch (action) {
        case "status": return `${botPrefix}/status`;
        case "trades": return `${botPrefix}/trades`;
        case "positions": return `${botPrefix}/positions`;
        case "open-orders": return `${botPrefix}/open-orders`;
        case "wallet": return `${botPrefix}/wallet`;
        case "balance": return `${botPrefix}/balance`;
        case "config": return `${botPrefix}/config`;
        case "sealed-orders": {
          const symbol = sp.get("symbol") || "";
          return `${botPrefix}/sealed-orders?symbol=${symbol}`;
        }
        case "algo-orders": return `${botPrefix}/algo-orders`;
        case "gateway-status": return `${botPrefix}/gateway-status`;
        case "trade-history": {
          const qs = new URLSearchParams();
          const thSymbol = sp.get("symbol");
          if (thSymbol) qs.set("symbol", thSymbol);
          qs.set("limit", sp.get("limit") || "20");
          return `${botPrefix}/trade-history?${qs}`;
        }
        case "scan": {
          const symbol = sp.get("symbol") || "BTCUSDT";
          const tf = sp.get("timeframe") || "4h";
          return `/setups/scan?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(tf)}`;
        }
        default: return `${botPrefix}/status`;
      }
    }
    case "signals": {
      const limit = sp.get("limit") || "20";
      return `/signals/recent?limit=${limit}`;
    }
    case "swarm": {
      switch (action) {
        case "status": return "/agents/status";
        case "health": return "/ping";
        case "consensus": {
          const signalId = sp.get("signal_id");
          if (!signalId) return null;
          return `/orchestrator/consensus/${signalId}`;
        }
        default: return "/agents/status";
      }
    }
    case "smc": {
      const symbol = sp.get("symbol") || "BTCUSDT";
      const tf = sp.get("timeframe") || "1h";
      const p = new URLSearchParams({ symbol });

      switch (action) {
        case "signals": {
          p.set("htf", sp.get("htf") || "1h");
          p.set("mtf", sp.get("mtf") || "15m");
          p.set("entry_tf", sp.get("entry_tf") || "5m");
          return `/smc/signals?${p}`;
        }
        case "confluence": {
          p.set("timeframe", tf);
          return `/smc/confluence?${p}`;
        }
        case "active-setups": {
          p.set("symbols", sp.get("symbols") || "BTCUSDT,ETHUSDT,SOLUSDT");
          p.set("timeframe", tf);
          return `/smc/active-setups?${p}`;
        }
        default: {
          p.set("timeframe", tf);
          return `/smc/scan?${p}`;
        }
      }
    }
    default:
      return null;
  }
}

/* ── GET handler ─────────────────────────────────────────────────────── */

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const sp = request.nextUrl.searchParams;
  const domain = sp.get("domain") || "bot";
  const action = sp.get("action") || "status";

  const path = resolveGetPath(domain, action, sp);
  if (!path) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  try {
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

    let data = await res.json();

    // Server-side signal delay for signals domain
    if (domain === "signals") {
      const planCode = await getUserPlan(request);
      if (Array.isArray(data?.signals)) {
        data = { ...data, signals: filterSignalsByPlan(data.signals, planCode) };
      } else if (Array.isArray(data)) {
        data = filterSignalsByPlan(data, planCode);
      }
    }

    return NextResponse.json(data);
  } catch (e) {
    return errorResponse(e, `GET ${path}`);
  }
}

/* ── POST handler ────────────────────────────────────────────────────── */

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const sp = request.nextUrl.searchParams;
  const domain = sp.get("domain") || "bot";
  const action = sp.get("action") || "start";
  const botPrefix = "/setups/bot";

  // Admin guard for bot-modifying actions
  const adminActions = ["start", "stop", "config", "close-all", "emergency-stop", "manual-order", "close-position", "close-partial", "kill_switch_deactivate"];
  if (domain === "bot" && adminActions.includes(action)) {
    if (!(await isAdmin(request))) {
      return NextResponse.json({ error: "Only admin can control bots" }, { status: 403 });
    }
  }

  let path: string;
  let method = "POST";

  switch (domain) {
    case "bot": {
      switch (action) {
        case "start": path = `${botPrefix}/start`; break;
        case "stop": path = `${botPrefix}/stop`; break;
        case "close-all": path = `${botPrefix}/close-all`; break;
        case "emergency-stop": path = `${botPrefix}/emergency-stop`; break;
        case "config": path = `${botPrefix}/config`; method = "PATCH"; break;
        case "manual-order": path = `${botPrefix}/manual-order`; break;
        case "close-position": path = `${botPrefix}/close-position`; break;
        case "close-partial": path = `${botPrefix}/close-partial`; break;
        case "kill_switch_deactivate": path = `${botPrefix}/kill-switch/deactivate`; break;
        case "scan": path = "/setups/scan"; break;
        default: path = `${botPrefix}/start`; break;
      }
      break;
    }
    case "swarm": {
      switch (action) {
        case "scan": path = "/signals/scan"; break;
        case "orchestrate": path = "/orchestrate/run"; break;
        default: path = `/signals/${action}`; break;
      }
      break;
    }
    default:
      return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => ({}));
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

    return NextResponse.json(await res.json());
  } catch (e) {
    return errorResponse(e, `POST ${path}`);
  }
}
