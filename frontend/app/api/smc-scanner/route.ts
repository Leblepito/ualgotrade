import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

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
  } catch (e) {
    console.error(`[api/smc-scanner] Failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable", details: String(e) },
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
  } catch (e) {
    return NextResponse.json(
      { error: "AI Engine unreachable", details: String(e) },
      { status: 503 },
    );
  }
}
