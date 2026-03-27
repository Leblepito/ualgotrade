import { NextRequest, NextResponse } from "next/server";

/**
 * Catch-all API proxy — forwards /api/* requests to the .NET backend.
 * Eliminates CORS issues by keeping requests same-origin.
 */

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.RAILWAY_ENVIRONMENT
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

const HOP_BY_HOP = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "upgrade",
  "trailer",
]);

const STRIP_REQUEST = new Set([...HOP_BY_HOP, "origin", "referer"]);
const STRIP_RESPONSE = new Set([...HOP_BY_HOP]);

async function proxy(
  request: NextRequest,
  { params }: { params: Promise<{ proxy: string[] }> },
) {
  const { proxy: segments } = await params;
  const path = "/api/" + segments.join("/");
  const target = `${BACKEND_URL}${path}${request.nextUrl.search}`;

  const fwdHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST.has(key.toLowerCase())) {
      fwdHeaders.set(key, value);
    }
  });

  fwdHeaders.set("X-Forwarded-For", request.headers.get("x-forwarded-for") || "");
  fwdHeaders.set("X-Forwarded-Proto", request.nextUrl.protocol.replace(":", ""));
  fwdHeaders.set("X-Forwarded-Host", request.headers.get("host") || "");

  const init: RequestInit = {
    method: request.method,
    headers: fwdHeaders,
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
    // @ts-expect-error -- duplex required for streaming bodies in Node.js 18+
    init.duplex = "half";
  }

  try {
    const res = await fetch(target, { ...init, signal: AbortSignal.timeout(30_000) });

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
    console.error(`[api-proxy] ${request.method} ${path} -> ${BACKEND_URL} failed:`, error);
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
