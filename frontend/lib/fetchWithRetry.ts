/**
 * fetchWithRetry — U2Algo API proxy route'ları için exponential backoff fetch helper.
 *
 * Retry tetikleyicileri:
 *  - 429 Too Many Requests: `Retry-After` header'dan süre al (default 2s)
 *  - 529 Overloaded: her zaman retry
 *  - Network/DNS hatası: exponential backoff
 *
 * Gecikmeler: 1s → 2s → 4s (max 3 retry)
 *
 * Varsayılan timeout:
 *  - GET / HEAD: 10_000ms
 *  - POST / PATCH / PUT / DELETE: 30_000ms
 *
 * Kullanım:
 * ```typescript
 * import { fetchWithRetry, retryErrorToNextResponse } from "@/lib/fetchWithRetry";
 *
 * try {
 *   const res = await fetchWithRetry(url, { headers: engineHeaders() });
 *   if (!res.ok) return NextResponse.json({ error: `Engine ${res.status}` }, { status: res.status });
 *   return NextResponse.json(await res.json());
 * } catch (e) {
 *   return retryErrorToNextResponse(e);
 * }
 * ```
 */

import { NextResponse } from "next/server";

// ---------------------------------------------------------------------------
// Error class
// ---------------------------------------------------------------------------

/** HTTP/network hata kodu */
export type FetchRetryCode =
  | "TIMEOUT"
  | "SERVICE_DOWN"
  | "RATE_LIMITED"
  | "INTERNAL";

/**
 * fetchWithRetry tarafından fırlatılan yapılandırılmış hata.
 * `retryable` alanı hatanın yeniden denenebilir olup olmadığını belirtir.
 */
export class FetchRetryError extends Error {
  constructor(
    message: string,
    public readonly code: FetchRetryCode,
    public readonly retryable: boolean = false,
    public readonly details?: string,
  ) {
    super(message);
    this.name = "FetchRetryError";
  }
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface FetchWithRetryOptions extends RequestInit {
  /**
   * Timeout in ms. Default: 10_000 for GET/HEAD, 30_000 for others.
   * Internally uses `AbortSignal.timeout()`.
   */
  timeoutMs?: number;

  /**
   * Maximum retry attempts after the first failure.
   * Default: 3
   */
  maxRetries?: number;
}

// ---------------------------------------------------------------------------
// Core helper
// ---------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch with automatic retry and exponential backoff.
 *
 * Returns a `Response` object when a final response is received (including
 * non-2xx responses that are NOT 429/529). Throws `FetchRetryError` on
 * timeout, network failure, or when retries are exhausted.
 *
 * @param url    Fetch target URL
 * @param options Standard RequestInit + `timeoutMs` and `maxRetries` overrides
 * @throws {FetchRetryError}
 */
export async function fetchWithRetry(
  url: string,
  options: FetchWithRetryOptions = {},
): Promise<Response> {
  const { timeoutMs, maxRetries = 3, ...fetchOptions } = options;

  const method = ((fetchOptions.method as string | undefined) ?? "GET").toUpperCase();
  const isReadMethod = method === "GET" || method === "HEAD";
  const timeout = timeoutMs ?? (isReadMethod ? 10_000 : 30_000);

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      // Exponential backoff: 1s, 2s, 4s …
      const delay = Math.min(1_000 * 2 ** (attempt - 1), 8_000);
      await sleep(delay);
    }

    try {
      const res = await fetch(url, {
        ...fetchOptions,
        signal: AbortSignal.timeout(timeout),
      });

      // --- 429 Too Many Requests ---
      if (res.status === 429) {
        if (attempt < maxRetries) {
          const retryAfterHeader = res.headers.get("Retry-After");
          const waitMs = retryAfterHeader
            ? parseFloat(retryAfterHeader) * 1_000
            : 2_000;
          await sleep(Math.min(waitMs, 10_000));
          continue;
        }
        throw new FetchRetryError(
          "Rate limited by upstream service",
          "RATE_LIMITED",
          true,
          `Retry-After: ${res.headers.get("Retry-After") ?? "unknown"}`,
        );
      }

      // --- 529 Overloaded (Anthropic / some services) ---
      if (res.status === 529) {
        if (attempt < maxRetries) continue;
        throw new FetchRetryError(
          "Upstream service overloaded",
          "SERVICE_DOWN",
          true,
          "Status 529 after max retries",
        );
      }

      // All other responses (2xx, 4xx, 5xx) — let the caller handle them
      return res;
    } catch (e: unknown) {
      // Re-throw our own errors immediately (no further retry)
      if (e instanceof FetchRetryError) throw e;

      const msg = e instanceof Error ? e.message : String(e);

      // AbortSignal timeout
      if (e instanceof DOMException && e.name === "TimeoutError") {
        throw new FetchRetryError(
          "Request timed out",
          "TIMEOUT",
          false,
          `Timeout after ${timeout}ms on ${method} ${url}`,
        );
      }

      const isNetworkError =
        msg.includes("ENOTFOUND") ||
        msg.includes("fetch failed") ||
        msg.includes("ECONNREFUSED") ||
        msg.includes("ECONNRESET");

      if (!isNetworkError) {
        // Unknown error — don't retry
        throw new FetchRetryError(
          "Unexpected fetch error",
          "INTERNAL",
          false,
          msg,
        );
      }

      // Network error — retry if attempts remain
      lastError = e;
      if (attempt >= maxRetries) {
        throw new FetchRetryError(
          "Service unreachable after retries",
          "SERVICE_DOWN",
          false,
          msg,
        );
      }
    }
  }

  // Should never reach here, but satisfies TypeScript
  throw new FetchRetryError(
    "Max retries exceeded",
    "INTERNAL",
    false,
    String(lastError),
  );
}

// ---------------------------------------------------------------------------
// NextResponse adapter
// ---------------------------------------------------------------------------

/**
 * `FetchRetryError`'ı uygun HTTP status kodu ile `NextResponse.json()`'a dönüştürür.
 * API route'larının catch bloğunda kullanın:
 *
 * ```typescript
 * } catch (e) {
 *   return retryErrorToNextResponse(e);
 * }
 * ```
 */
export function retryErrorToNextResponse(e: unknown): NextResponse {
  if (e instanceof FetchRetryError) {
    const statusMap: Record<FetchRetryCode, number> = {
      TIMEOUT: 504,
      SERVICE_DOWN: 503,
      RATE_LIMITED: 429,
      INTERNAL: 500,
    };
    return NextResponse.json(
      {
        error: e.code.toLowerCase(),
        message: e.message,
        retryable: e.retryable,
        ...(e.details ? { details: e.details } : {}),
      },
      { status: statusMap[e.code] },
    );
  }

  // Generic fallback
  const msg = e instanceof Error ? e.message : String(e);
  return NextResponse.json(
    { error: "internal_error", message: "Beklenmeyen hata", details: msg },
    { status: 500 },
  );
}
