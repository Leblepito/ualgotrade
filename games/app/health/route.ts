import { NextResponse } from "next/server";

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

const startedAt = Date.now();

export async function GET() {
  const checks: Record<string, { ok: boolean; latencyMs?: number; error?: string }> = {};

  // Backend connectivity (informational — does NOT affect overall health)
  try {
    const t0 = Date.now();
    const res = await fetch(`${BACKEND_URL}/api/health`, {
      signal: AbortSignal.timeout(5_000),
    });
    checks.backend = { ok: res.ok, latencyMs: Date.now() - t0 };
  } catch (err) {
    checks.backend = { ok: false, error: String(err) };
  }

  // Wallet API (informational)
  try {
    const t0 = Date.now();
    const res = await fetch(`${BACKEND_URL}/api/wallet/balance`, {
      signal: AbortSignal.timeout(5_000),
    });
    // 401 is expected without auth — means the endpoint is reachable
    checks.walletApi = { ok: res.status === 401 || res.ok, latencyMs: Date.now() - t0 };
  } catch (err) {
    checks.walletApi = { ok: false, error: String(err) };
  }

  // Games service itself is always OK if it can respond
  return NextResponse.json(
    {
      ok: true,
      service: "u2algo-games",
      uptimeSinceColdStart: Math.floor((Date.now() - startedAt) / 1000),
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
