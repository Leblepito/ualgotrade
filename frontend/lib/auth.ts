export type AuthResult = {
  userId: string;
  email: string;
  displayName: string | null;
  roles: string[];
};

import { apiBaseUrl } from "@/lib/publicEnv";

function getCsrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? match[1] : "";
}

export type MeResult = {
  userId: string;
  email: string | null;
  displayName: string | null;
  roles: string[];
  planCode: string;
  maxIndicators: number;
  maxBacktestsPerDay: number;
  isEmailVerified?: boolean;
  subscriptionEnd?: string;
};

const BASE = apiBaseUrl();

/**
 * @deprecated Access token is now stored in an httpOnly cookie and cannot be read from JS.
 * This returns a sentinel value when the user is believed to be signed in (session flag),
 * so existing call sites that check `if (getAccessToken())` continue to work.
 */
export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("fp_signed_in") ? "__httponly__" : null;
}

/**
 * @deprecated No-op — the access token is now managed as an httpOnly cookie by the backend.
 * Kept for backward compatibility; sets/clears a session flag so getAccessToken() works.
 */
export function setAccessToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem("fp_signed_in", "1");
  else window.localStorage.removeItem("fp_signed_in");
  window.dispatchEvent(new CustomEvent("auth-change", { detail: { token } }));
}

function dispatchAuthChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth-change"));
  }
}

async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
      body: JSON.stringify({}),
      credentials: "include",
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
    body: JSON.stringify(body),
    credentials: "include",
    signal: AbortSignal.timeout(15_000),
  });

  if (res.status === 401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      const retry = await fetch(`${BASE}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
        body: JSON.stringify(body),
        credentials: "include",
        signal: AbortSignal.timeout(15_000),
      });
      if (retry.ok) return (await retry.json()) as T;
    }
    dispatchAuthChange();
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = data?.error || `Request failed: ${res.status}`;
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (res.status === 401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      const retry = await fetch(`${BASE}${path}`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (retry.ok) return (await retry.json()) as T;
    }
    dispatchAuthChange();
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = data?.error || `Request failed: ${res.status}`;
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return (await res.json()) as T;
}

export async function patchJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
    body: JSON.stringify(body),
    credentials: "include",
    signal: AbortSignal.timeout(15_000),
  });

  if (res.status === 401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      const retry = await fetch(`${BASE}${path}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
        body: JSON.stringify(body),
        credentials: "include",
        signal: AbortSignal.timeout(15_000),
      });
      if (retry.ok) return (await retry.json()) as T;
    }
    dispatchAuthChange();
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = data?.error || `Request failed: ${res.status}`;
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export async function signUp(email: string, password: string, displayName?: string, preferredLanguage?: string): Promise<AuthResult> {
  const base = apiBaseUrl();
  const res = await fetch(`${base}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
    body: JSON.stringify({
      email,
      password,
      displayName: displayName || null,
      preferredLanguage: preferredLanguage || "en",
    }),
    credentials: "include",
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = data?.error || `Request failed: ${res.status}`;
    throw new Error(message);
  }

  const result = (await res.json()) as AuthResult;
  setAccessToken("__httponly__");
  return result;
}

type SignInResult = AuthResult | { requires2FA: true; tempToken: string };

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const base = apiBaseUrl();
  const res = await fetch(`${base}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
    body: JSON.stringify({ email, password }),
    credentials: "include",
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    // Show backend detail for 502 (proxy couldn't reach backend)
    const message = res.status === 502
      ? `Backend unavailable: ${data?.detail || data?.error || res.status}`
      : data?.error || `Request failed: ${res.status}`;
    throw new Error(message);
  }

  const data = await res.json();

  // Check if 2FA is required
  if (data.requires2FA) {
    return { requires2FA: true, tempToken: data.tempToken };
  }

  setAccessToken("__httponly__");
  window.dispatchEvent(new Event("auth-change"));
  return data as AuthResult;
}

export async function refreshAccessToken(): Promise<AuthResult> {
  const base = apiBaseUrl();
  const res = await fetch(`${base}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
    body: JSON.stringify({}),
    credentials: "include",
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = data?.error || `Request failed: ${res.status}`;
    throw new Error(message);
  }

  const result = (await res.json()) as AuthResult;
  setAccessToken("__httponly__");
  return result;
}

export async function signOut(): Promise<void> {
  const base = apiBaseUrl();
  await fetch(`${base}/api/auth/signout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
    body: JSON.stringify({}),
    credentials: "include",
    signal: AbortSignal.timeout(10_000),
  });
  setAccessToken(null);
}

export async function getMe(): Promise<MeResult> {
  return getJson<MeResult>("/api/account/me");
}

export async function postAuthed<T>(path: string, body: unknown): Promise<T> {
  return postJson<T>(path, body);
}

export async function validate2FA(tempToken: string, code: string) {
  const res = await fetch(`${BASE}/api/auth/2fa/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
    credentials: "include",
    body: JSON.stringify({ tempToken, code }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    throw new Error(errData?.error || "Invalid 2FA code");
  }
  const data = await res.json();
  setAccessToken("__httponly__");
  window.dispatchEvent(new Event("auth-change"));
  return data;
}

export async function validateBackupCode(tempToken: string, code: string) {
  const res = await fetch(`${BASE}/api/auth/2fa/backup-validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
    credentials: "include",
    body: JSON.stringify({ tempToken, code }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    throw new Error(errData?.error || "Invalid backup code");
  }
  const data = await res.json();
  setAccessToken("__httponly__");
  window.dispatchEvent(new Event("auth-change"));
  return data;
}
