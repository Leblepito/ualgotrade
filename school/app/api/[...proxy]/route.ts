import { NextRequest, NextResponse } from "next/server";

/**
 * Catch-all API proxy — forwards /api/* requests to the .NET backend.
 * Eliminates CORS issues by keeping requests same-origin.
 *
 * SECURITY: Only whitelisted path prefixes are forwarded.
 * Sensitive endpoints (admin, payments, internal) are blocked.
 */

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.RAILWAY_ENVIRONMENT
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

const MAX_BODY_BYTES = 1_048_576; // 1 MB

/** Only these path prefixes are allowed through the school proxy. */
const ALLOWED_PREFIXES = [
  "/api/auth/",
  "/api/account/me",
  "/api/education/",
  "/api/school/",
];

/** Paths explicitly blocked even if they match an allowed prefix. */
const BLOCKED_PREFIXES = [
  "/api/admin",
  "/api/stripe",
  "/api/iyzico",
  "/api/paytr",
  "/api/crypto-payment",
  "/api/wallet",
  "/api/swarm",
  "/api/bot",
  "/api/backtest",
  "/api/strategies",
  "/api/marketplace",
  "/api/trade",
  "/api/copy-trade",
  "/api/signals",
  "/api/performance",
  "/api/alerts",
];

function isPathAllowed(path: string): boolean {
  const normalized = path.toLowerCase();
  if (normalized.includes("..") || normalized.includes("%2e")) return false;
  for (const blocked of BLOCKED_PREFIXES) {
    if (normalized.startsWith(blocked)) return false;
  }
  for (const allowed of ALLOWED_PREFIXES) {
    if (normalized.startsWith(allowed)) return true;
  }
  return false;
}

const HOP_BY_HOP = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "upgrade",
  "trailer",
]);

/** Headers stripped from the forwarded request. Includes internal service headers. */
const STRIP_REQUEST = new Set([
  ...HOP_BY_HOP,
  "origin",
  "referer",
  "x-internal-secret",
  "x-railway-secret",
]);
const STRIP_RESPONSE = new Set([...HOP_BY_HOP]);

async function proxy(
  request: NextRequest,
  { params }: { params: Promise<{ proxy: string[] }> },
) {
  const { proxy: segments } = await params;
  const path = "/api/" + segments.join("/");

  if (!isPathAllowed(path)) {
    return NextResponse.json(
      { error: "Forbidden: this endpoint is not accessible via the school proxy" },
      { status: 403 },
    );
  }

  const target = `${BACKEND_URL}${path}${request.nextUrl.search}`;

  const fwdHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST.has(key.toLowerCase())) {
      fwdHeaders.set(key, value);
    }
  });

  fwdHeaders.set("X-Forwarded-Proto", request.nextUrl.protocol.replace(":", ""));
  fwdHeaders.set("X-Forwarded-Host", request.headers.get("host") || "");

  const init: RequestInit = {
    method: request.method,
    headers: fwdHeaders,
    signal: AbortSignal.timeout(30_000),
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request body too large (max 1 MB)" },
        { status: 413 },
      );
    }
    init.body = request.body;
    // @ts-expect-error -- duplex required for streaming bodies in Node.js 18+
    init.duplex = "half";
  }

  try {
    const res = await fetch(target, init);

    const response = new NextResponse(res.body, {
      status: res.status,
      statusText: res.statusText,
    });

    res.headers.forEach((value, key) => {
      if (!STRIP_RESPONSE.has(key.toLowerCase())) {
        response.headers.append(key, value);
      }
    });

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
    console.error(`[api-proxy] ${request.method} ${path} failed`);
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

export const runtime = "nodejs";
