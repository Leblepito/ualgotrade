import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 120; // Backtests can be slow

const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
const AI_ENGINE_URL =
  process.env.AI_ENGINE_URL ||
  (isRailway ? "http://ai-engine.railway.internal:8000" : "http://localhost:8000");
const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";

function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}

function handleError(e: unknown, target: string) {
  console.error(`[api/smc-scanner] failed:`, e);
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
      { error: "unreachable", message: "AI Engine servisine erişilemiyor.", code: "SERVICE_DOWN", target },
      { status: 503 }
    );
  }
  return NextResponse.json(
    { error: "unknown", message: "Beklenmeyen hata.", code: "INTERNAL", details: msg },
    { status: 500 }
  );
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

  const target = `${AI_ENGINE_URL}${path}`;
  try {
    const res = await fetch(target, {
      headers: engineHeaders(),
      signal: AbortSignal.timeout(60_000), // SMC scanner: 60s
    });
    if (!res.ok) {
      return NextResponse.json({ error: `AI Engine returned ${res.status}` }, { status: res.status });
    }
    return NextResponse.json(await res.json());
  } catch (e) {
    return handleError(e, target);
  }
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const path = "/smc/backtest";
  try {
    const body = await request.json().catch(() => ({}));
    const p = new URLSearchParams(body as Record<string, string>);
    const target = `${AI_ENGINE_URL}${path}?${p}`;
    const res = await fetch(target, {
      method: "POST",
      headers: engineHeaders(),
      signal: AbortSignal.timeout(120_000), // Backtest: 120s
    });
    if (!res.ok) {
      return NextResponse.json({ error: `AI Engine returned ${res.status}` }, { status: res.status });
    }
    return NextResponse.json(await res.json());
  } catch (e: unknown) {
    return handleError(e, `${AI_ENGINE_URL}${path}`);
  }
}
