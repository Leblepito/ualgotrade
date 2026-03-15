import { getAccessToken, refreshAccessToken } from "./auth";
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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = apiBaseUrl();
  const token = getAccessToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((init?.headers as Record<string, string>) || {}),
  };

  // Use caller's signal if provided, otherwise create a 10s timeout
  const signal = init?.signal ?? AbortSignal.timeout(10_000);

  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
    credentials: "include",
    signal,
  });

  if (res.status === 401 && token) {
    // Attempt token refresh and retry once
    try {
      const refreshed = await refreshAccessToken();
      headers.Authorization = `Bearer ${refreshed.accessToken}`;
      const retry = await fetch(`${base}${path}`, { ...init, headers, credentials: "include" });
      if (!retry.ok) {
        const data = await retry.json().catch(() => null);
        throw new ApiError(retry.status, data?.error || `Request failed: ${retry.status}`);
      }
      return (await retry.json()) as T;
    } catch {
      throw new ApiError(401, "Session expired");
    }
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
