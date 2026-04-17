import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 120; // Strategy generation / backtest can be slow

/**
 * Proxy /api/strategies requests to the AI Engine's /strategies/* endpoints.
 */

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";

function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}

function handleError(e: unknown, target: string) {
  console.error(`[api/strategies] failed:`, e);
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
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const id = request.nextUrl.searchParams.get("id");
  const userId = request.nextUrl.searchParams.get("user_id");

  let path: string;
  if (id) {
    path = `/strategies/${id}`;
  } else if (userId) {
    path = `/strategies?user_id=${encodeURIComponent(userId)}`;
  } else {
    path = "/strategies";
  }

  const target = `${AI_ENGINE_URL}${path}`;
  try {
    const res = await fetch(target, {
      headers: engineHeaders(),
      signal: AbortSignal.timeout(10_000), // Quick lookups: 10s
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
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

  const action = request.nextUrl.searchParams.get("action") || "generate";

  let path: string;
  let timeout = 120_000; // Default for strategy/backtest: 120s
  switch (action) {
    case "backtest":
      path = "/strategies/backtest";
      break;
    case "indicator-backtest":
      path = "/strategies/indicator-backtest";
      break;
    case "save":
      path = "/strategies";
      timeout = 10_000;
      break;
    case "generate":
    default:
      path = "/strategies/generate";
      break;
  }

  const target = `${AI_ENGINE_URL}${path}`;
  try {
    const body = await request.json().catch(() => ({}));
    const res = await fetch(target, {
      method: "POST",
      headers: engineHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI Engine returned ${res.status}` },
        { status: res.status },
      );
    }

    return NextResponse.json(await res.json());
  } catch (e) {
    return handleError(e, target);
  }
}

export async function PUT(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing strategy id" }, { status: 400 });
  }

  const path = `/strategies/${id}`;
  const target = `${AI_ENGINE_URL}${path}`;

  try {
    const body = await request.json().catch(() => ({}));
    const res = await fetch(target, {
      method: "PUT",
      headers: engineHeaders(),
      body: JSON.stringify(body),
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
    return handleError(e, target);
  }
}

export async function DELETE(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing strategy id" }, { status: 400 });
  }

  const path = `/strategies/${id}`;
  const target = `${AI_ENGINE_URL}${path}`;

  try {
    const res = await fetch(target, {
      method: "DELETE",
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
    return handleError(e, target);
  }
}
