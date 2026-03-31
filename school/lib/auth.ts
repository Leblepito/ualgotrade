/**
 * Auth module — uses httpOnly cookies managed by server-side API routes.
 * NO tokens are stored in localStorage (XSS protection).
 *
 * Flow: client calls /api/auth/* → server route sets httpOnly cookie →
 *       subsequent requests include cookie automatically via credentials: "include"
 */

export type AuthResult = {
  userId: string;
  email: string;
  displayName: string | null;
  roles: string[];
};

export type MeResult = {
  userId: string;
  email: string | null;
  displayName: string | null;
  roles: string[];
  planCode: string;
  maxIndicators: number;
  maxBacktestsPerDay: number;
};

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }

  return (await res.json()) as T;
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  return postJson<AuthResult>("/api/auth/signin", { email, password });
}

export async function signUp(
  email: string,
  password: string,
  displayName?: string,
): Promise<AuthResult> {
  return postJson<AuthResult>("/api/auth/signup", {
    email,
    password,
    displayName: displayName || null,
  });
}

export async function getMe(): Promise<MeResult> {
  const res = await fetch("/api/auth/me", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (res.status === 401) {
    // Try refresh
    const refreshRes = await fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
      credentials: "include",
    });

    if (!refreshRes.ok) {
      throw new Error("Not authenticated");
    }

    // Retry getMe after refresh
    const retryRes = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });

    if (!retryRes.ok) {
      throw new Error("Authentication failed after refresh");
    }

    return (await retryRes.json()) as MeResult;
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }

  return (await res.json()) as MeResult;
}

export async function signOut(): Promise<void> {
  await fetch("/api/auth/signout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
    credentials: "include",
  });
}

/**
 * @deprecated — token is now in httpOnly cookie, not accessible from JS.
 * Kept for backward compatibility during migration. Always returns null.
 */
export function getAccessToken(): string | null {
  return null;
}
