import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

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

const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";

function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}

async function isAdmin(request: NextRequest): Promise<boolean> {
  const cookie = request.headers.get("cookie") || "";
  try {
    const backendUrl =
      process.env.BACKEND_INTERNAL_URL ||
      process.env.BACKEND_URL ||
      "http://localhost:8080";
    const res = await fetch(`${backendUrl}/api/account/me`, {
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

/**
 * Proxy marketing API calls from the admin dashboard to the AI Engine.
 * GET  /api/marketing?action=health|analytics-report
 * POST /api/marketing?action=run-weekly-cycle|run-social-cycle|seo-audit|generate-plan
 *
 * All actions require admin role.
 */

export async function GET(req: NextRequest) {
  if (!(await isAdmin(req))) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action") || "health";

  const allowedActions = ["health", "analytics-report"];
  if (!allowedActions.includes(action)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  try {
    const res = await fetch(`${AI_ENGINE_URL}/marketing/${action}`, {
      headers: engineHeaders(),
      signal: AbortSignal.timeout(30_000),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json({ error: "AI Engine unreachable", detail: String(err) }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdmin(req))) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action") || "";

  const allowedActions = ["run-weekly-cycle", "run-social-cycle", "seo-audit", "generate-all-meta-tags", "generate-plan"];
  if (!allowedActions.includes(action)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // empty body is fine for some actions
  }

  try {
    const res = await fetch(`${AI_ENGINE_URL}/marketing/${action}`, {
      method: "POST",
      headers: engineHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json({ error: "AI Engine unreachable", detail: String(err) }, { status: 503 });
  }
}
