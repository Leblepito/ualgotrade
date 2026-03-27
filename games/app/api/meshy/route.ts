import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const MESHY_API_KEY = process.env.MESHY_API_KEY || "";
const MESHY_BASE = "https://api.meshy.ai";

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

async function verifyAuth(request: NextRequest): Promise<boolean> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return false;
  try {
    const res = await fetch(`${BACKEND_URL}/api/account/me`, {
      headers: { Authorization: authHeader },
      signal: AbortSignal.timeout(5_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!MESHY_API_KEY) {
    return NextResponse.json({ error: "Meshy API key not configured" }, { status: 503 });
  }

  const authed = await verifyAuth(request);
  if (!authed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { prompt, artStyle, negativePrompt } = body as {
      prompt?: string;
      artStyle?: string;
      negativePrompt?: string;
    };

    if (!prompt || prompt.length < 3) {
      return NextResponse.json({ error: "Prompt is required (min 3 chars)" }, { status: 400 });
    }

    const res = await fetch(`${MESHY_BASE}/openapi/v2/text-to-3d`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${MESHY_API_KEY}`,
      },
      body: JSON.stringify({
        mode: "preview",
        prompt,
        art_style: artStyle || "realistic",
        negative_prompt: negativePrompt || "",
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => null);
      return NextResponse.json(
        { error: `Meshy API error: ${res.status}`, details: err },
        { status: res.status },
      );
    }

    return NextResponse.json(await res.json());
  } catch (err) {
    return NextResponse.json(
      { error: "Meshy API unreachable", details: String(err) },
      { status: 503 },
    );
  }
}

export async function GET(request: NextRequest) {
  if (!MESHY_API_KEY) {
    return NextResponse.json({ error: "Meshy API key not configured" }, { status: 503 });
  }

  const taskId = request.nextUrl.searchParams.get("taskId");
  if (!taskId) {
    return NextResponse.json({ error: "taskId parameter required" }, { status: 400 });
  }

  try {
    const res = await fetch(`${MESHY_BASE}/openapi/v2/text-to-3d/${encodeURIComponent(taskId)}`, {
      headers: { Authorization: `Bearer ${MESHY_API_KEY}` },
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Meshy status check failed: ${res.status}` }, { status: res.status });
    }

    return NextResponse.json(await res.json());
  } catch (err) {
    return NextResponse.json(
      { error: "Meshy API unreachable", details: String(err) },
      { status: 503 },
    );
  }
}
