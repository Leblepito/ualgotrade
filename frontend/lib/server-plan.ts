import { NextRequest } from "next/server";

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID
);

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  process.env.BACKEND_URL ||
  (isRailway ? "http://backend.railway.internal:8080" : "http://localhost:8080");

/**
 * Server-side plan check — reads auth cookies from the incoming request,
 * forwards them to the .NET backend /api/account endpoint, and returns the planCode.
 * Returns "free" on any failure (safe default).
 */
export async function getUserPlan(request: NextRequest): Promise<string> {
  const cookie = request.headers.get("cookie");
  if (!cookie) return "free";

  try {
    const res = await fetch(`${BACKEND_URL}/api/account`, {
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(3_000),
    });
    if (!res.ok) return "free";
    const data = await res.json();
    return data.planCode ?? "free";
  } catch {
    return "free";
  }
}

/** How many ms to delay signals per plan tier (server-side enforcement). */
const SIGNAL_DELAY_MS: Record<string, number> = {
  premium: 0,
  pro: 5 * 60 * 1000,
  free: 60 * 60 * 1000,
};

/** Filter signals by plan tier — removes signals newer than the allowed delay. */
export function filterSignalsByPlan<T extends { created_at: string }>(
  signals: T[],
  planCode: string,
): T[] {
  const delayMs = SIGNAL_DELAY_MS[planCode] ?? SIGNAL_DELAY_MS.free;
  if (delayMs === 0) return signals;
  const now = Date.now();
  return signals.filter(
    (s) => now - new Date(s.created_at).getTime() >= delayMs,
  );
}
