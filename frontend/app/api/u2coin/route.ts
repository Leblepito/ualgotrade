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
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const action = request.nextUrl.searchParams.get("action") || "balance";
  const userId = request.nextUrl.searchParams.get("userId") || "";

  let path: string;
  switch (action) {
    case "transactions":
      path = `/education/u2coin/transactions?userId=${encodeURIComponent(userId)}`;
      break;
    case "convert":
      path = `/education/u2coin/convert?userId=${encodeURIComponent(userId)}`;
      break;
    case "balance":
    default:
      path = `/education/u2coin/balance?userId=${encodeURIComponent(userId)}`;
      break;
  }

  try {
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      headers: engineHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `AI Engine returned ${res.status}` }, { status: res.status });
    }
    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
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

  const action = request.nextUrl.searchParams.get("action") || "convert";

  let path: string;
  switch (action) {
    case "earn":
      path = "/education/u2coin/earn";
      break;
    case "spend":
      path = "/education/u2coin/spend";
      break;
    case "convert":
    default:
      path = "/education/u2coin/convert";
      break;
  }

  try {
    const body = await request.json().catch(() => ({}));
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      method: "POST",
      headers: engineHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `AI Engine returned ${res.status}` }, { status: res.status });
    }
    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: "AI Engine unreachable", details: String(e) },
      { status: 503 },
    );
  }
}
