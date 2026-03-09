import { NextRequest, NextResponse } from "next/server";

/**
 * Catch-all API proxy — forwards unmatched /api/* requests to the .NET backend.
 *
 * Specific routes (api/swarm, api/bot, api/chat, api/dr-wave) are handled by
 * their own route.ts files and take precedence over this catch-all.
 *
 * On Railway, uses internal networking (backend.railway.internal:8080).
 * Locally, forwards to localhost:8080.
 */

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (isRailway
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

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
const STRIP_RESPONSE = new Set([...HOP_BY_HOP]);

async function proxy(
  request: NextRequest,
  { params }: { params: Promise<{ proxy: string[] }> },
) {
  const { proxy: segments } = await params;
  const path = "/api/" + segments.join("/");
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

  const init: RequestInit = {
    method: request.method,
    headers: fwdHeaders,
  };

  // Forward request body for methods that have one
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
    // @ts-expect-error -- duplex required for streaming bodies in Node.js 18+
    init.duplex = "half";
  }

  try {
    const res = await fetch(target, init);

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
    console.error(`[api-proxy] ${request.method} ${path} → ${BACKEND_URL} failed:`, error);
    return NextResponse.json(
      { error: "Backend service unavailable" },
      { status: 502 },
    );
  }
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
