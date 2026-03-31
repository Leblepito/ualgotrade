/**
 * Server-side auth guard — reads JWT from httpOnly cookie and validates via backend.
 * Returns the user data or null if not authenticated.
 */

import { NextRequest } from "next/server";

const COOKIE_NAME = "school_access_token";

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

export type AuthUser = {
  userId: string;
  email: string | null;
  planCode: string;
};

/**
 * Extract token from httpOnly cookie.
 * Returns null if no token present.
 */
export function getTokenFromRequest(request: NextRequest): string | null {
  return request.cookies.get(COOKIE_NAME)?.value ?? null;
}

/**
 * Validate the token by calling the backend /api/account/me.
 * Returns user data or null if invalid/expired.
 * Caches nothing — every call hits the backend (use sparingly).
 */
export async function validateAuth(token: string): Promise<AuthUser | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/account/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });

    if (!res.ok) return null;

    const data = await res.json();
    return {
      userId: data.userId,
      email: data.email,
      planCode: data.planCode || "free",
    };
  } catch {
    return null;
  }
}
