import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { getUserPlan, filterSignalsByPlan } from "@/lib/server-plan";

export const maxDuration = 30;

/**
 * Proxy GET /api/swarm?action=signals|status|scan
 * to the AI Engine (Python FastAPI) running at AI_ENGINE_URL.
 *
 * This allows the frontend to fetch signals directly from the AI Engine
 * when the C# backend or WebSocket is unavailable.
 */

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

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const action = request.nextUrl.searchParams.get("action") || "signals";
  const limit = request.nextUrl.searchParams.get("limit") || "20";

  let path: string;
  switch (action) {
    case "status":
      path = "/agents/status";
      break;
    case "health":
      path = "/ping";
      break;
    case "bot-status":
      path = "/setups/bot/status";
      break;
    case "consensus": {
      const signalId = request.nextUrl.searchParams.get("signal_id");
      if (!signalId) {
        return NextResponse.json({ error: "signal_id required" }, { status: 400 });
      }
      path = `/orchestrator/consensus/${signalId}`;
      break;
    }
    case "signals":
    default:
      path = `/signals/recent?limit=${limit}`;
      break;
  }

  try {
    console.log(`[api/swarm] GET → ${AI_ENGINE_URL}${path}`);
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

    // Server-side signal delay enforcement: filter by user plan
    if (action === "signals" && Array.isArray(data?.signals)) {
      const planCode = await getUserPlan(request);
      data = { ...data, signals: filterSignalsByPlan(data.signals, planCode) };
    } else if (action === "signals" && Array.isArray(data)) {
      const planCode = await getUserPlan(request);
      data = filterSignalsByPlan(data, planCode);
    }

    return NextResponse.json(data);
  } catch (e) {
    console.error(`[api/swarm] GET ${AI_ENGINE_URL}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable" },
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

  const action = request.nextUrl.searchParams.get("action") || "scan";

  let path: string;
  switch (action) {
    case "scan":
      path = "/signals/scan";
      break;
    case "orchestrate":
      path = "/orchestrate/run";
      break;
    case "marketing-weekly-cycle":
      path = "/marketing/run-weekly-cycle";
      break;
    case "marketing-social-cycle":
      path = "/marketing/run-social-cycle";
      break;
    case "marketing-seo-audit":
      path = "/marketing/seo-audit";
      break;
    case "marketing-meta-tags":
      path = "/marketing/generate-all-meta-tags";
      break;
    default:
      path = `/signals/${action}`;
      break;
  }

  try {
    const body = await request.json().catch(() => ({}));
    console.log(`[api/swarm] POST → ${AI_ENGINE_URL}${path}`);
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      method: "POST",
      headers: engineHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
    console.error(`[api/swarm] POST ${AI_ENGINE_URL}${path} failed:`, e);
    return NextResponse.json(
      { error: "AI Engine unreachable" },
      { status: 503 },
    );
  }
}
