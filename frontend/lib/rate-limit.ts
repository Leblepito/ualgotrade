/**
 * Simple in-memory sliding-window rate limiter for Next.js API routes.
 *
 * NOTE: In-memory only — resets on deploy/restart and is per-instance.
 * Sufficient for Railway single-instance deployments. For multi-instance,
 * swap to Redis-backed rate limiting.
 */

const DEFAULT_WINDOW_MS = 60_000; // 1 minute
const DEFAULT_MAX_REQUESTS = 300; // Allow enough headroom for polling + auth refresh

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const hits = new Map<string, RateLimitRecord>();

// Periodically clean up expired entries to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of hits) {
    if (now > record.resetAt) hits.delete(key);
  }
}, 60_000);

export function rateLimit(
  ip: string,
  {
    windowMs = DEFAULT_WINDOW_MS,
    maxRequests = DEFAULT_MAX_REQUESTS,
  }: { windowMs?: number; maxRequests?: number } = {},
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const record = hits.get(ip);

  if (!record || now > record.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  record.count++;
  const remaining = Math.max(0, maxRequests - record.count);
  return { allowed: record.count <= maxRequests, remaining };
}
