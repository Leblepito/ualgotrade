import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const GO_ENGINE_URL = process.env.GO_ENGINE_URL || "http://localhost:8081";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

const ACTION_MAP: Record<string, { url: string; method: string; timeout: number }> = {
  stats:   { url: `${GO_ENGINE_URL}/api/stats`,  method: "GET",  timeout: 10_000 },
  trades:  { url: `${GO_ENGINE_URL}/api/trades`, method: "GET",  timeout: 10_000 },
  logs:    { url: `${GO_ENGINE_URL}/api/logs`,   method: "GET",  timeout: 10_000 },
  prices:  { url: `${GO_ENGINE_URL}/api/prices`, method: "GET",  timeout: 10_000 },
  kill:    { url: `${GO_ENGINE_URL}/api/kill`,   method: "POST", timeout: 30_000 },
  candles: { url: "",                             method: "GET",  timeout: 10_000 },
};

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) return NextResponse.json({ error: "Rate limit exceeded", remaining: 0 }, { status: 429 });

  const action = request.nextUrl.searchParams.get("action") || "stats";
  const config = ACTION_MAP[action];

  if (!config || config.method !== "GET") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  let url = config.url;
  if (action === "candles") {
    const symbol = request.nextUrl.searchParams.get("symbol") || "BTCUSDT";
    const interval = request.nextUrl.searchParams.get("interval") || "1h";
    const limit = request.nextUrl.searchParams.get("limit") || "200";
    url = `${BACKEND_URL}/api/MarketData/${symbol}?interval=${interval}&limit=${limit}`;
  }

  try {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(config.timeout),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Upstream ${res.status}` }, { status: res.status });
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

  const action = request.nextUrl.searchParams.get("action") || "kill";
  const config = ACTION_MAP[action];

  if (!config || config.method !== "POST") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  try {
    const res = await fetch(config.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(config.timeout),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Upstream ${res.status}` }, { status: res.status });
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
