import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 10;

/**
 * Catch-all API proxy — forwards unmatched /api/* requests to the .NET backend.
 *
 * Specific routes (api/swarm, api/bot, api/chat, api/dr-wave) are handled by
 * their own route.ts files and take precedence over this catch-all.
 */

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

const PROXY_TIMEOUT_GET_MS = 8_000;
const PROXY_TIMEOUT_WRITE_MS = 8_000;
const MAX_RETRIES = 0;

// Headers that should not be forwarded between client ↔ proxy ↔ backend
const HOP_BY_HOP = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "upgrade",
  "trailer",
]);

// Don't forward Origin/Referer so backend CORS middleware doesn't interfere
const STRIP_REQUEST = new Set([...HOP_BY_HOP, "origin", "referer"]);
// Strip content-encoding/content-length: Node.js fetch() auto-decompresses gzip
// but keeps the header, so forwarding it causes double-decompression in the browser
const STRIP_RESPONSE = new Set([...HOP_BY_HOP, "content-encoding", "content-length"]);

// Whitelist of allowed backend API path prefixes.
// Requests to paths outside this list are rejected with 403.
const ALLOWED_PREFIXES = [
  "/api/auth",
  "/api/account",
  "/api/ai",
  "/api/Alert",
  "/api/Analysis",
  "/api/Backtest",
  "/api/composite-alerts",
  "/api/crypto",
  "/api/daily-analysis",
  "/api/FundingRate",
  "/api/Indicators",
  "/api/iyzico",
  "/api/MarketData",
  "/api/marketplace",
  "/api/paytr",
  "/api/performance",
  "/api/stripe",
  "/api/swarm",
  "/api/TradeSetup",
  "/api/admin",
  "/api/health",
];

async function proxy(
  request: NextRequest,
  { params }: { params: Promise<{ proxy: string[] }> },
) {
  const { proxy: segments } = await params;
  const path = "/api/" + segments.join("/");

  // Reject paths not in whitelist
  if (!ALLOWED_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return NextResponse.json({ error: "Forbidden", path }, { status: 403 });
  }

  const target = `${BACKEND_URL}${path}${request.nextUrl.search}`;

  // Build forwarded request headers
  const fwdHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST.has(key.toLowerCase())) {
      fwdHeaders.set(key, value);
    }
  });

  // Add X-Forwarded-* headers so backend sees real client info
  fwdHeaders.set("X-Forwarded-For", request.headers.get("x-forwarded-for") || "");
  fwdHeaders.set("X-Forwarded-Proto", request.nextUrl.protocol.replace(":", ""));
  fwdHeaders.set("X-Forwarded-Host", request.headers.get("host") || "");

  // Forward request body for methods that have one
  // Read body as buffer so it can be re-sent on retry (streams are single-use)
  let bodyBuffer: ArrayBuffer | null = null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    bodyBuffer = await request.arrayBuffer();
  }

  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const timeoutMs = request.method === "GET" || request.method === "HEAD"
        ? PROXY_TIMEOUT_GET_MS
        : PROXY_TIMEOUT_WRITE_MS;
      const res = await fetch(target, {
        method: request.method,
        headers: fwdHeaders,
        body: bodyBuffer,
        signal: AbortSignal.timeout(timeoutMs),
      });

      // Build response — forward body, status, and headers
      const response = new NextResponse(res.body, {
        status: res.status,
        statusText: res.statusText,
      });

      // Forward response headers (including Set-Cookie for auth tokens)
      res.headers.forEach((value, key) => {
        if (!STRIP_RESPONSE.has(key.toLowerCase())) {
          response.headers.append(key, value);
        }
      });

      // Ensure Set-Cookie headers are properly forwarded (Node.js 18+)
      const getSetCookie = (res.headers as unknown as { getSetCookie?: () => string[] })
        .getSetCookie;
      if (typeof getSetCookie === "function") {
        const setCookies = getSetCookie.call(res.headers);
        if (setCookies.length > 0) {
          response.headers.delete("set-cookie");
          for (const cookie of setCookies) {
            response.headers.append("set-cookie", cookie);
          }
        }
      }

      return response;
    } catch (error) {
      lastError = error;
      if (attempt < MAX_RETRIES) {
        // Brief pause before retry (500ms, 1000ms)
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
    }
  }

  const errMsg = lastError instanceof Error ? lastError.message : String(lastError);
  console.error(
    `[api-proxy] ${request.method} ${path} → ${BACKEND_URL} failed after ${MAX_RETRIES + 1} attempts: ${errMsg} (timeout: ${request.method === "GET" || request.method === "HEAD" ? PROXY_TIMEOUT_GET_MS : PROXY_TIMEOUT_WRITE_MS}ms)`,
  );

  if (errMsg.includes("fetch failed") || errMsg.includes("ENOTFOUND")) {
    console.error(
      `[api-proxy] DNS resolution failed for ${BACKEND_URL}. Ensure BACKEND_URL env var is correct.`,
    );
  }

  return NextResponse.json(
    {
      error: "Backend service unavailable",
      detail: errMsg,
      target: target.replace(/\/\/[^@]*@/, "//***@"),
      backendUrl: BACKEND_URL ? BACKEND_URL.substring(0, 40) + "..." : "NOT_SET",
      attempts: MAX_RETRIES + 1,
    },
    { status: 502 },
  );
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = proxy;

// Disable body parsing — we stream the body directly
export const runtime = "nodejs";
