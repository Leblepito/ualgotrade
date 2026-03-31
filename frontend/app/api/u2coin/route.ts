import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);

function resolveBackendUrl(): string {
  const candidates = [
    process.env.BACKEND_INTERNAL_URL,
    process.env.BACKEND_URL,
  ];
  for (const url of candidates) {
    if (url && url.length > 10 && !url.endsWith("://")) return url;
  }
  return isRailway
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080";
}
const BACKEND_URL = resolveBackendUrl();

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

/**
 * Verify user via backend auth cookie — prevents IDOR by extracting
 * userId from the server-validated JWT instead of trusting query params.
 */
async function verifyUser(request: NextRequest): Promise<{ userId: string } | null> {
  const cookies = request.headers.get("cookie") || "";
  if (!cookies) return null;
  try {
    const res = await fetch(`${BACKEND_URL}/api/account/me`, {
      headers: { cookie: cookies, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.userId ? { userId: data.userId } : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const action = request.nextUrl.searchParams.get("action") || "balance";

  // Route balance and history through backend (has [Authorize] + JWT userId)
  if (action === "balance" || action === "transactions") {
    const cookies = request.headers.get("cookie") || "";
    const backendPath = action === "balance" ? "/api/wallet/balance" : "/api/wallet/history";
    try {
      const res = await fetch(`${BACKEND_URL}${backendPath}`, {
        headers: { cookie: cookies, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: `Backend returned ${res.status}` },
          { status: res.status },
        );
      }
      return NextResponse.json(await res.json());
    } catch (e) {
      return NextResponse.json(
        { error: "Backend unreachable", details: String(e) },
        { status: 503 },
      );
    }
  }

  // For AI engine calls, verify user first — never trust client-supplied userId
  const user = await verifyUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let path: string;
  switch (action) {
    case "convert":
      path = `/education/u2coin/convert?userId=${encodeURIComponent(user.userId)}`;
      break;
    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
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
    return NextResponse.json(await res.json());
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

  // All POST operations require auth — verified server-side
  const user = await verifyUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    // Override any client-supplied userId with server-verified userId
    const secureBody = { ...body, user_id: user.userId, userId: user.userId };

    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      method: "POST",
      headers: engineHeaders(),
      body: JSON.stringify(secureBody),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }
    return NextResponse.json(await res.json());
  } catch (e) {
    return NextResponse.json(
      { error: "AI Engine unreachable", details: String(e) },
      { status: 503 },
    );
  }
}
