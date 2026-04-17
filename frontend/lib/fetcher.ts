import { apiBaseUrl } from "./publicEnv";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getCsrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? match[1] : "";
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Debounced token refresh — prevents multiple concurrent refresh attempts
 * from polling intervals all hitting 401 at the same time.
 */
let _refreshPromise: Promise<boolean> | null = null;
let _refreshCooldownUntil = 0;

async function tryRefresh(): Promise<boolean> {
  const now = Date.now();
  // If refresh recently failed, don't retry for 30s to avoid rate limit storms
  if (now < _refreshCooldownUntil) return false;
  // Deduplicate concurrent refresh calls
  if (_refreshPromise) return _refreshPromise;
  _refreshPromise = (async () => {
    try {
      const base = apiBaseUrl();
      const res = await fetch(`${base}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrfToken() },
        body: JSON.stringify({}),
        credentials: "include",
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        // Back off 30s on failure to prevent rate limit storm
        _refreshCooldownUntil = Date.now() + 30_000;
        return false;
      }
      return true;
    } catch {
      _refreshCooldownUntil = Date.now() + 30_000;
      return false;
    } finally {
      _refreshPromise = null;
    }
  })();
  return _refreshPromise;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = apiBaseUrl();
  const method = (init?.method ?? "GET").toUpperCase();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (!SAFE_METHODS.has(method)) {
    headers["X-CSRF-Token"] = getCsrfToken();
  }

  // Use caller's signal if provided, otherwise create a 15s timeout
  const signal = init?.signal ?? AbortSignal.timeout(15_000);

  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
    credentials: "include",
    signal,
  });

  if (res.status === 401) {
    // Attempt token refresh (cookie-based) and retry once
    const refreshed = await tryRefresh();
    if (refreshed) {
      const retry = await fetch(`${base}${path}`, {
        ...init,
        headers,
        credentials: "include",
        signal: AbortSignal.timeout(15_000),
      });
      if (!retry.ok) {
        const data = await retry.json().catch(() => null);
        throw new ApiError(retry.status, data?.error || `Request failed: ${retry.status}`);
      }
      return (await retry.json()) as T;
    }
    throw new ApiError(401, "Session expired");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.error || `Request failed: ${res.status}`);
  }

  return (await res.json()) as T;
}

/** SWR-compatible fetcher for GET requests with auth. Pass optional RequestInit for signal, headers, etc. */
export function fetcher<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(path, init);
}

/** POST with auth */
export function postApi<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** PATCH with auth */
export function patchApi<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

/** DELETE with auth */
export function deleteApi<T>(path: string): Promise<T> {
  return request<T>(path, { method: "DELETE" });
}
