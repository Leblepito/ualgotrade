import { NextRequest, NextResponse } from "next/server";
import { getTokenFromRequest, validateAuth } from "@/lib/server/auth-guard";
import { rateLimit } from "@/lib/server/rate-limit";
import { sanitizeForPrompt } from "@/lib/server/sanitize";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

export async function POST(request: NextRequest) {
  try {
    // Auth: require valid JWT
    const token = getTokenFromRequest(request);
    if (!token) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const user = await validateAuth(token);
    if (!user) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
    }

    // Rate limit: 10 requests per minute per user
    const rl = rateLimit(`drwave:${user.userId}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Try again in a minute." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }

    const body = await request.json();

    // Validate and sanitize message
    const rawMessage = typeof body?.message === "string" ? body.message.trim() : "";
    if (!rawMessage) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }
    if (rawMessage.length > 2000) {
      return NextResponse.json({ error: "Message too long (max 2000 characters)" }, { status: 400 });
    }

    const message = sanitizeForPrompt(rawMessage);

    // Validate history: only allow user/assistant roles, strip anything else
    const rawHistory = Array.isArray(body?.history) ? body.history : [];
    const history = rawHistory
      .filter((m: Record<string, unknown>) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        (m.content as string).length <= 2000
      )
      .slice(-10)
      .map((m: Record<string, unknown>) => ({
        role: m.role as string,
        content: sanitizeForPrompt(m.content as string),
      }));

    // Forward only validated fields to backend
    const res = await fetch(`${BACKEND_URL}/api/education/drwave/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message, history }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Backend ${res.status}` }, { status: res.status });
    }

    return NextResponse.json(await res.json());
  } catch {
    return NextResponse.json({ error: "Dr. Wave service unreachable" }, { status: 503 });
  }
}
