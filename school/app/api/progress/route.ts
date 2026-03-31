import { NextRequest, NextResponse } from "next/server";
import { getTokenFromRequest, validateAuth } from "@/lib/server/auth-guard";
import { rateLimit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

/**
 * GET /api/progress — fetch all progress for the authenticated user
 */
export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request);
  if (!token) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const user = await validateAuth(token);
  if (!user) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  try {
    const res = await fetch(`${BACKEND_URL}/api/school/progress`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      // Backend may not have the endpoint yet — return empty progress
      return NextResponse.json({ progress: [], stats: null, certificates: [] });
    }

    return NextResponse.json(await res.json());
  } catch {
    // Graceful fallback — don't block the UI if backend is unreachable
    return NextResponse.json({ progress: [], stats: null, certificates: [] });
  }
}

/**
 * POST /api/progress — sync progress to server
 * Body: { action: "quiz_complete" | "lesson_complete" | "add_xp", ...data }
 */
export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request);
  if (!token) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const user = await validateAuth(token);
  if (!user) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  const rl = rateLimit(`progress:${user.userId}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const { action } = body as { action: string };

    if (!["quiz_complete", "lesson_complete", "add_xp", "daily_login"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const res = await fetch(`${BACKEND_URL}/api/school/progress`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      // Backend may not have the endpoint yet — accept and return OK
      // The client saves to localStorage as fallback
      return NextResponse.json({ ok: true, persisted: false });
    }

    const data = await res.json();
    return NextResponse.json({ ok: true, persisted: true, ...data });
  } catch {
    return NextResponse.json({ ok: true, persisted: false });
  }
}
