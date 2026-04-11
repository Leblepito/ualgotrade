import { NextResponse } from "next/server";

/**
 * Diagnostic endpoint — tests frontend connectivity to backend services.
 * GET /api/health → { ok, backendUrl, backendStatus, latencyMs, error? }
 */
export async function GET() {
  const backendUrl = process.env.BACKEND_URL || "http://localhost:8080";
  const target = `${backendUrl}/api/auth/signin`; // Will return 405 or 403, that's fine

  const start = Date.now();
  try {
    const res = await fetch(target, {
      method: "HEAD",
      signal: AbortSignal.timeout(5000),
    });
    const latencyMs = Date.now() - start;

    return NextResponse.json({
      ok: true,
      backendUrl: backendUrl.replace(/\/\/.*@/, "//***@"), // mask credentials
      backendStatus: res.status,
      latencyMs,
      env: {
        BACKEND_URL: backendUrl ? "set" : "missing",
        NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL ? "set" : "missing",
        NODE_ENV: process.env.NODE_ENV,
      },
    });
  } catch (err) {
    const latencyMs = Date.now() - start;
    return NextResponse.json({
      ok: false,
      backendUrl: backendUrl.replace(/\/\/.*@/, "//***@"),
      error: err instanceof Error ? err.message : String(err),
      latencyMs,
      env: {
        BACKEND_URL: backendUrl ? "set" : "missing",
        NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL ? "set" : "missing",
        NODE_ENV: process.env.NODE_ENV,
      },
    });
  }
}
