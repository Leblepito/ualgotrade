import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60; // Backtests and complex queries can take up to 60s

/**
 * Catch-all API proxy — forwards unmatched /api/* requests to the .NET backend.
 */

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

const PROXY_TIMEOUT_GET_MS = 15_000;  // 15s — Railway cold start için yeterli
const PROXY_TIMEOUT_WRITE_MS = 60_000; // 60s — backtest ve ağır POST işlemler için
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

const STRIP_REQUEST = new Set([...HOP_BY_HOP, "origin", "referer"]);
const STRIP_RESPONSE = new Set([...HOP_BY_HOP, "content-encoding", "content-length"]);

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

  if (!ALLOWED_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return NextResponse.json({ error: "Forbidden", path }, { status: 403 });
  }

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
      lastError = error;
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
    }
  }

  const msg = lastError instanceof Error ? lastError.message : String(lastError);
  const isTimeout = (lastError instanceof DOMException && lastError.name === "TimeoutError") || msg.includes("timeout");
  const isNetwork = msg.includes("ENOTFOUND") || msg.includes("fetch failed");

  if (isTimeout) {
    return NextResponse.json(
      { error: "timeout", message: "İşlem zaman aşımına uğradı. Tekrar deneyin.", code: "TIMEOUT" },
      { status: 504 }
    );
  }
  if (isNetwork) {
    return NextResponse.json(
      { error: "unreachable", message: "Backend servisine erişilemiyor.", code: "SERVICE_DOWN", target },
      { status: 503 }
    );
  }
  return NextResponse.json(
    { error: "unknown", message: "Backend hata verdi.", code: "INTERNAL", details: msg },
    { status: 500 }
  );
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = proxy;

export const runtime = "nodejs";
