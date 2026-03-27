import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const MESHY_API_KEY = process.env.MESHY_API_KEY || "";
const MESHY_BASE = "https://api.meshy.ai";

// ============================================================
// RATE LIMITER — 10 requests per minute per IP (in-memory)
// ============================================================

const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT = 10;
const RATE_WINDOW = 60_000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const times = rateLimitMap.get(ip) ?? [];
  const filtered = times.filter((t) => t > now - RATE_WINDOW);
  if (filtered.length >= RATE_LIMIT) {
    rateLimitMap.set(ip, filtered);
    return false;
  }
  filtered.push(now);
  rateLimitMap.set(ip, filtered);
  return true;
}

function meshyHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${MESHY_API_KEY}`,
    "Content-Type": "application/json",
  };
}

// ============================================================
// GET — action=status | action=list
// ============================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!MESHY_API_KEY) {
    return NextResponse.json(
      {
        error: "Meshy API key not configured",
        hint: "Set MESHY_API_KEY environment variable in Railway or .env.local",
      },
      { status: 503 },
    );
  }

  const sp = request.nextUrl.searchParams;
  const action = sp.get("action") || "status";

  // --- list: recent tasks ---
  if (action === "list") {
    const pageNum = sp.get("page_num") || "1";
    const pageSize = sp.get("page_size") || "10";

    try {
      const res = await fetch(
        `${MESHY_BASE}/openapi/v2/text-to-3d?page_num=${pageNum}&page_size=${pageSize}`,
        {
          headers: meshyHeaders(),
          signal: AbortSignal.timeout(10_000),
        },
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return NextResponse.json(
          { error: `Meshy API error: ${res.status}`, details: errText },
          { status: res.status },
        );
      }

      return NextResponse.json(await res.json());
    } catch (e) {
      console.error("[api/meshy] list failed:", e);
      return NextResponse.json(
        { error: "Meshy API unreachable", details: String(e) },
        { status: 503 },
      );
    }
  }

  // --- status: poll single task ---
  const taskId = sp.get("taskId");
  if (!taskId || taskId.trim().length === 0) {
    return NextResponse.json(
      { error: "Missing taskId query parameter" },
      { status: 400 },
    );
  }

  try {
    const res = await fetch(
      `${MESHY_BASE}/openapi/v2/text-to-3d/${encodeURIComponent(taskId)}`,
      {
        headers: meshyHeaders(),
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `Meshy API error: ${res.status}`, details: errText },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json({
      id: data.id,
      status: data.status,
      progress: data.progress ?? 0,
      modelUrls: data.model_urls ?? null,
      thumbnailUrl: data.thumbnail_url ?? null,
      createdAt: data.created_at ?? null,
    });
  } catch (e) {
    console.error("[api/meshy] status failed:", e);
    return NextResponse.json(
      { error: "Meshy API unreachable", details: String(e) },
      { status: 503 },
    );
  }
}

// ============================================================
// POST — action=text-to-3d (create 3D model from prompt)
// ============================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!MESHY_API_KEY) {
    return NextResponse.json(
      {
        error: "Meshy API key not configured",
        hint: "Set MESHY_API_KEY environment variable in Railway or .env.local",
      },
      { status: 503 },
    );
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Max 10 requests/minute." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const artStyle = typeof body.art_style === "string" ? body.art_style : "low-poly";

  if (prompt.length === 0) {
    return NextResponse.json(
      { error: "Missing or empty prompt" },
      { status: 400 },
    );
  }

  try {
    const res = await fetch(`${MESHY_BASE}/openapi/v2/text-to-3d`, {
      method: "POST",
      headers: meshyHeaders(),
      body: JSON.stringify({
        mode: "preview",
        prompt: prompt.slice(0, 500),
        art_style: artStyle,
        negative_prompt: "blurry, low quality, deformed",
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `Meshy API error: ${res.status}`, details: errText },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json({ taskId: data.result });
  } catch (e) {
    console.error("[api/meshy] text-to-3d failed:", e);
    return NextResponse.json(
      { error: "Meshy API unreachable", details: String(e) },
      { status: 503 },
    );
  }
}
