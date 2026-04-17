import { NextResponse } from "next/server";

/**
 * Diagnostic endpoint — tests frontend connectivity to backend services.
 * GET /api/health → { ok, backendUrl, backendStatus, latencyMs, error? }
 */
export async function GET() {
  const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
  const rawBackendUrl = process.env.BACKEND_URL;

  // Use Railway internal URL when: no BACKEND_URL set, or BACKEND_URL is still localhost
  // (common misconfiguration: BACKEND_URL=http://localhost:8080 left in Railway env vars)
  const backendUrl =
    rawBackendUrl && !rawBackendUrl.startsWith("http://localhost")
      ? rawBackendUrl
      : isRailway
        ? "http://backend.railway.internal:8080"
        : "http://localhost:8080";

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
        BACKEND_URL: rawBackendUrl ? "set" : "missing",
        NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL ? "set" : "(optional)",
        NODE_ENV: process.env.NODE_ENV,
        isRailway,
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
        BACKEND_URL: rawBackendUrl ? "set" : "missing",
        NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL ? "set" : "(optional)",
        NODE_ENV: process.env.NODE_ENV,
        isRailway,
      },
    });
  }
}
