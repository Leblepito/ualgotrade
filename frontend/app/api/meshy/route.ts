import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MESHY_API_KEY = process.env.MESHY_API_KEY ?? "";
const MESHY_API_URL = "https://api.meshy.ai/v2";

// ============================================================
// RATE LIMITER — 10 requests per minute (in-memory)
// ============================================================

const requestTimes: number[] = [];
const RATE_LIMIT = 10;
const RATE_WINDOW = 60_000;

function checkRateLimit(): boolean {
  const now = Date.now();
  while (requestTimes.length > 0 && requestTimes[0] < now - RATE_WINDOW) {
    requestTimes.shift();
  }
  if (requestTimes.length >= RATE_LIMIT) return false;
  requestTimes.push(now);
  return true;
}

// ============================================================
// MESHY API SHAPES
// ============================================================

interface MeshyCreateResponse {
  result: string; // task ID
}

interface MeshyTaskResponse {
  id: string;
  status: "pending" | "in_progress" | "succeeded" | "failed";
  progress?: number;
  model_urls?: {
    glb?: string;
    fbx?: string;
    obj?: string;
  };
  thumbnail_url?: string;
  created_at?: string;
}

// ============================================================
// POST — trigger text-to-3D generation
// ============================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!MESHY_API_KEY) {
    return NextResponse.json(
      { error: "Meshy API key not configured" },
      { status: 503 }
    );
  }

  if (!checkRateLimit()) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Max 10 requests/minute." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { action, prompt, style = "low-poly" } = body as {
    action?: string;
    prompt?: string;
    style?: string;
  };

  if (action === "text-to-3d") {
    if (!prompt || typeof prompt !== "string" || prompt.trim().length === 0) {
      return NextResponse.json({ error: "Missing or empty prompt" }, { status: 400 });
    }

    try {
      const res = await fetch(`${MESHY_API_URL}/text-to-3d`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${MESHY_API_KEY}`,
        },
        body: JSON.stringify({
          mode: "preview",
          prompt: prompt.slice(0, 500),
          art_style: style === "realistic" ? "realistic" : "low-poly",
          negative_prompt: "blurry, low quality, deformed",
        }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return NextResponse.json(
          { error: `Meshy API error: ${res.status}`, details: errText },
          { status: res.status }
        );
      }

      const data = (await res.json()) as MeshyCreateResponse;
      return NextResponse.json({ taskId: data.result });
    } catch (e) {
      return NextResponse.json(
        { error: "Request to Meshy failed", details: String(e) },
        { status: 503 }
      );
    }
  }

  if (action === "image-to-texture") {
    return NextResponse.json({ error: "Not implemented yet" }, { status: 501 });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

// ============================================================
// GET — poll task status
// ============================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!MESHY_API_KEY) {
    return NextResponse.json(
      { error: "Meshy API key not configured" },
      { status: 503 }
    );
  }

  const taskId = request.nextUrl.searchParams.get("taskId");
  if (!taskId || taskId.trim().length === 0) {
    return NextResponse.json({ error: "Missing taskId" }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${MESHY_API_URL}/text-to-3d/${encodeURIComponent(taskId)}`,
      {
        headers: {
          Authorization: `Bearer ${MESHY_API_KEY}`,
        },
        signal: AbortSignal.timeout(10_000),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `Meshy API error: ${res.status}`, details: errText },
        { status: res.status }
      );
    }

    const data = (await res.json()) as MeshyTaskResponse;
    return NextResponse.json({
      id: data.id,
      status: data.status,
      progress: data.progress ?? 0,
      modelUrl: data.model_urls?.glb ?? null,
      thumbnailUrl: data.thumbnail_url ?? null,
      createdAt: data.created_at ?? new Date().toISOString(),
    });
  } catch (e) {
    return NextResponse.json(
      { error: "Request to Meshy failed", details: String(e) },
      { status: 503 }
    );
  }
}
