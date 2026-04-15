import { NextRequest, NextResponse } from "next/server";
import { getAccessToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
const AI_ENGINE_URL =
  process.env.AI_ENGINE_URL ||
  (isRailway ? "http://ai-engine.railway.internal:8000" : "http://localhost:8000");

const INTERNAL_SECRET = process.env.INTERNAL_SECRET || "";

function engineHeaders(token?: string) {
  return {
    "Content-Type": "application/json",
    "X-Internal-Secret": INTERNAL_SECRET,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** GET /api/grid-bot-live?action=status */
export async function GET(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action") || "status";

  const pathMap: Record<string, string> = {
    status: "/api/v1/grid-bot-live/status",
  };

  const path = pathMap[action];
  if (!path) {
    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  }

  try {
    const token = await getAccessToken();
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      headers: engineHeaders(token ?? undefined),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Engine ${res.status}` }, { status: res.status });
    }
    return NextResponse.json(await res.json());
  } catch (e) {
    return NextResponse.json({ error: "Unreachable", details: String(e) }, { status: 503 });
  }
}

/** POST /api/grid-bot-live?action=start|stop */
export async function POST(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action") || "start";

  const pathMap: Record<string, string> = {
    start: "/api/v1/grid-bot-live/start",
    stop:  "/api/v1/grid-bot-live/stop",
  };

  const path = pathMap[action];
  if (!path) {
    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  }

  try {
    const body = action === "stop" ? {} : await request.json().catch(() => ({}));
    const token = await getAccessToken();
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      method: "POST",
      headers: engineHeaders(token ?? undefined),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return NextResponse.json(
        { error: `Engine ${res.status}`, detail: err.detail ?? err },
        { status: res.status },
      );
    }
    return NextResponse.json(await res.json());
  } catch (e) {
    return NextResponse.json({ error: "Unreachable", details: String(e) }, { status: 503 });
  }
}
