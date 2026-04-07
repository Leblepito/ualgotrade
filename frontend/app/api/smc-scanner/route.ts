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

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const action = sp.get("action") || "scan";
  const symbol = sp.get("symbol") || "BTCUSDT";
  const timeframe = sp.get("timeframe") || "1h";
  const p = new URLSearchParams();
  p.set("symbol", symbol);

  // Rate limit Pro-gated endpoints (signals, confluence)
  if (action === "signals" || action === "confluence") {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit(ip);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    }
  }

  let path: string;
  switch (action) {
    case "signals": {
      p.set("htf", sp.get("htf") || "1h");
      p.set("mtf", sp.get("mtf") || "15m");
      p.set("entry_tf", sp.get("entry_tf") || "5m");
      if (sp.get("min_confluence")) p.set("min_confluence", sp.get("min_confluence")!);
      if (sp.get("swing_lookback")) p.set("swing_lookback", sp.get("swing_lookback")!);
      if (sp.get("min_rr")) p.set("min_rr", sp.get("min_rr")!);
      if (sp.get("body_mode")) p.set("body_mode", sp.get("body_mode")!);
      path = `/smc/signals?${p}`;
      break;
    }
    case "confluence": {
      p.set("timeframe", timeframe);
      path = `/smc/confluence?${p}`;
      break;
    }
    case "active-setups": {
      p.set("symbols", sp.get("symbols") || "BTCUSDT,ETHUSDT,SOLUSDT");
      p.set("timeframe", timeframe);
      path = `/smc/active-setups?${p}`;
      break;
    }
    default: {
      p.set("timeframe", timeframe);
      if (sp.get("body_mode")) p.set("body_mode", sp.get("body_mode")!);
      if (sp.get("swing_lookback")) p.set("swing_lookback", sp.get("swing_lookback")!);
      path = `/smc/scan?${p}`;
      break;
    }
  }

  try {
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      headers: engineHeaders(),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `AI Engine ${res.status}` }, { status: res.status });
    }
    return NextResponse.json(await res.json());
  } catch (e: unknown) {
    console.error(`[api/smc-scanner] Failed:`, e);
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
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const p = new URLSearchParams(body as Record<string, string>);
    const res = await fetch(`${AI_ENGINE_URL}/smc/backtest?${p}`, {
      method: "POST",
      headers: engineHeaders(),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `AI Engine ${res.status}` }, { status: res.status });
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
      { status: isTimeout ? 504 : 503 },
    );
  }
}
